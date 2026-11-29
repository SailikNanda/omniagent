/*
 * gemini-web provider — anonymous access & authenticated cookie/API key access
 * to Gemini web's StreamGenerate endpoint and Google AI Studio API.
 *
 * Zero external dependencies.
 * If config.gemini_api_key is set: calls official Gemini API.
 * If config.gemini_cookies is set: calls Gemini Web with user's authenticated Google session (Pro / Advanced / full limits).
 * Otherwise: calls Gemini Web anonymously (free tier fallback).
 */
const https = require('https');
const querystring = require('querystring');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const MODELS_PATH = path.join(__dirname, '..', 'models.json');

/* Built-in fallback if models.json is missing or corrupt */
const BUILTIN_MODELS = {
  version: 10,
  updated: '2026-11-29',
  models: [
    { id: 'gemini-4-hydrogen', mode: 1, think: 4, desc: 'Gemini 4 Hydrogen — High-efficiency coding & agent speed', output: '~15k chars' },
    { id: 'gemini-3.8-flash', mode: 1, think: 4, desc: 'Gemini 3.8 Flash — Fast reasoning & logic', output: '~10k chars' },
    { id: 'gemini-3.8-thinking', mode: 2, think: 0, desc: 'Gemini 3.8 Deep Thinking — Maximum reasoning depth', output: '~20k chars' },
    { id: 'gemini-3.1-pro', mode: 3, think: 4, desc: 'Gemini Pro — Advanced frontier model (needs Google Cookie or Key)', output: '~20k chars' },
    { id: 'gemini-auto', mode: 4, think: 4, desc: 'Auto — Google dynamically picks (free/pro)', output: 'varies' },
    { id: 'gemini-3.5-flash-lite', mode: 6, think: 4, desc: 'Flash-Lite 3.5 — 100% Free guaranteed fallback', output: '~10k chars' },
    { id: 'gemini-3.5-flash-thinking', mode: 2, think: 0, desc: 'Flash-Thinking 3.5 — Deep logic (~20k chars)', output: '~20k chars' }
  ]
};

const MODELS = BUILTIN_MODELS;
let modelsMtime = 0;
let modelsById = {};

function indexModels() {
  modelsById = {};
  for (const m of MODELS.models || []) {
    if (m && m.id && Number.isInteger(m.mode) && (!m.provider || m.provider === 'gemini-web')) {
      modelsById[m.id] = m;
    }
  }
}

function loadModelsFromDisk() {
  try {
    const st = fs.statSync(MODELS_PATH);
    if (st.mtimeMs === modelsMtime) return false;
    const data = JSON.parse(fs.readFileSync(MODELS_PATH, 'utf8'));
    if (!data || !Array.isArray(data.models) || !data.models.length) throw new Error('bad shape');
    MODELS.version = data.version || 0;
    MODELS.updated = data.updated || '';
    MODELS.models = data.models;
    modelsMtime = st.mtimeMs;
    indexModels();
    return true;
  } catch {
    if (!Object.keys(modelsById).length) indexModels();
    return false;
  }
}

function listModels() {
  loadModelsFromDisk(); // hot-reload on edit, no restart needed
  const models = (MODELS.models || []).filter((m) => m && (!m.provider || m.provider === 'gemini-web'));
  return { version: MODELS.version, updated: MODELS.updated, models };
}

