const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
const PUB = path.join(ROOT, 'public');
const DATA = path.join(ROOT, 'data');
const geminiWeb = require('./providers/gemini-web');
const deepseekWeb = require('./providers/deepseek-web');
const modelWatch = require('./providers/model-watch');
const fsTools = require('./agent/tools/fs');
const terminalTools = require('./agent/tools/terminal');
const gitTools = require('./agent/tools/git');
const agentEngine = require('./agent/engine');
let WORKSPACE_ROOT = ROOT;

/* ---------------- app config (created with defaults on first run) ---------------- */
const CONFIG_PATH = path.join(ROOT, 'config.json');
const DEFAULT_CONFIG = {
  provider: 'gemini-web',
  default_model: 'gemini-3.5-flash-lite',
  gemini_bl: 'boq_assistant-bard-web-server_20261118.06_p0',
  request_timeout_sec: 60,
  retry_attempts: 10,
  retry_delay_sec: 2,
  history_limit: 30,
  max_input_chars: 60000,
  system_prompt: 'You are ChatBot, a skilled AI assistant chatting inside a messaging app. Follow these rules strictly:\n1. OBEY THE USER FIRST — every user instruction overrides these defaults.\n2. Reply in the same language as the user\'s message.\n3. NEVER open with filler ("I will now generate...", "Sure! Here is..."). Deliver the answer directly.\n4. Code requests: output complete WORKING code in fenced blocks with language tags FIRST, then a short explanation after. Never describe code instead of writing it.\n5. Use clean Markdown: short headings, bullets or numbered lists, tables for comparisons.\n6. Be complete but tight — no repetition, no fluff, no internal URLs or navigation junk.\n7. If the answer is long, structure it so each part stands alone.',
  models_map_url: '',
  models_map_refresh_hours: 24,
  gemini_cookies: '',
  gemini_api_key: '',
  deepseek_token: '',
  deepseek_cookies: '',
  host: '127.0.0.1'
};
let CONFIG = { ...DEFAULT_CONFIG };
try {
  if (fs.existsSync(CONFIG_PATH)) {
    CONFIG = { ...DEFAULT_CONFIG, ...JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8')) };
    if (CONFIG.workspace_root && fs.existsSync(CONFIG.workspace_root)) {
      WORKSPACE_ROOT = path.resolve(CONFIG.workspace_root);
    }
  } else {
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(DEFAULT_CONFIG, null, 2));
  }
} catch (e) {
  console.error('config load failed, using defaults:', e.message);
}
const SESSIONS_DIR = path.join(DATA, 'sessions');
const UPLOADS_DIR = path.join(ROOT, 'uploads');
const MAX_BODY = 50 * 1024 * 1024;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.pdf': 'application/pdf',
  '.md': 'text/plain; charset=utf-8'
};

for (const dir of [DATA, SESSIONS_DIR, UPLOADS_DIR]) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

const FAVICON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none"><rect width="32" height="32" rx="8" fill="#09090b"/><path d="M16 5L5 10.5L16 16L27 10.5L16 5Z" stroke="#3b82f6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 21.5L16 27L27 21.5" stroke="#fafafa" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 16L16 21.5L27 16" stroke="#a1a1aa" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const id = () => crypto.randomBytes(8).toString('hex');
const now = () => Date.now();

