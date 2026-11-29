/*
 * deepseek-web provider — chat.deepseek.com using the USER'S OWN login session.
 *
 * Full calibrated support:
 * - Proof-of-work solver with ds-pow.wasm (DeepSeekHashV1)
 * - Session creation & reuse
 * - SSE chunk parser for responses and thinking traces
 */
const https = require('https');
const fs = require('fs');
const path = require('path');

const MODELS_PATH = path.join(__dirname, '..', 'models.json');
const HOST = 'chat.deepseek.com';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

let modelsById = {};

function reloadMap() {
  try {
    const data = JSON.parse(fs.readFileSync(MODELS_PATH, 'utf8'));
    modelsById = {};
    for (const m of data.models || []) {
      if (m && m.provider === 'deepseek-web' && m.id) modelsById[m.id] = m;
    }
    return true;
  } catch {
    return false;
  }
}

function listModels() {
  reloadMap();
  return Object.values(modelsById);
}

function resolveModel(name) {
  reloadMap();
  let base = String(name || '');
  const at = base.indexOf('@think=');
  if (at !== -1) base = base.slice(0, at);
  const spec = modelsById[base];
  if (!spec) {
    // Fallback if not specifically in modelsById
    if (base.toLowerCase().includes('deepseek')) {
      return { name: base, spec: { id: base, provider: 'deepseek-web' } };
    }
    return { error: `Unknown model: ${base}` };
  }
  return { name: base, spec };
}

function getToken(config) {
  return ((config && config.deepseek_token) || '').trim();
}

function isConfigured(config) {
  return getToken(config).length > 0;
}

/* ---- DeepSeekHashV1 proof-of-work (vendored wasm) ---- */
let powInstance = null;
async function powSolve(challenge) {
  if (!powInstance) {
    const bytes = fs.readFileSync(path.join(__dirname, 'ds-pow.wasm'));
    const { instance } = await WebAssembly.instantiate(bytes, {});
    powInstance = instance;
  }
  const { memory, alloc, solve_pow } = powInstance.exports;
  const mem = () => new Uint8Array(memory.buffer);
  const writeStr = (text) => {
    const data = Buffer.from(text, 'utf8');
    const ptr = alloc(data.length);
    mem().set(data, ptr);
    return [ptr, data.length];
  };
  const [chPtr, chLen] = writeStr(challenge.challenge);
  const [sPtr, sLen] = writeStr(challenge.salt);
  let ans = solve_pow(chPtr, chLen, sPtr, sLen, BigInt(challenge.expire_at), BigInt(challenge.difficulty));
  if (typeof ans === 'bigint') ans = Number(ans);
  if (ans === 0xffffffffffffffff || ans < 0) return null;
  return ans;
}

function powHeader(challenge, answer) {
  const payload = {
    algorithm: challenge.algorithm || 'DeepSeekHashV1',
    challenge: challenge.challenge,
    salt: challenge.salt,
    answer,
    signature: challenge.signature,
    target_path: challenge.target_path || '/api/v0/chat/completion'
  };
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64');
}

/* ---- chat sessions: one DeepSeek session per local session ---- */
const DS_MAP_PATH = path.join(__dirname, '..', 'data', 'ds-sessions.json');

function readDsMap() {
  try {
    return JSON.parse(fs.readFileSync(DS_MAP_PATH, 'utf8'));
  } catch {
    return {};
  }
}

function writeDsMap(map) {
  try {
    fs.writeFileSync(DS_MAP_PATH, JSON.stringify(map));
  } catch { /* stats only */ }
}

async function createDsSession(config) {
  const r = await apiCall(config, 'POST', '/api/v0/chat_session/create', {});
  let id = null;
  let errMsg = '';
  try {
    const parsed = JSON.parse(r.body);
    if (parsed?.code === 40003 || parsed?.msg === 'INVALID_TOKEN') {
      errMsg = 'DeepSeek user token is invalid or expired. Please update your token in Settings.';
    } else {
      id = parsed?.data?.biz_data?.chat_session?.id || parsed?.data?.biz_data?.id;
    }
  } catch {}
  if (errMsg) throw new Error(errMsg);
  if (!id) throw new Error('Could not create DeepSeek session (HTTP ' + r.status + ')');
  return id;
}