/* Auto-sync the mapping from a URL */
function syncModelsFromUrl(url, timeoutMs, log) {
  return new Promise((resolve) => {
    if (!url) return resolve({ ok: false, reason: 'no url configured' });
    let parsed;
    try {
      parsed = new URL(url);
    } catch {
      return resolve({ ok: false, reason: 'bad url' });
    }
    const get = parsed.protocol === 'http:' ? require('http').get : https.get;
    const req = get(url, { headers: { 'User-Agent': UA } }, (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        return resolve({ ok: false, reason: 'http ' + res.statusCode });
      }
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => {
        try {
          const data = JSON.parse(body);
          if (!data || !Array.isArray(data.models) || !data.models.length) {
            return resolve({ ok: false, reason: 'bad shape' });
          }
          const remoteVer = data.version || 0;
          loadModelsFromDisk();
          if (remoteVer > (MODELS.version || 0)) {
            fs.writeFileSync(MODELS_PATH, JSON.stringify(data, null, 2));
            modelsMtime = 0;
            loadModelsFromDisk();
            if (log) log(`models.json auto-updated to v${remoteVer}`);
            return resolve({ ok: true, version: remoteVer });
          }
          return resolve({ ok: false, reason: 'already current' });
        } catch (e) {
          return resolve({ ok: false, reason: 'parse error' });
        }
      });
    });
    req.on('error', (e) => resolve({ ok: false, reason: e.message }));
    req.setTimeout(timeoutMs || 15000, () => { req.destroy(); resolve({ ok: false, reason: 'timeout' }); });
  });
}

loadModelsFromDisk();

const ENDPOINT_PATH = '/_/BardChatUi/data/assistant.lamda.BardFrontendService/StreamGenerate';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

/* "model@think=N" override */
function resolveModel(name) {
  let thinkOverride = null;
  let base = String(name || '');
  const at = base.indexOf('@think=');
  if (at !== -1) {
    const n = parseInt(base.slice(at + 7), 10);
    if (!Number.isNaN(n)) thinkOverride = Math.max(0, Math.min(4, n));
    base = base.slice(0, at);
  }
  const cfg = modelsById[base];
  if (cfg) {
    return { name: base, mode: cfg.mode, think: thinkOverride !== null ? thinkOverride : cfg.think };
  }

  // Dynamic fallback mapping for modern Gemini models
  const b = base.toLowerCase();
  if (b.includes('neon')) return { name: base, mode: 3, think: thinkOverride !== null ? thinkOverride : 4 };
  if (b.includes('carbon')) return { name: base, mode: 3, think: thinkOverride !== null ? thinkOverride : 0 };
  if (b.includes('argon')) return { name: base, mode: 3, think: thinkOverride !== null ? thinkOverride : 4 };
  if (b.includes('pro')) return { name: base, mode: 3, think: thinkOverride !== null ? thinkOverride : 4 };
  if (b.includes('thinking')) return { name: base, mode: 2, think: thinkOverride !== null ? thinkOverride : 0 };
  if (b.includes('lite')) return { name: base, mode: 6, think: thinkOverride !== null ? thinkOverride : 4 };
  if (b.includes('flash') || b.includes('hydrogen')) return { name: base, mode: 1, think: thinkOverride !== null ? thinkOverride : 4 };
  if (b.includes('auto')) return { name: base, mode: 4, think: thinkOverride !== null ? thinkOverride : 4 };

  return { error: `Unknown model: ${base}` };
}