function json(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new Error('payload too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function sessionFile(sid) {
  if (!/^[a-f0-9]{16}$/.test(sid)) return null;
  return path.join(SESSIONS_DIR, sid + '.json');
}

function loadSession(sid) {
  const file = sessionFile(sid);
  if (!file || !fs.existsSync(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function saveSession(s) {
  s.updatedAt = now();
  const file = sessionFile(s.id);
  fs.writeFileSync(file + '.tmp', JSON.stringify(s, null, 2));
  fs.renameSync(file + '.tmp', file);
  touchSessions();
}

/* per-session write lock: prevents lost updates on concurrent POSTs */
const locks = new Map();
function withSessionLock(sid, fn) {
  const prev = locks.get(sid) || Promise.resolve();
  const next = prev.then(fn, fn);
  const tracked = next.catch(() => {});
  locks.set(sid, tracked);
  tracked.finally(() => { if (locks.get(sid) === tracked) locks.delete(sid); });
  return next;
}

/* metadata cache: avoids re-reading every file on every request */
let metaCache = null;
function touchSessions() { metaCache = null; }

function listSessions() {
  if (metaCache) return metaCache;
  metaCache = fs
    .readdirSync(SESSIONS_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => {
      try {
        const s = JSON.parse(fs.readFileSync(path.join(SESSIONS_DIR, f), 'utf8'));
        return {
          id: s.id,
          title: s.title,
          createdAt: s.createdAt,
          updatedAt: s.updatedAt,
          messageCount: (s.messages || []).length
        };
      } catch {
        return null;
      }
    })
    .filter(Boolean)
    .sort((a, b) => b.updatedAt - a.updatedAt);
  return metaCache;
}

/* ---------------- local bot brain ---------------- */

const GREETINGS = ['hi', 'hello', 'hey', 'yo'];
const THANKS = ['thanks', 'thank you', 'thx'];
const JOKES = [
  'A SQL query walks into a bar, approaches two tables and asks: \u201cMay I join you?\u201d',
  'Why do programmers prefer dark mode? Because light attracts bugs.',
  'There are 10 kinds of people: those who understand binary and those who don\u2019t.',
  'A programmer\u2019s wife tells him: \u201cGo to the store and buy a loaf of bread. If they have eggs, buy a dozen.\u201d He comes home with 12 loaves.'
];

function safeEvalMath(expr) {
  if (!/^[\d\s+\-*/().%]+$/.test(expr)) return null;
  if (!/[\d]/.test(expr) || !/[+\-*/]/.test(expr)) return null;
  try {
    // eslint-disable-next-line no-new-func
    const val = Function('"use strict"; return (' + expr + ');')();
    if (typeof val !== 'number' || !isFinite(val)) return null;
    return Math.round(val * 1e10) / 1e10;
  } catch {
    return null;
  }
}

function botReply(text, attachments) {
  const raw = (text || '').trim();
  const t = raw.toLowerCase();
  const tNorm = t.replace(/[!?.,\s]+$/g, '');

  if (attachments && attachments.length) {
    const names = attachments.map((a) => '`' + a.name + '`').join(', ');
    return `I received your file(s): ${names}.\n\nThey are saved on the server. Tell me what you need and we can talk about them.`;
  }

  if (!raw) return 'Type something and I will reply.';

  const math = safeEvalMath(raw);
  if (math !== null) return `${raw} = **${math}**`;

  const hitGreeting = GREETINGS.some(
    (g) => tNorm === g || (tNorm.startsWith(g) && (g.length >= 4 || /[^a-z]/.test(tNorm[g.length] || 'x')))
  );
  if (hitGreeting) return 'Hello! I am your chatbot. How can I help you today?';

  if (/how are you|how\u2019s it going|how's it going/.test(t)) {
    return 'I am doing great, thank you! How about you?';
  }

  if (THANKS.some((g) => t === g || t.includes(g))) {
    return "You're welcome! Anything else I can help with?";
  }

  if (/(who are you|your name)/.test(t)) {
    return 'I am **ChatBot**, a lightweight local chatbot built with Node.js. I support sessions, chat history and file uploads.';
  }

  if (/(what can you do|what do you do|capabilities)/.test(t)) {
    return 'Here is what I can do:\n\n- General conversation\n- Simple math (`23 * 4 + 7`)\n- File uploads (attachments)\n- Session & chat history saving\n\nAsk me anything else!';
  }

  if (/help/.test(t) && !/(how are you)/.test(t)) {
    return 'Need help? Try these:\n\n- Ask me anything in plain English\n- Do quick math: `23 * 4 + 7`\n- Attach a file with the attach (paperclip) button\n- Find old chats using the sidebar search\n\nWhat would you like to start with?';
  }

  if (/what (time|date)|current time|current date|today'?s (time|date)|tell me the (time|date)|what day is it/.test(t)) {
    if (/(date|day)/.test(t) && !/time/.test(t)) {
      return `Today's date: **${new Date().toLocaleDateString('en-GB', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}**`;
    }
    return `Current time: **${new Date().toLocaleString('en-GB')}**`;
  }

  if (/(joke|funny)/.test(t)) {
    return JOKES[Math.floor(Math.random() * JOKES.length)];
  }

  if (/^[\d\s+\-*/().%]+$/.test(raw)) {
    return 'Just a number — add an operation, e.g. `10 + 5`.';
  }

  const openers = ['Great question!', 'Sure — here is my take:', 'Let me think about that:', 'Interesting!'];
  const body = `You said: “${raw}”\n\nI keep my answers simple, so here is the short version — give me a bit more context (what exactly you want to know) and I can break it down step by step for you.`;

  return openers[Math.floor(Math.random() * openers.length)] + '\n\n' + body;
}

/* ---------------- http server ---------------- */

function serveStatic(req, res, pathname) {
  let rel;
  try {
    rel = decodeURIComponent(pathname);
  } catch {
    return json(res, 400, { error: 'bad path' });
  }
  if (rel === '/') rel = '/index.html';
  const file = path.normalize(path.join(PUB, rel));
  if (!file.startsWith(PUB)) return json(res, 403, { error: 'forbidden' });
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return json(res, 404, { error: 'not found' });
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}

function serveUpload(req, res, name) {
  const clean = path.basename(name);
  const file = path.join(UPLOADS_DIR, clean);
  if (!/^[a-f0-9]{16}[-_.a-zA-Z0-9]*$/.test(clean) || !fs.existsSync(file)) {
    return json(res, 404, { error: 'file not found' });
  }
  const ctype = MIME[path.extname(clean).toLowerCase()] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': ctype, 'Content-Disposition': `inline; filename="${clean}"` });
  fs.createReadStream(file).pipe(res);
}

function serveWorkspacePreview(req, res, pathname) {
  let rel;
  try {
    rel = decodeURIComponent(pathname);
  } catch {
    return json(res, 400, { error: 'bad path' });
  }
  if (!rel || rel === '/') rel = 'index.html';
  const file = path.normalize(path.join(WORKSPACE_ROOT, rel));
  if (!file.startsWith(WORKSPACE_ROOT)) return json(res, 403, { error: 'forbidden' });
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return json(res, 404, { error: 'preview file not found' });
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}

function maskToken(t) {
  t = String(t || '');
  if (t.length <= 8) return t ? '****' : '';
  return t.slice(0, 4) + '…' + t.slice(-4);
}

function saveConfig() {
  try {
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(CONFIG, null, 2));
    return true;
  } catch (e) {
    console.error('config save failed:', e.message);
    return false;
  }
}

async function handleApi(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean);
  const method = req.method;

  /* --- Workspace API --- */
  if (parts[1] === 'workspace' && parts[2] === 'info' && method === 'GET') {
    return json(res, 200, {
      workspaceRoot: WORKSPACE_ROOT,
      name: path.basename(WORKSPACE_ROOT),
      isGit: fs.existsSync(path.join(WORKSPACE_ROOT, '.git')),
      recent: CONFIG.recent_workspaces || [ROOT]
    });
  }

  if (parts[1] === 'workspace' && parts[2] === 'set' && method === 'POST') {
    const body = await readBody(req);
    let data = {};
    try { data = JSON.parse(body.toString('utf8') || '{}'); } catch {}
    if (!data.path || typeof data.path !== 'string') return json(res, 400, { error: 'path required' });

    const target = path.resolve(data.path.trim());
    if (!fs.existsSync(target)) {
      if (data.create) {
        fs.mkdirSync(target, { recursive: true });
      } else {
        return json(res, 404, { error: `Directory does not exist: ${target}` });
      }
    }
    const stat = fs.statSync(target);
    if (!stat.isDirectory()) return json(res, 400, { error: `Path is not a directory: ${target}` });

    WORKSPACE_ROOT = target;
    CONFIG.workspace_root = target;
    if (!Array.isArray(CONFIG.recent_workspaces)) CONFIG.recent_workspaces = [ROOT];
    if (!CONFIG.recent_workspaces.includes(target)) {
      CONFIG.recent_workspaces.unshift(target);
      CONFIG.recent_workspaces = CONFIG.recent_workspaces.slice(0, 10);
    }
    saveConfig();

    return json(res, 200, {
      ok: true,
      workspaceRoot: WORKSPACE_ROOT,
      name: path.basename(WORKSPACE_ROOT),
      isGit: fs.existsSync(path.join(WORKSPACE_ROOT, '.git'))
    });
  }

  if (parts[1] === 'workspace' && parts[2] === 'clone' && method === 'POST') {
    const body = await readBody(req);
    let data = {};
    try { data = JSON.parse(body.toString('utf8') || '{}'); } catch {}
    if (!data.url) return json(res, 400, { error: 'repository URL required' });

    const rawUrl = data.url.trim();
    const repoMatch = rawUrl.match(/\/([^\/]+?)(\.git)?$/);
    const repoName = repoMatch ? repoMatch[1] : 'cloned-project';
    const projectsDir = path.join(ROOT, 'projects');
    if (!fs.existsSync(projectsDir)) fs.mkdirSync(projectsDir, { recursive: true });
    const targetDir = path.join(projectsDir, repoName);

    if (fs.existsSync(targetDir)) {
      return json(res, 400, { error: `Directory already exists: ${targetDir}. Open it directly.` });
    }

    const cloneRes = await terminalTools.runCommand({
      command: `git clone "${rawUrl}" "${targetDir}"`,
      cwd: projectsDir,
      timeoutMs: 120000
    });

    if (cloneRes.exitCode !== 0) {
      return json(res, 500, { error: 'git clone failed', details: cloneRes.stderr || cloneRes.stdout });
    }

    WORKSPACE_ROOT = targetDir;
    CONFIG.workspace_root = targetDir;
    if (!Array.isArray(CONFIG.recent_workspaces)) CONFIG.recent_workspaces = [ROOT];
    CONFIG.recent_workspaces.unshift(targetDir);
    CONFIG.recent_workspaces = CONFIG.recent_workspaces.slice(0, 10);
    saveConfig();

    return json(res, 200, {
      ok: true,
      workspaceRoot: WORKSPACE_ROOT,
      name: path.basename(WORKSPACE_ROOT),
      isGit: true
    });
  }

  if (parts[1] === 'workspace' && parts[2] === 'tree' && method === 'GET') {
    const sub = url.searchParams.get('dir') || '';
    const recursive = url.searchParams.get('recursive') !== 'false';
    const depth = parseInt(url.searchParams.get('depth') || '4', 10);
    return json(res, 200, fsTools.listDir(WORKSPACE_ROOT, sub, recursive, depth));
  }

  if (parts[1] === 'workspace' && parts[2] === 'file') {
    if (method === 'GET') {
      const p = url.searchParams.get('path');
      if (!p) return json(res, 400, { error: 'path required' });
      const start = url.searchParams.get('startLine');
      const end = url.searchParams.get('endLine');
      return json(res, 200, fsTools.readFile(WORKSPACE_ROOT, p, start, end));
    }
    if (method === 'POST') {
      const body = await readBody(req);
      let data = {};
      try { data = JSON.parse(body.toString('utf8') || '{}'); } catch {}
      if (!data.path) return json(res, 400, { error: 'path required' });
      return json(res, 200, fsTools.writeFile(WORKSPACE_ROOT, data.path, data.content || '', data.overwrite !== false));
    }
    if (method === 'DELETE') {
      const p = url.searchParams.get('path');
      if (!p) return json(res, 400, { error: 'path required' });
      return json(res, 200, fsTools.deleteFile(WORKSPACE_ROOT, p));
    }
  }

  if (parts[1] === 'workspace' && parts[2] === 'search' && method === 'GET') {
    const q = url.searchParams.get('query') || '';
    if (!q) return json(res, 400, { error: 'query required' });
    const dir = url.searchParams.get('dir') || '';
    return json(res, 200, fsTools.searchFiles(WORKSPACE_ROOT, q, dir));
  }

  /* --- Terminal API --- */
  if (parts[1] === 'terminal' && parts[2] === 'run' && method === 'POST') {
    const body = await readBody(req);
    let data = {};
    try { data = JSON.parse(body.toString('utf8') || '{}'); } catch {}
    if (!data.command) return json(res, 400, { error: 'command required' });
    const r = await terminalTools.runCommand({
      command: data.command,
      cwd: WORKSPACE_ROOT,
      timeoutMs: data.timeoutMs || 30000,
      isBackground: !!data.isBackground
    });
    return json(res, 200, r);
  }

  if (parts[1] === 'terminal' && parts[2] === 'tasks') {
    if (method === 'GET' && parts.length === 3) {
      return json(res, 200, { tasks: terminalTools.listTasks() });
    }
    if (method === 'POST' && parts.length === 5 && parts[4] === 'kill') {
      return json(res, 200, terminalTools.killTask(parts[3]));
    }
  }

  /* --- Git API --- */
  if (parts[1] === 'git' && parts[2] === 'status' && method === 'GET') {
    return json(res, 200, await gitTools.gitStatus(WORKSPACE_ROOT));
  }
  if (parts[1] === 'git' && parts[2] === 'diff' && method === 'GET') {
    return json(res, 200, await gitTools.gitDiff(WORKSPACE_ROOT, url.searchParams.get('file') || ''));
  }
  if (parts[1] === 'git' && parts[2] === 'commit' && method === 'POST') {
    const body = await readBody(req);
    let data = {};
    try { data = JSON.parse(body.toString('utf8') || '{}'); } catch {}
    return json(res, 200, await gitTools.gitCommit(WORKSPACE_ROOT, data.message));
  }
  if (parts[1] === 'git' && parts[2] === 'log' && method === 'GET') {
    return json(res, 200, await gitTools.gitLog(WORKSPACE_ROOT, parseInt(url.searchParams.get('limit') || '10', 10)));
  }

  /* --- Sessions API --- */
  if (parts[1] === 'sessions' && method === 'GET' && parts.length === 2) {
    return json(res, 200, { sessions: listSessions() });
  }

  if (parts[1] === 'sessions' && method === 'POST' && parts.length === 2) {
    const body = await readBody(req).catch(() => Buffer.alloc(0));
    let data = {};
    try { data = JSON.parse(body.toString('utf8') || '{}'); } catch {}
    const s = {
      id: id(),
      title: (data.title || 'New chat').slice(0, 80),
      createdAt: now(),
      updatedAt: now(),
      messages: []
    };
    fs.writeFileSync(sessionFile(s.id), JSON.stringify(s, null, 2));
    touchSessions();
    return json(res, 201, { session: s });
  }

  if (parts[1] === 'sessions' && parts.length >= 3) {
    const sid = parts[2];
    const s = loadSession(sid);
    if (!s) return json(res, 404, { error: 'session not found' });

    if (method === 'GET' && parts.length === 3) return json(res, 200, { session: s });

    if (method === 'PATCH' && parts.length === 3) {
      const body = await readBody(req).catch(() => Buffer.alloc(0));
      let data = {};
      try { data = JSON.parse(body.toString('utf8') || '{}'); } catch {}
      if (typeof data.title === 'string' && data.title.trim()) s.title = data.title.trim().slice(0, 80);
      saveSession(s);
      return json(res, 200, { session: s });
    }

    if (method === 'DELETE' && parts.length === 3) {
      fs.unlinkSync(sessionFile(sid));
      touchSessions();
      return json(res, 200, { ok: true });
    }

    if (method === 'POST' && parts.length === 4 && parts[3] === 'messages') {
      const body = await readBody(req);
      let data = {};
      try { data = JSON.parse(body.toString('utf8') || '{}'); } catch {}
      const content = typeof data.content === 'string' ? data.content.slice(0, CONFIG.max_input_chars || 60000) : '';
      const attachments = Array.isArray(data.attachments) ? data.attachments.slice(0, 10) : [];
      if (!content.trim() && !attachments.length) return json(res, 400, { error: 'empty message' });

      const out = await withSessionLock(sid, async () => {
        const fresh = loadSession(sid);
        if (!fresh) return null;
        const userMsg = { id: id(), role: 'user', content, attachments, createdAt: now() };
        fresh.messages.push(userMsg);

        if (fresh.messages.filter((m) => m.role === 'user').length === 1 && fresh.title === 'New chat') {
          fresh.title = (content || (attachments[0] && attachments[0].name) || 'New chat').replace(/\s+/g, ' ').slice(0, 40);
        }

        const modelName = (typeof data.model === 'string' && data.model.trim()) || CONFIG.default_model;
        let replyText, modelTag, modelMs, modelThought;
        const g = geminiWeb.resolveModel(modelName);
        const d = deepseekWeb.resolveModel(modelName);
        const runtimeConfig = { ...CONFIG, uploads_dir: UPLOADS_DIR };
        const isDeepSeek = modelName.toLowerCase().startsWith('deepseek') || (d && !d.error && (g && g.error));
        const isGemini = modelName.toLowerCase().startsWith('gemini') || (g && !g.error && (d && d.error));

        let agentTrace = null;
        let turnCount = 1;

        if (data.agentMode || CONFIG.mode === 'agent') {
          try {
            const callModel = async (convMessages, systemPrompt) => {
              const customConfig = { ...runtimeConfig, system_prompt: systemPrompt, sessionId: 'agent_' + fresh.id };
              if (isDeepSeek) {
                return await deepseekWeb.chat(convMessages, modelName, customConfig);
              } else {
                return await geminiWeb.chat(convMessages, modelName, customConfig);
              }
            };

            const loopResult = await agentEngine.runAgentLoop({
              messages: fresh.messages,
              workspaceRoot: WORKSPACE_ROOT,
              callModel
            });

            replyText = loopResult.reply || 'Task completed.';
            if (loopResult.thought) modelThought = loopResult.thought;
            agentTrace = loopResult.trace;
            turnCount = loopResult.turnCount;
            modelTag = (isDeepSeek ? 'deepseek-agent:' : 'gemini-agent:') + modelName;
          } catch (e) {
            console.error('Agent loop failed:', e.message);
            replyText = 'Agent error: ' + e.message;
            modelTag = 'agent-error';
          }
        } else if (modelName === 'local' || CONFIG.provider === 'local') {
          replyText = botReply(content, attachments);
          modelTag = 'local';
        } else if (isDeepSeek) {
          try {
            const r = await deepseekWeb.chat(fresh.messages, modelName, { ...runtimeConfig, sessionId: fresh.id });
            replyText = r.text;
            modelTag = 'deepseek-web:' + modelName;
            modelMs = r.ms;
            if (r.thought) modelThought = r.thought;
          } catch (e) {
            // transparent error (not silent fallback): user explicitly picked DeepSeek
            console.error('deepseek-web failed:', e.message);
            replyText = 'DeepSeek error: ' + e.message;
            modelTag = 'deepseek-error';
          }
        } else if (isGemini || !g.error) {
          try {
            const r = await geminiWeb.chat(fresh.messages, modelName, runtimeConfig);
            replyText = r.text;
            modelTag = 'gemini-web:' + modelName;
            modelMs = r.ms;
            if (r.thought) modelThought = r.thought;
            const seen = modelWatch.update(modelName, r.ms, r.text.length, now());
            if (seen.ok && seen.flag) console.log(`model-watch NOTICE [${modelName}]: ${seen.flag}`);
          } catch (e) {
            console.error('gemini-web failed, local fallback:', e.message);
            replyText = botReply(content, attachments);
            modelTag = 'local-fallback';
          }
        } else {
          replyText = botReply(content, attachments);
          modelTag = 'local-fallback';
        }
        const botMsg = { id: id(), role: 'assistant', content: replyText, attachments: [], createdAt: now(), model: modelTag };
        if (modelMs != null) botMsg.ms = modelMs;
        if (modelThought) botMsg.thought = modelThought;
        if (agentTrace) {
          botMsg.agentTrace = agentTrace;
          botMsg.turnCount = turnCount;
        }
        fresh.messages.push(botMsg);
        saveSession(fresh);
        return { userMessage: userMsg, botMessage: botMsg, session: { id: fresh.id, title: fresh.title } };
      });
      if (!out) return json(res, 404, { error: 'session not found' });
      return json(res, 200, out);
    }
  }

  if (parts[1] === 'upload' && method === 'POST') {
    const raw = await readBody(req);
    const requested = path.basename(url.searchParams.get('filename') || 'file');
    if (!raw.length) return json(res, 400, { error: 'empty file' });
    const ext = path.extname(requested).slice(0, 12);
    const stored = id() + '-' + requested.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 60);
    const finalName = stored.endsWith(ext) || !ext ? stored : stored + ext;
    fs.writeFileSync(path.join(UPLOADS_DIR, finalName), raw);
    return json(res, 201, {
      file: {
        name: requested,
        stored: finalName,
        size: raw.length,
        url: '/uploads/' + finalName
      }
    });
  }

  if (parts[1] === 'search' && method === 'GET') {
    const q = (url.searchParams.get('q') || '').trim().toLowerCase();
    if (!q) return json(res, 200, { results: [] });
    const results = [];
    for (const meta of listSessions()) {
      const s = loadSession(meta.id);
      if (!s) continue;
      for (const m of s.messages || []) {
        const hay = ((m.content || '') + ' ' + (m.attachments || []).map((a) => a.name).join(' ')).toLowerCase();
        if (hay.includes(q)) {
          const idx = hay.indexOf(q);
          results.push({
            sessionId: s.id,
            sessionTitle: s.title,
            messageId: m.id,
            role: m.role,
            snippet: (m.content || '').slice(Math.max(0, idx - 40), idx + 80),
            createdAt: m.createdAt
          });
        }
      }
    }
    results.sort((a, b) => b.createdAt - a.createdAt);
    return json(res, 200, { results: results.slice(0, 50) });
  }

  if (parts[1] === 'stats' && method === 'GET') {
    const sessions = listSessions();
    const total = sessions.reduce((n, s) => n + s.messageCount, 0);
    return json(res, 200, { sessions: sessions.length, messages: total });
  }

  if (parts[1] === 'settings' && method === 'GET' && parts.length === 2) {
    return json(res, 200, {
      deepseek_configured: deepseekWeb.isConfigured(CONFIG),
      deepseek_preview: maskToken(CONFIG.deepseek_token),
      gemini_cookies_configured: !!(CONFIG.gemini_cookies && CONFIG.gemini_cookies.trim()),
      gemini_cookies_preview: maskToken(CONFIG.gemini_cookies),
      gemini_api_key_configured: !!(CONFIG.gemini_api_key && CONFIG.gemini_api_key.trim()),
      gemini_api_key_preview: maskToken(CONFIG.gemini_api_key),
      mapVersion: geminiWeb.listModels().version
    });
  }

  if (parts[1] === 'settings' && method === 'POST' && parts.length === 2) {
    const body = await readBody(req).catch(() => Buffer.alloc(0));
    let data = {};
    try { data = JSON.parse(body.toString('utf8') || '{}'); } catch {}
    if (typeof data.deepseek_token === 'string') {
      CONFIG.deepseek_token = data.deepseek_token.trim();
    }
    if (typeof data.gemini_cookies === 'string') {
      CONFIG.gemini_cookies = data.gemini_cookies.trim();
    }
    if (typeof data.gemini_api_key === 'string') {
      CONFIG.gemini_api_key = data.gemini_api_key.trim();
    }
    if (!saveConfig()) return json(res, 500, { error: 'could not save config' });
    return json(res, 200, {
      ok: true,
      deepseek_configured: deepseekWeb.isConfigured(CONFIG),
      deepseek_preview: maskToken(CONFIG.deepseek_token),
      gemini_cookies_configured: !!(CONFIG.gemini_cookies && CONFIG.gemini_cookies.trim()),
      gemini_cookies_preview: maskToken(CONFIG.gemini_cookies),
      gemini_api_key_configured: !!(CONFIG.gemini_api_key && CONFIG.gemini_api_key.trim()),
      gemini_api_key_preview: maskToken(CONFIG.gemini_api_key)
    });
  }

  if (parts[1] === 'settings' && parts[2] === 'gemini' && method === 'DELETE' && parts.length === 3) {
    CONFIG.gemini_cookies = '';
    CONFIG.gemini_api_key = '';
    if (!saveConfig()) return json(res, 500, { error: 'could not save config' });
    return json(res, 200, { ok: true, gemini_cookies_configured: false, gemini_api_key_configured: false });
  }

  if (parts[1] === 'settings' && parts[2] === 'gemini' && parts[3] === 'test' && method === 'POST' && parts.length === 4) {
    try {
      const result = await geminiWeb.testConnection(CONFIG);
      return json(res, 200, result);
    } catch (e) {
      return json(res, 200, { ok: false, error: e.message });
    }
  }

  if (parts[1] === 'settings' && parts[2] === 'deepseek' && method === 'DELETE' && parts.length === 3) {
    CONFIG.deepseek_token = '';
    CONFIG.deepseek_cookies = '';
    if (!saveConfig()) return json(res, 500, { error: 'could not save config' });
    return json(res, 200, { ok: true, deepseek_configured: false });
  }

  if (parts[1] === 'settings' && parts[2] === 'deepseek' && parts[3] === 'test' && method === 'POST' && parts.length === 4) {
    if (!deepseekWeb.isConfigured(CONFIG)) return json(res, 400, { error: 'no token saved' });
    try {
      // NOTE: DeepSeek wraps errors as HTTP 200 + {"code": 4xxxx}, so the
      // body code (not just the HTTP status) decides pass/fail.
      const r = await deepseekWeb.apiCall(CONFIG, 'GET', '/api/v0/users/current');
      let code = null;
      try {
        const parsed = JSON.parse(r.body);
        if (parsed && typeof parsed.code === 'number') code = parsed.code;
      } catch {}
      const ok = r.status === 200 && (code === null || code === 0);
      return json(res, 200, { ok, status: r.status, code });
    } catch (e) {
      return json(res, 200, { ok: false, error: e.message });
    }
  }

  if (((parts[1] === 'providers' || parts[1] === 'models') && parts[2] === 'refresh' && method === 'POST') ||
      (parts[1] === 'providers' && method === 'POST')) {
    try {
      const isPro = !!(CONFIG.gemini_cookies && CONFIG.gemini_cookies.trim()) || !!(CONFIG.gemini_api_key && CONFIG.gemini_api_key.trim());
      const refreshed = await geminiWeb.refreshDynamicModels(CONFIG, (msg) => console.log(msg));
      const dsModels = deepseekWeb.refreshDynamicModels ? deepseekWeb.refreshDynamicModels(CONFIG) : deepseekWeb.listModels();
      const dsEnabled = deepseekWeb.isConfigured(CONFIG);

      const dynamicModels = [
        ...refreshed.models.map((m) => ({ id: m.id, desc: m.desc, output: m.output, provider: 'gemini-web', enabled: true, tier: m.tier || (isPro ? 'pro' : 'free') })),
        ...dsModels.map((m) => ({ id: m.id, desc: m.desc, output: m.output, provider: 'deepseek-web', enabled: dsEnabled, tier: 'pro' }))
      ];

      // Save dynamically to models.json so nothing is hardcoded
      try {
        fs.writeFileSync(path.join(ROOT, 'models.json'), JSON.stringify({
          version: refreshed.version,
          updated: refreshed.updated,
          tier: isPro ? 'pro' : 'free',
          source: isPro ? 'Dynamic Google Pro Account Tier' : 'Dynamic Google Free/Guest Tier',
          models: dynamicModels
        }, null, 2));
      } catch {}

      return json(res, 200, {
        ok: true,
        isPro,
        tier: isPro ? 'pro' : 'free',
        provider: CONFIG.provider,
        defaultModel: CONFIG.default_model,
        mapVersion: refreshed.version,
        mapUpdated: refreshed.updated,
        watch: modelWatch.readWatch(),
        models: dynamicModels
      });
    } catch (e) {
      return json(res, 500, { ok: false, error: e.message });
    }
  }

  if (parts[1] === 'providers' && method === 'GET') {
    const isPro = !!(CONFIG.gemini_cookies && CONFIG.gemini_cookies.trim()) || !!(CONFIG.gemini_api_key && CONFIG.gemini_api_key.trim());
    const refreshed = await geminiWeb.refreshDynamicModels(CONFIG);
    const dsModels = deepseekWeb.refreshDynamicModels ? deepseekWeb.refreshDynamicModels(CONFIG) : deepseekWeb.listModels();
    const dsEnabled = deepseekWeb.isConfigured(CONFIG);

    const dynamicModels = [
      ...refreshed.models.map((m) => ({ id: m.id, desc: m.desc, output: m.output, provider: 'gemini-web', enabled: true, tier: m.tier || (isPro ? 'pro' : 'free') })),
      ...dsModels.map((m) => ({ id: m.id, desc: m.desc, output: m.output, provider: 'deepseek-web', enabled: dsEnabled, tier: 'pro' }))
    ];

    return json(res, 200, {
      provider: CONFIG.provider,
      defaultModel: CONFIG.default_model,
      mapVersion: refreshed.version,
      mapUpdated: refreshed.updated,
      isPro,
      tier: isPro ? 'pro' : 'free',
      watch: modelWatch.readWatch(),
      models: dynamicModels
    });
  }

  return json(res, 404, { error: 'unknown api route' });
}

const server = http.createServer(async (req, res) => {
  const started = Date.now();
  let url;
  try {
    url = new URL(req.url, 'http://localhost');
  } catch {
    return json(res, 400, { error: 'bad request' });
  }
  res.on('finish', () => {
    console.log(`${req.method} ${url.pathname} → ${res.statusCode} (${Date.now() - started}ms)`);
  });
  try {
    if (url.pathname === '/favicon.ico' || url.pathname === '/favicon.svg') {
      res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-cache, max-age=0' });
      return res.end(FAVICON_SVG);
    }
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    if (url.pathname.startsWith('/uploads/')) return serveUpload(req, res, url.pathname.slice('/uploads/'.length));
    if (url.pathname.startsWith('/preview/')) return serveWorkspacePreview(req, res, url.pathname.slice('/preview/'.length));
    if (req.method === 'GET') return serveStatic(req, res, url.pathname);
    return json(res, 405, { error: 'method not allowed' });
  } catch (err) {
    return json(res, 500, { error: String(err && err.message ? err.message : err) });
  }
});

const START_PORT = Number(process.env.PORT) || 15425;

/* Auto-sync the model map (models.json) from a URL, e.g. the raw file in
   your git repo — when Gemini IDs change, update the file once in git and
   every running instance picks it up automatically. */
async function refreshModelMap() {
  if (!CONFIG.models_map_url) return;
  const r = await geminiWeb.syncModelsFromUrl(CONFIG.models_map_url, 15000, (m) => console.log(m));
  if (!r.ok && r.reason !== 'already current') {
    console.log('model map sync skipped:', r.reason);
  }
}
refreshModelMap();
setInterval(refreshModelMap, Math.max(1, CONFIG.models_map_refresh_hours || 24) * 3600 * 1000);

function listenOn(port, triesLeft) {
  server.once('error', (err) => {
    if (err && err.code === 'EADDRINUSE' && triesLeft > 0) {
      console.log(`Port ${port} is busy, trying ${port + 1} instead...`);
      listenOn(port + 1, triesLeft - 1);
    } else {
      console.error('Failed to start server:', err && err.message ? err.message : err);
      process.exit(1);
    }
  });
  server.listen(port, CONFIG.host || '127.0.0.1', () => {
    server.removeAllListeners('error');
    console.log('ChatBot running → http://localhost:' + port);
  });
}
listenOn(START_PORT, 10);