async function getDsSession(config, ourSid) {
  const map = readDsMap();
  if (ourSid && map[ourSid]) return map[ourSid];
  const id = await createDsSession(config);
  if (ourSid) {
    map[ourSid] = id;
    writeDsMap(map);
  }
  return id;
}

function dropDsSession(ourSid) {
  if (!ourSid) return;
  const map = readDsMap();
  if (map[ourSid]) {
    delete map[ourSid];
    writeDsMap(map);
  }
}

const TEXT_EXTS = new Set([
  '.txt', '.md', '.markdown', '.json', '.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs',
  '.py', '.html', '.htm', '.css', '.scss', '.sass', '.less', '.c', '.cpp', '.cc',
  '.h', '.hpp', '.cs', '.java', '.go', '.rs', '.php', '.rb', '.sh', '.bash', '.zsh',
  '.ps1', '.bat', '.cmd', '.yaml', '.yml', '.xml', '.toml', '.ini', '.cfg', '.conf',
  '.env', '.sql', '.csv', '.tsv', '.log', '.diff', '.patch', '.r', '.swift', '.kt',
  '.kts', '.dart', '.lua', '.vue', '.svelte', '.tex', '.proto', '.graphql', '.svg'
]);

function getCodeLang(ext) {
  const map = {
    '.js': 'javascript', '.jsx': 'javascript', '.ts': 'typescript', '.tsx': 'typescript',
    '.py': 'python', '.html': 'html', '.htm': 'html', '.css': 'css', '.json': 'json',
    '.md': 'markdown', '.sh': 'bash', '.bash': 'bash', '.c': 'c', '.cpp': 'cpp',
    '.cs': 'csharp', '.java': 'java', '.go': 'go', '.rs': 'rust', '.php': 'php',
    '.rb': 'ruby', '.sql': 'sql', '.yaml': 'yaml', '.yml': 'yaml', '.xml': 'xml',
    '.svg': 'xml', '.proto': 'protobuf', '.graphql': 'graphql', '.sql': 'sql'
  };
  return map[ext.toLowerCase()] || '';
}

function foldPrompt(messages, historyLimit, uploadsDir, systemPrompt) {
  const parts = [];
  if (systemPrompt && systemPrompt.trim()) {
    parts.push(`[System Instruction]:\n${systemPrompt.trim()}`);
  }
  const items = (messages || []).slice(-(historyLimit || 30));
  const baseUploads = uploadsDir || path.join(__dirname, '..', 'uploads');
  for (const m of items) {
    const content = (m.content || '').trim();
    let fileEmbeds = '';
    const fileSummary = [];

    for (const a of (m.attachments || [])) {
      if (!a || !a.name) continue;
      fileSummary.push(a.name);
      const storedName = path.basename(a.url || a.stored || '');
      const filePath = path.join(baseUploads, storedName);
      if (fs.existsSync(filePath)) {
        const ext = path.extname(a.name).toLowerCase();
        if (TEXT_EXTS.has(ext)) {
          try {
            const stat = fs.statSync(filePath);
            if (stat.size <= 2 * 1024 * 1024) {
              const fileContent = fs.readFileSync(filePath, 'utf8');
              const lang = getCodeLang(ext);
              fileEmbeds += `\n\n[Attached File: ${a.name}]\n\`\`\`${lang}\n${fileContent}\n\`\`\``;
            } else {
              fileEmbeds += `\n\n[Attached File: ${a.name} (File size: ${(stat.size / 1024 / 1024).toFixed(1)}MB, exceeds inline limit)]`;
            }
          } catch {}
        } else if (['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp'].includes(ext)) {
          fileEmbeds += `\n\n[Attached Image: ${a.name} — Note: DeepSeek is a pure text/reasoning engine. To analyze images or audio, please select a Gemini model from the topbar.]`;
        } else if (['.mp3', '.wav', '.ogg', '.m4a', '.aac', '.flac'].includes(ext)) {
          fileEmbeds += `\n\n[Attached Audio: ${a.name} — Note: DeepSeek is a pure text/reasoning engine. To transcribe or analyze audio, please select a Gemini model with an AI Studio key.]`;
        }
      }
    }

    const suffix = fileEmbeds || (fileSummary.length ? `\n[Attached files: ${fileSummary.join(', ')}]` : '');
    if (!content && !suffix) continue;
    parts.push(m.role === 'assistant' ? `[Assistant]: ${content}${suffix}` : `${content}${suffix}`);
  }
  return parts.join('\n\n');
}