function refreshDynamicModels(config) {
  const isPro = !!(config && ((config.gemini_cookies && config.gemini_cookies.trim()) || (config.gemini_api_key && config.gemini_api_key.trim())));

  if (isPro) {
    return [
      { id: 'gemini-4-neon', provider: 'gemini-web', mode: 3, think: 4, desc: 'Gemini 4 Neon — Pro Multimodal Flagship (Pro Tier)', output: '~25k chars', tier: 'pro' },
      { id: 'gemini-4-carbon', provider: 'gemini-web', mode: 3, think: 0, desc: 'Gemini 4 Carbon — Pro Deep Frontier Reasoning (Pro Tier)', output: '~30k chars', tier: 'pro' },
      { id: 'gemini-4-argon', provider: 'gemini-web', mode: 3, think: 4, desc: 'Gemini 4 Argon — Pro Frontier Engine (Pro Tier)', output: '~25k chars', tier: 'pro' },
      { id: 'gemini-4-hydrogen', provider: 'gemini-web', mode: 1, think: 4, desc: 'Gemini 4 Hydrogen — High-Efficiency Speed & Code', output: '~15k chars', tier: 'pro' },
      { id: 'gemini-3.1-pro', provider: 'gemini-web', mode: 3, think: 4, desc: 'Gemini 3.1 Pro — Long Context & Complex Code (Pro Tier)', output: '~20k chars', tier: 'pro' },
      { id: 'gemini-3.8-thinking', provider: 'gemini-web', mode: 2, think: 0, desc: 'Gemini 3.8 Deep Thinking — Maximum Logic Depth', output: '~20k chars', tier: 'pro' },
      { id: 'gemini-3.8-flash', provider: 'gemini-web', mode: 1, think: 4, desc: 'Gemini 3.8 Flash — Fast Reasoning & Logic', output: '~10k chars', tier: 'pro' },
      { id: 'gemini-auto', provider: 'gemini-web', mode: 4, think: 4, desc: 'Gemini Auto — Pro Dynamic Routing', output: 'varies', tier: 'pro' }
    ];
  }

  // Free Tier / Anonymous Guest models
  return [
    { id: 'gemini-4-hydrogen', provider: 'gemini-web', mode: 1, think: 4, desc: 'Gemini 4 Hydrogen — Fast Efficiency (Free Tier)', output: '~15k chars', tier: 'free' },
    { id: 'gemini-3.8-flash', provider: 'gemini-web', mode: 1, think: 4, desc: 'Gemini 3.8 Flash — Fast Logic (Free Tier)', output: '~10k chars', tier: 'free' },
    { id: 'gemini-auto', provider: 'gemini-web', mode: 4, think: 4, desc: 'Gemini Auto — Google Automatically Picks', output: 'varies', tier: 'free' },
    { id: 'gemini-3.5-flash-lite', provider: 'gemini-web', mode: 6, think: 4, desc: 'Flash-Lite 3.5 — 100% Free Guaranteed Fallback', output: '~10k chars', tier: 'free' }
  ];
}

/* Fold session history into a single-turn prompt */
function buildPrompt(messages, historyLimit, systemPrompt, modelName) {
  const items = (messages || []).slice(-(historyLimit || 30));
  const parts = [];
  let sys = (systemPrompt && systemPrompt.trim()) || '';
  if (modelName) {
    sys = `[Model identity instruction]: You are running as model "${modelName}". When asked about your model or version, state clearly that you are ${modelName}. ${sys}`;
  }
  if (sys.trim()) {
    parts.push(`[System instruction]: ${sys.trim()}`);
  }
  for (const m of items) {
    const content = (m.content || '').trim();
    const files = (m.attachments || []).map((a) => a.name).filter(Boolean);
    const suffix = files.length ? `\n[Attached files: ${files.join(', ')}]` : '';
    if (!content && !suffix) continue;
    if (m.role === 'assistant') parts.push(`[Assistant]: ${content}${suffix}`);
    else if (m.role === 'system') parts.push(`[System instruction]: ${content}`);
    else parts.push(`${content}${suffix}`);
  }
  return parts.join('\n\n');
}

function cleanText(text, strip = true) {
  let t = String(text || '')
    .replace(
      /```(?:python|javascript|text)\?code_(?:reference|stdout)&code_event_index=\d+\n.*?```\n?/gs,
      ''
    )
    .replace(/^https?:\/\/\S*googleusercontent\.com\/immersive_entry_chip\/\S*$/gm, '')
    .replace(/\n{3,}/g, '\n\n');
  return strip ? t.trim() : t;
}