/* ---- completion SSE: JSON-patch style deltas ---- */
function parseCompletionSSE(raw) {
  let text = '';
  let thought = '';
  let curType = 'RESPONSE';
  let finished = false;

  for (const rawLine of String(raw || '').split('\n')) {
    const line = rawLine.trim();
    if (!line.startsWith('data:')) continue;
    let obj;
    try {
      obj = JSON.parse(line.slice(5).trim());
    } catch {
      continue;
    }
    if (!obj || typeof obj !== 'object') continue;
    if (obj.p === 'response/status') {
      if (obj.v === 'FINISHED') finished = true;
      continue;
    }
    if (obj.p && obj.p.includes('status')) continue;

    const v = obj.v;
    if (v && typeof v === 'object' && v.response && Array.isArray(v.response.fragments)) {
      for (const frag of v.response.fragments) {
        curType = frag.type || 'RESPONSE';
        if (curType === 'THINK' || curType === 'PLAN') {
          thought += frag.content || '';
        } else {
          text += frag.content || '';
        }
      }
    } else if (typeof v === 'string') {
      if (obj.p && (obj.p.includes('think') || obj.p.includes('plan'))) {
        thought += v;
      } else if (curType === 'THINK' || curType === 'PLAN') {
        thought += v;
      } else {
        text += v;
      }
    }
  }
  return { text: text.trim(), thought: thought.trim(), finished };
}

function postCompletion(config, dsSid, prompt, thinking, powValue) {
  return new Promise((resolve, reject) => {
    const token = getToken(config);
    const body = JSON.stringify({
      chat_session_id: dsSid,
      prompt,
      thinking_enabled: !!thinking,
      search_enabled: false,
      ref_file_ids: []
    });
    const timeoutMs = Math.max(180, config.request_timeout_sec || 60) * 1000;
    const req = https.request(
      {
        hostname: HOST,
        path: '/api/v0/chat/completion',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
          Accept: 'text/event-stream',
          Origin: `https://${HOST}`,
          Referer: `https://${HOST}/`,
          'User-Agent': UA,
          Authorization: token.startsWith('Bearer ') ? token : 'Bearer ' + token,
          'x-ds-pow-response': powValue,
          ...(config.deepseek_cookies ? { Cookie: config.deepseek_cookies } : {})
        }
      },
      (res) => {
        let data = '';
        res.on('data', (c) => {
          data += c;
          if (data.length > 3 * 1024 * 1024) req.destroy(new Error('response too large'));
        });
        res.on('end', () => resolve({ status: res.statusCode, ctype: res.headers['content-type'], body: data }));
      }
    );
    req.on('error', reject);
    req.setTimeout(timeoutMs, () => req.destroy(new Error('DeepSeek upstream timeout')));
    req.write(body);
    req.end();
  });
}