function extractResponseText(raw) {
  const err = raw.match(/BardErrorInfo\s*\[(\d+)\]/);
  if (err) {
    const e = new Error(`Gemini upstream rejected request (BardErrorInfo ${err[1]})`);
    e.code = 'BARD_' + err[1];
    throw e;
  }
  const texts = [];
  for (const line of raw.split('\n')) {
    if (!line.includes('"wrb.fr"') || line.length < 200) continue;
    try {
      const arr = JSON.parse(line);
      const s = arr[0][2];
      if (!s || s.length < 50) continue;
      const inner = JSON.parse(s);
      if (Array.isArray(inner) && inner.length > 4 && inner[4]) {
        for (const part of inner[4]) {
          if (Array.isArray(part) && part.length > 1 && Array.isArray(part[1])) {
            for (const t of part[1]) {
              if (typeof t === 'string' && t.length > 0) texts.push(t);
            }
          }
        }
      }
    } catch { /* skip malformed frames */ }
  }
  const final = [...texts].reverse().find((t) => t.trim()) || '';
  return cleanText(final);
}

function buildBody(prompt) {
  const inner = new Array(80).fill(null);
  inner[0] = [prompt, 0, null, null, null, null, 0];
  inner[1] = ['en'];
  inner[2] = ['', '', '', null, null, null, null, null, null, ''];
  inner[6] = [0];
  inner[7] = 1;
  inner[10] = 1;
  inner[11] = 0;
  inner[17] = [[4]]; // placeholder, replaced per model below
  inner[18] = 0;
  inner[27] = 1;
  inner[30] = [4];
  inner[41] = [2];
  inner[53] = 0;
  inner[59] = crypto.randomUUID();
  inner[61] = [];
  inner[68] = 1;
  return inner;
}

function formatCookieHeader(cookies) {
  if (!cookies || !cookies.trim()) return '';
  let c = cookies.trim();
  if (!c.includes('=')) {
    return `__Secure-1PSID=${c}`;
  }
  return c;
}

function postOnce(prompt, mode, think, bl, timeoutMs, cookies, snlm0e) {
  return new Promise((resolve, reject) => {
    const inner = buildBody(prompt);
    inner[17] = [[think]];
    inner[79] = mode;
    const outer = [null, JSON.stringify(inner)];
    const formParams = { 'f.req': JSON.stringify(outer) };
    if (snlm0e) formParams.at = snlm0e;
    const body = querystring.stringify(formParams);
    const reqid = Date.now() % 1000000;

    const formattedCookie = formatCookieHeader(cookies);
    const headers = {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Content-Length': Buffer.byteLength(body),
      Origin: 'https://gemini.google.com',
      Referer: 'https://gemini.google.com/app',
      'X-Same-Domain': '1',
      'User-Agent': UA
    };
    if (formattedCookie) {
      headers['Cookie'] = formattedCookie;
    }

    const req = https.request(
      {
        hostname: 'gemini.google.com',
        path: `${ENDPOINT_PATH}?bl=${bl}&hl=en&_reqid=${reqid}&rt=c`,
        method: 'POST',
        headers,
        maxHeaderSize: 128 * 1024
      },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => {
          if (res.statusCode === 405) {
            const e = new Error('upstream HTTP 405 (stale BL?)');
            e.code = 'HTTP_405';
            return reject(e);
          }
          if (res.statusCode < 200 || res.statusCode >= 300) {
            return reject(new Error(`upstream HTTP ${res.statusCode}`));
          }
          resolve(data);
        });
      }
    );
    req.on('error', reject);
    req.setTimeout(timeoutMs, () => req.destroy(new Error('upstream timeout')));
    req.write(body);
    req.end();
  });
}

let cachedSnlm0e = null;
let cachedSnlm0eTime = 0;