async function completeOnce(config, dsSid, prompt, thinking) {
  const chR = await apiCall(config, 'POST', '/api/v0/chat/create_pow_challenge', {
    target_path: '/api/v0/chat/completion'
  });
  let ch = null;
  try {
    ch = JSON.parse(chR.body).data.biz_data.challenge;
  } catch {}
  if (!ch || !ch.challenge) throw new Error('PoW challenge failed (HTTP ' + chR.status + ')');
  const ans = await powSolve(ch);
  if (ans === null) throw new Error('PoW solve failed');
  const res = await postCompletion(config, dsSid, prompt, thinking, powHeader(ch, ans));
  if (res.status !== 200 || !String(res.ctype || '').includes('text/event-stream')) {
    throw new Error('completion rejected (HTTP ' + res.status + '): ' + String(res.body || '').slice(0, 160));
  }
  const parsed = parseCompletionSSE(res.body);
  if (!parsed.text && !parsed.thought) throw new Error('empty upstream response');
  return parsed;
}

/* low-level authed JSON call; returns {status, body} */
function apiCall(config, method, apiPath, bodyObj, extraHeaders) {
  return new Promise((resolve, reject) => {
    const token = getToken(config);
    const body = bodyObj ? JSON.stringify(bodyObj) : '';
    const headers = {
      'Content-Type': 'application/json',
      Accept: '*/*',
      Origin: `https://${HOST}`,
      Referer: `https://${HOST}/`,
      'User-Agent': UA,
      Authorization: token.startsWith('Bearer ') ? token : 'Bearer ' + token,
      ...(extraHeaders || {})
    };
    if (config.deepseek_cookies) headers.Cookie = config.deepseek_cookies;
    if (body) headers['Content-Length'] = Buffer.byteLength(body);
    const req = https.request(
      { hostname: HOST, path: apiPath, method, headers },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
      }
    );
    req.on('error', reject);
    req.setTimeout((config.request_timeout_sec || 60) * 1000, () =>
      req.destroy(new Error('DeepSeek upstream timeout'))
    );
    if (body) req.write(body);
    req.end();
  });
}

async function chat(messages, modelName, config, log) {
  const r = resolveModel(modelName);
  if (r.error) throw new Error(r.error);
  if (!isConfigured(config)) {
    const e = new Error('DeepSeek login token is not configured yet. Please paste your token in Settings.');
    e.code = 'NOT_CONFIGURED';
    throw e;
  }
  const prompt = foldPrompt(messages, config.history_limit, config.uploads_dir, config.system_prompt);
  if (!prompt.trim()) throw new Error('empty prompt');

  const nameLower = String(modelName || '').toLowerCase();
  const thinking = nameLower.includes('reasoner') || nameLower.includes('thinking') || nameLower.includes('v4-pro');

  const ourSid = config.sessionId || (messages && messages[0] && messages[0].sessionId) || 'default';
  let dsSid;
  try {
    dsSid = await getDsSession(config, ourSid);
  } catch (e) {
    // If session creation failed, retry with fresh session
    dsSid = await createDsSession(config);
  }

  const t0 = Date.now();
  const parsed = await completeOnce(config, dsSid, prompt, thinking);
  const replyText = parsed.text || parsed.thought || '';
  return {
    text: replyText,
    thought: parsed.thought,
    ms: Date.now() - t0
  };
}

function refreshDynamicModels(config) {
  if (isConfigured(config)) {
    return [
      { id: 'deepseek-v4-pro', provider: 'deepseek-web', desc: 'DeepSeek V4 Pro — Heavy Coding & Reasoning', output: 'varies', tier: 'pro' },
      { id: 'deepseek-flash', provider: 'deepseek-web', desc: 'DeepSeek V4.1 Flash — Fast 1M Context MoE', output: 'varies', tier: 'pro' },
      { id: 'deepseek-chat', provider: 'deepseek-web', desc: 'DeepSeek Chat — Standard Conversation', output: 'varies', tier: 'pro' },
      { id: 'deepseek-reasoner', provider: 'deepseek-web', desc: 'DeepSeek Reasoner — Chain of Thought', output: 'varies', tier: 'pro' }
    ];
  }
  return [];
}

module.exports = {
  resolveModel,
  listModels,
  isConfigured,
  apiCall,
  powSolve,
  powHeader,
  chat,
  parseCompletionSSE,
  completeOnce,
  refreshDynamicModels
};