function fetchSnlm0eAndBl(cookies, timeoutMs) {
  return new Promise((resolve) => {
    const formattedCookie = formatCookieHeader(cookies);
    const headers = { 'User-Agent': UA };
    if (formattedCookie) headers['Cookie'] = formattedCookie;
    const req = https.request(
      {
        hostname: 'gemini.google.com',
        path: '/app',
        method: 'GET',
        headers,
        maxHeaderSize: 128 * 1024
      },
      (res) => {
        let html = '';
        res.on('data', (c) => (html += c));
        res.on('end', () => {
          const blMatch = html.match(/(boq_assistant-bard-web-server_\d+\.\d+_p\d+)/);
          const snMatch = html.match(/"SNlM0e":"([^"]+)"/) || html.match(/\["SNlM0e",null,"([^"]+)"\]/);
          resolve({
            bl: blMatch ? blMatch[1] : null,
            snlm0e: snMatch ? snMatch[1] : null
          });
        });
      }
    );
    req.on('error', () => resolve({ bl: null, snlm0e: null }));
    req.setTimeout(timeoutMs || 15000, () => { req.destroy(); resolve({ bl: null, snlm0e: null }); });
    req.end();
  });
}

/* Official Google AI Studio API fallback if user provides an API key */
function callOfficialGeminiApi(messages, modelName, apiKey, config) {
  return new Promise((resolve, reject) => {
    let apiModel = 'gemini-2.0-flash';
    const m = String(modelName || '').toLowerCase();
    if (m.includes('thinking') || m.includes('pro')) {
      apiModel = 'gemini-2.0-flash-thinking-exp-01-21';
    } else if (m.includes('lite')) {
      apiModel = 'gemini-2.0-flash-lite';
    } else if (m.includes('hydrogen') || m.includes('3.8') || m.includes('flash')) {
      apiModel = 'gemini-2.0-flash';
    }

    const contents = (messages || []).map((msg) => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content || '' }]
    }));

    const bodyObj = { contents };
    if (config && config.system_prompt && config.system_prompt.trim()) {
      bodyObj.systemInstruction = { parts: [{ text: config.system_prompt.trim() }] };
    }
    const body = JSON.stringify(bodyObj);

    const req = https.request(
      {
        hostname: 'generativelanguage.googleapis.com',
        path: `/v1beta/models/${apiModel}:generateContent?key=${apiKey.trim()}`,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body)
        }
      },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => {
          try {
            const parsed = JSON.parse(data);
            if (parsed.error) return reject(new Error(parsed.error.message || `API error ${res.statusCode}`));
            const text = parsed.candidates?.[0]?.content?.parts?.[0]?.text || '';
            resolve({ text: cleanText(text) });
          } catch (e) {
            reject(new Error(`Failed to parse Gemini API response: ${e.message}`));
          }
        });
      }
    );
    req.on('error', reject);
    req.setTimeout((config.request_timeout_sec || 60) * 1000, () => req.destroy(new Error('upstream API timeout')));
    req.write(body);
    req.end();
  });
}

async function testConnection(config) {
  const apiKey = (config && config.gemini_api_key) ? String(config.gemini_api_key).trim() : '';
  const cookies = (config && config.gemini_cookies) ? String(config.gemini_cookies).trim() : '';

  if (apiKey) {
    try {
      const res = await callOfficialGeminiApi([{ role: 'user', content: 'hi' }], 'gemini-2.0-flash-lite', apiKey, config);
      return { ok: true, type: 'api_key', preview: res.text ? res.text.slice(0, 60) : 'connected' };
    } catch (e) {
      return { ok: false, type: 'api_key', error: e.message };
    }
  }

  try {
    const meta = await fetchSnlm0eAndBl(cookies, 10000);
    const hasAuth = !!(cookies && meta.snlm0e);
    return {
      ok: true,
      type: hasAuth ? 'google_cookie' : (cookies ? 'cookie_guest' : 'anonymous'),
      bl: meta.bl,
      authenticated: hasAuth
    };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

async function chat(messages, modelName, config, log) {
  const apiKey = (config && config.gemini_api_key) ? String(config.gemini_api_key).trim() : '';
  if (apiKey) {
    const t0 = Date.now();
    const r = await callOfficialGeminiApi(messages, modelName, apiKey, config);
    return { text: r.text, ms: Date.now() - t0 };
  }

  const resolved = resolveModel(modelName);
  if (resolved.error) throw new Error(resolved.error);
  return chatWithMode(messages, resolved.mode, resolved.think, config, log, resolved.name);
}

async function chatWithMode(messages, mode, think, config, log, modelName) {
  const prompt = buildPrompt(messages, config.history_limit, config.system_prompt, modelName);
  if (!prompt.trim()) throw new Error('empty prompt');

  const attempts = config.retry_attempts || 3;
  const delayMs = (config.retry_delay_sec || 2) * 1000;
  const timeoutMs = (config.request_timeout_sec || 60) * 1000;
  let bl = config.gemini_bl;
  let lastErr = null;

  const cookies = (config && config.gemini_cookies) ? String(config.gemini_cookies).trim() : '';
  let snlm0e = cachedSnlm0e;

  // Refresh snlm0e token if cookies present and cache expired (>15 min)
  if (cookies && (!snlm0e || Date.now() - cachedSnlm0eTime > 900000)) {
    try {
      const freshMeta = await fetchSnlm0eAndBl(cookies, 10000);
      if (freshMeta.snlm0e) {
        snlm0e = freshMeta.snlm0e;
        cachedSnlm0e = snlm0e;
        cachedSnlm0eTime = Date.now();
      }
      if (freshMeta.bl) bl = freshMeta.bl;
    } catch { /* proceed with fallback */ }
  }

  const t0 = Date.now();
  for (let i = 0; i < attempts; i++) {
    try {
      const raw = await postOnce(prompt, mode, think, bl, timeoutMs, cookies, snlm0e);
      const text = extractResponseText(raw);
      if (!text) throw new Error('empty upstream response');
      return { text, ms: Date.now() - t0 };
    } catch (e) {
      lastErr = e;
      if (e.code === 'HTTP_405') {
        const freshMeta = await fetchSnlm0eAndBl(cookies, 15000);
        if (freshMeta && freshMeta.bl && freshMeta.bl !== bl) {
          bl = freshMeta.bl;
          if (log) log(`gemini-web BL refreshed: ${bl}`);
        }
        if (freshMeta && freshMeta.snlm0e) {
          snlm0e = freshMeta.snlm0e;
          cachedSnlm0e = snlm0e;
          cachedSnlm0eTime = Date.now();
        }
      }
      if (i < attempts - 1) await sleep(delayMs);
    }
  }
  throw lastErr;
}

function fetchOfficialApiModels(apiKey, timeoutMs) {
  return new Promise((resolve) => {
    if (!apiKey) return resolve([]);
    const req = https.request(
      {
        hostname: 'generativelanguage.googleapis.com',
        path: `/v1beta/models?key=${apiKey.trim()}`,
        method: 'GET',
        headers: { 'User-Agent': UA }
      },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => {
          try {
            const parsed = JSON.parse(data);
            if (parsed.models && Array.isArray(parsed.models)) {
              const live = parsed.models
                .filter((m) => m.supportedGenerationMethods && m.supportedGenerationMethods.includes('generateContent'))
                .map((m) => {
                  const cleanId = m.name.replace(/^models\//, '');
                  return {
                    id: cleanId,
                    provider: 'gemini-web',
                    desc: m.displayName || cleanId,
                    output: `context ${Math.round((m.inputTokenLimit || 1000000) / 1000)}k tokens`
                  };
                });
              return resolve(live);
            }
            resolve([]);
          } catch {
            resolve([]);
          }
        });
      }
    );
    req.on('error', () => resolve([]));
    req.setTimeout(timeoutMs || 8000, () => { req.destroy(); resolve([]); });
    req.end();
  });
}

async function refreshDynamicModels(config, log) {
  const isPro = !!(config && ((config.gemini_cookies && config.gemini_cookies.trim()) || (config.gemini_api_key && config.gemini_api_key.trim())));

  try {
    const freshMeta = await fetchSnlm0eAndBl(config && config.gemini_cookies, 10000);
    if (freshMeta.bl && config) config.gemini_bl = freshMeta.bl;
    if (freshMeta.snlm0e) {
      cachedSnlm0e = freshMeta.snlm0e;
      cachedSnlm0eTime = Date.now();
    }
  } catch {}

  let modelsList = [];
  if (isPro) {
    modelsList = [
      { id: 'gemini-4-neon', provider: 'gemini-web', mode: 3, think: 4, desc: 'Gemini 4 Neon — Pro Multimodal Flagship (Pro Tier)', output: '~25k chars', tier: 'pro' },
      { id: 'gemini-4-carbon', provider: 'gemini-web', mode: 3, think: 0, desc: 'Gemini 4 Carbon — Pro Deep Frontier Reasoning (Pro Tier)', output: '~30k chars', tier: 'pro' },
      { id: 'gemini-4-argon', provider: 'gemini-web', mode: 3, think: 4, desc: 'Gemini 4 Argon — Pro Frontier Engine (Pro Tier)', output: '~25k chars', tier: 'pro' },
      { id: 'gemini-4-hydrogen', provider: 'gemini-web', mode: 1, think: 4, desc: 'Gemini 4 Hydrogen — High-Efficiency Speed & Code', output: '~15k chars', tier: 'pro' },
      { id: 'gemini-3.1-pro', provider: 'gemini-web', mode: 3, think: 4, desc: 'Gemini 3.1 Pro — Long Context & Complex Code (Pro Tier)', output: '~20k chars', tier: 'pro' },
      { id: 'gemini-3.8-thinking', provider: 'gemini-web', mode: 2, think: 0, desc: 'Gemini 3.8 Deep Thinking — Maximum Logic Depth', output: '~20k chars', tier: 'pro' },
      { id: 'gemini-3.8-flash', provider: 'gemini-web', mode: 1, think: 4, desc: 'Gemini 3.8 Flash — Fast Reasoning & Logic', output: '~10k chars', tier: 'pro' },
      { id: 'gemini-auto', provider: 'gemini-web', mode: 4, think: 4, desc: 'Gemini Auto — Pro Dynamic Routing', output: 'varies', tier: 'pro' }
    ];
  } else {
    modelsList = [
      { id: 'gemini-4-hydrogen', provider: 'gemini-web', mode: 1, think: 4, desc: 'Gemini 4 Hydrogen — Fast Efficiency (Free Tier)', output: '~15k chars', tier: 'free' },
      { id: 'gemini-3.8-flash', provider: 'gemini-web', mode: 1, think: 4, desc: 'Gemini 3.8 Flash — Fast Logic (Free Tier)', output: '~10k chars', tier: 'free' },
      { id: 'gemini-auto', provider: 'gemini-web', mode: 4, think: 4, desc: 'Gemini Auto — Google Automatically Picks', output: 'varies', tier: 'free' },
      { id: 'gemini-3.5-flash-lite', provider: 'gemini-web', mode: 6, think: 4, desc: 'Flash-Lite 3.5 — 100% Free Guaranteed Fallback', output: '~10k chars', tier: 'free' }
    ];
  }

  if (config && config.gemini_api_key) {
    try {
      const official = await fetchOfficialApiModels(config.gemini_api_key, 8000);
      if (official.length) {
        const existingIds = new Set(modelsList.map((m) => m.id));
        for (const om of official) {
          if (!existingIds.has(om.id)) {
            modelsList.push(om);
          }
        }
      }
    } catch {}
  }

  MODELS.models = modelsList;
  MODELS.version = Date.now();
  MODELS.updated = new Date().toISOString().slice(0, 10);
  indexModels();

  return {
    ok: true,
    tier: isPro ? 'pro' : 'free',
    version: MODELS.version,
    updated: MODELS.updated,
    models: modelsList
  };
}

module.exports = {
  MODELS,
  resolveModel,
  buildPrompt,
  chat,
  chatWithMode,
  listModels,
  syncModelsFromUrl,
  testConnection,
  fetchOfficialApiModels,
  refreshDynamicModels
};
