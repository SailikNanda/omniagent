const $ = (s) => document.querySelector(s);

const els = {
  sidebar: $('#sidebar'),
  sessionList: $('#sessionList'),
  searchInput: $('#searchInput'),
  searchResults: $('#searchResults'),
  listLabel: $('#listLabel'),
  messages: $('#messages'),
  chat: $('#chat'),
  welcome: $('#welcome'),
  input: $('#input'),
  composer: $('#composer'),
  sendBtn: $('#sendBtn'),
  fileInput: $('#fileInput'),
  attachPreview: $('#attachPreview'),
  newChatBtn: $('#newChatBtn'),
  clearBtn: $('#clearBtn'),
  exportBtn: $('#exportBtn'),
  themeBtn: $('#themeBtn'),
  deleteAllBtn: $('#deleteAllBtn'),
  sessionTitle: $('#sessionTitle'),
  modelSelect: $('#modelSelect'),
  refreshModelsBtn: $('#refreshModelsBtn'),
  settingsBtn: $('#settingsBtn'),
  settingsBackdrop: $('#settingsBackdrop'),
  settingsClose: $('#settingsClose'),
  geminiStatus: $('#geminiStatus'),
  geminiMsg: $('#geminiMsg'),
  geminiPsidInput: $('#geminiPsidInput'),
  geminiPsidtsInput: $('#geminiPsidtsInput'),
  geminiCookieSave: $('#geminiCookieSave'),
  geminiKeyInput: $('#geminiKeyInput'),
  geminiKeySave: $('#geminiKeySave'),
  geminiTest: $('#geminiTest'),
  geminiRemove: $('#geminiRemove'),
  dsStatus: $('#dsStatus'),
  dsMsg: $('#dsMsg'),
  dsTokenInput: $('#dsTokenInput'),
  dsSave: $('#dsSave'),
  dsTest: $('#dsTest'),
  dsRemove: $('#dsRemove'),
  aboutLine: $('#aboutLine'),
  openSidebar: $('#openSidebar'),
  closeSidebar: $('#closeSidebar'),
  backdrop: $('#backdrop'),
  stats: $('#stats'),
  scrollBottomBtn: $('#scrollBottomBtn'),
  counter: $('#counter'),
  toasts: $('#toasts'),
  modalBackdrop: $('#modalBackdrop'),
  modalTitle: $('#modalTitle'),
  modalBody: $('#modalBody'),
  modalInput: $('#modalInput'),
  modalOk: $('#modalOk'),
  modalCancel: $('#modalCancel'),

  // Coding Studio additions
  tabChatsBtn: $('#tabChatsBtn'),
  tabExplorerBtn: $('#tabExplorerBtn'),
  tabGitBtn: $('#tabGitBtn'),
  chatsView: $('#chatsView'),
  explorerView: $('#explorerView'),
  gitView: $('#gitView'),
  refreshTreeBtn: $('#refreshTreeBtn'),
  fileTree: $('#fileTree'),
  gitBranchName: $('#gitBranchName'),
  gitFileList: $('#gitFileList'),
  gitCommitInput: $('#gitCommitInput'),
  gitCommitBtn: $('#gitCommitBtn'),
  refreshGitBtn: $('#refreshGitBtn'),
  agentModeToggle: $('#agentModeToggle'),
  toggleWorkspaceBtn: $('#toggleWorkspaceBtn'),
  closeWorkspaceBtn: $('#closeWorkspaceBtn'),
  workspacePane: $('#workspacePane'),
  wsTabEditor: $('#wsTabEditor'),
  wsTabPreview: $('#wsTabPreview'),
  wsTabTerminal: $('#wsTabTerminal'),
  wsEditorView: $('#wsEditorView'),
  wsPreviewView: $('#wsPreviewView'),
  wsTerminalView: $('#wsTerminalView'),
  editorFilePath: $('#editorFilePath'),
  editorTextarea: $('#editorTextarea'),
  editorSaveBtn: $('#editorSaveBtn'),
  previewUrlInput: $('#previewUrlInput'),
  previewReloadBtn: $('#previewReloadBtn'),
  previewExternalBtn: $('#previewExternalBtn'),
  previewFrame: $('#previewFrame'),
  clearTerminalBtn: $('#clearTerminalBtn'),
  terminalOutput: $('#terminalOutput'),
  terminalForm: $('#terminalForm'),
  terminalInput: $('#terminalInput'),

  // External project switcher & upgraded terminal additions
  workspaceActiveName: $('#workspaceActiveName'),
  openProjectModalBtn: $('#openProjectModalBtn'),
  projectModalBackdrop: $('#projectModalBackdrop'),
  projectModalClose: $('#projectModalClose'),
  modalTabLocal: $('#modalTabLocal'),
  modalTabGit: $('#modalTabGit'),
  paneLocalFolder: $('#paneLocalFolder'),
  paneGitClone: $('#paneGitClone'),
  projectPathInput: $('#projectPathInput'),
  openProjectConfirmBtn: $('#openProjectConfirmBtn'),
  recentWorkspacesList: $('#recentWorkspacesList'),
  gitCloneUrlInput: $('#gitCloneUrlInput'),
  cloneProjectConfirmBtn: $('#cloneProjectConfirmBtn'),
  cloneProgressBox: $('#cloneProgressBox'),
  cloneProgressMsg: $('#cloneProgressMsg'),
  terminalCwdBadge: $('#terminalCwdBadge'),
  terminalStatusPill: $('#terminalStatusPill'),
  terminalRunBtn: $('#terminalRunBtn'),
  newFileBtn: $('#newFileBtn')
};

const state = {
  sessions: [],
  currentId: localStorage.getItem('currentSession') || null,
  messages: [],
  pending: [],
  sending: false,
  agentMode: localStorage.getItem('agentMode') !== 'false',
  currentOpenFile: null,
  activeWorkspaceTab: 'editor',
  activeSidebarView: 'chats',
  currentWorkspacePath: '',
  terminalHistory: [],
  terminalHistoryIdx: -1
};

/* ---------------- svg icons (no emoji) ---------------- */
const SVG_OPEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
const ICONS = {
  user: `${SVG_OPEN} width="17" height="17"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5"/></svg>`,
  bot: '<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><path d="M12 2l2.3 7.7L22 12l-7.7 2.3L12 22l-2.3-7.7L2 12l7.7-2.3z"/></svg>',
  copy: `${SVG_OPEN} width="14" height="14"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>`,
  regen: `${SVG_OPEN} width="14" height="14"><path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/></svg>`,
  cont: `${SVG_OPEN} width="14" height="14"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>`,
  pencil: `${SVG_OPEN} width="13" height="13"><path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z"/></svg>`,
  trash: `${SVG_OPEN} width="13" height="13"><path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>`,
  clip: `${SVG_OPEN} width="13" height="13"><path d="M21.44 11.05 12.25 20.24a5.5 5.5 0 0 1-7.78-7.78l9.19-9.19a3.67 3.67 0 0 1 5.19 5.19l-9.2 9.19a1.83 1.83 0 0 1-2.59-2.59l8.49-8.48"/></svg>`,
  x: `${SVG_OPEN} width="12" height="12" stroke-width="2.4"><path d="M6 6l12 12M18 6 6 18"/></svg>`,
  sun: `${SVG_OPEN} width="16" height="16"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>`,
  moon: `${SVG_OPEN} width="16" height="16"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>`
};

/* ---------------- theme ---------------- */
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  els.themeBtn.innerHTML = theme === 'dark' ? ICONS.sun : ICONS.moon;
  els.themeBtn.title = theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
  localStorage.setItem('theme', theme);
}
applyTheme(localStorage.getItem('theme') || 'dark');
els.themeBtn.addEventListener('click', () => {
  applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
});

/* ---------------- toasts & modal ---------------- */
function toast(msg, type = 'ok') {
  const el = document.createElement('div');
  el.className = 'toast' + (type === 'error' ? ' error' : '');
  el.textContent = msg;
  els.toasts.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity .25s';
    setTimeout(() => el.remove(), 260);
  }, 2600);
}

function modal({ title, body, input, placeholder, okText = 'OK', danger = false }) {
  return new Promise((resolve) => {
    els.modalTitle.textContent = title;
    els.modalBody.textContent = body || '';
    els.modalBody.hidden = !body;
    els.modalInput.hidden = !input;
    els.modalInput.value = input || '';
    els.modalInput.placeholder = placeholder || '';
    els.modalOk.textContent = okText;
    els.modalOk.className = 'btn ' + (danger ? 'danger' : 'primary');
    els.modalBackdrop.hidden = false;
    if (input) setTimeout(() => els.modalInput.focus(), 30);

    const done = (val) => {
      els.modalBackdrop.hidden = true;
      els.modalOk.onclick = null;
      els.modalCancel.onclick = null;
      els.modalBackdrop.onclick = null;
      document.removeEventListener('keydown', onKey, true);
      resolve(val);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') done(null);
      else if (e.key === 'Enter') done(input ? els.modalInput.value : true);
    };
    els.modalOk.onclick = () => done(input ? els.modalInput.value : true);
    els.modalCancel.onclick = () => done(null);
    els.modalBackdrop.onclick = (e) => { if (e.target === els.modalBackdrop) done(null); };
    document.addEventListener('keydown', onKey, true);
    setTimeout(() => els.modalOk.focus(), 30);
  });
}

/* ---------------- api ---------------- */
async function api(path, opts = {}) {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...opts });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed (' + res.status + ')');
  return data;
}

/* ---------------- helpers ---------------- */
function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function renderMarkdown(src) {
  let t = esc(src || '');
  const blocks = [];
  t = t.replace(/```([\s\S]*?)```/g, (_, code) => {
    blocks.push('<pre><code>' + code.replace(/^\n/, '') + '</code></pre>');
    return '\u0000' + (blocks.length - 1) + '\u0000';
  });
  t = t.replace(/`([^`\n]+)`/g, '<code>$1</code>');
  t = t.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
  t = t.replace(/(^|[\s(])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  const lines = t.split('\n');
  let html = '';
  let inUl = false;
  let inOl = false;
  const closeLists = () => {
    if (inUl) { html += '</ul>'; inUl = false; }
    if (inOl) { html += '</ol>'; inOl = false; }
  };
  for (const line of lines) {
    const heading = line.match(/^(#{1,3})\s+(.*)$/);
    const bullet = line.match(/^\s*[-•*]\s+(.*)$/);
    const ordered = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (heading) {
      closeLists();
      const level = heading[1].length;
      html += `<h${level}>${heading[2]}</h${level}>`;
    } else if (bullet) {
      if (inOl) { html += '</ol>'; inOl = false; }
      if (!inUl) { html += '<ul>'; inUl = true; }
      html += '<li>' + bullet[1] + '</li>';
    } else if (ordered) {
      if (inUl) { html += '</ul>'; inUl = false; }
      if (!inOl) { html += '<ol>'; inOl = true; }
      html += '<li>' + ordered[1] + '</li>';
    } else {
      closeLists();
      if (line.trim()) html += '<p>' + line + '</p>';
    }
  }
  closeLists();
  return html.replace(/\u0000(\d+)\u0000/g, (_, i) => blocks[+i]);
}

function timeLabel(ts) {
  const d = new Date(ts);
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  if (sameDay) return time;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ', ' + time;
}

function fileSize(n) {
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
  return (n / 1024 / 1024).toFixed(1) + ' MB';
}

function scrollBottom() {
  requestAnimationFrame(() => { els.chat.scrollTop = els.chat.scrollHeight; });
}

function closeSidebarMobile() {
  els.sidebar.classList.remove('open');
  els.backdrop.classList.remove('show');
}

/* ---------------- model providers (dynamic) ---------------- */
async function loadProviders() {
  try {
    const info = await api('/api/providers');
    const watch = info.watch || {};
    const hint = (id, base) => {
      const w = watch[id];
      let t = base;
      if (w && w.count > 0) t += ` · ~${(w.avgMs / 1000).toFixed(1)}s avg (${w.count} runs)`;
      if (w && w.flag) t += ` · ${w.flag}`;
      return t;
    };

    const allModels = (info.models || []).filter((m) => m.enabled !== false);
    const geminiModels = allModels.filter((m) => m.provider === 'gemini-web');
    const deepseekModels = allModels.filter((m) => m.provider === 'deepseek-web');
    const localModels = allModels.filter((m) => m.provider !== 'gemini-web' && m.provider !== 'deepseek-web');

    let html = '';
    if (geminiModels.length) {
      html += `<optgroup label="── Google Gemini ──">`;
      html += geminiModels.map((o) => `<option value="${esc(o.id)}" title="${esc(hint(o.id, o.output || o.desc))}">${esc(o.id)} (${esc(o.desc)})</option>`).join('');
      html += `</optgroup>`;
    }
    if (deepseekModels.length) {
      html += `<optgroup label="── DeepSeek Engine ──">`;
      html += deepseekModels.map((o) => `<option value="${esc(o.id)}" title="${esc(hint(o.id, o.output || o.desc))}">${esc(o.id)} (${esc(o.desc)})</option>`).join('');
      html += `</optgroup>`;
    }
    if (localModels.length) {
      html += `<optgroup label="── Offline ──">`;
      html += localModels.map((o) => `<option value="${esc(o.id)}" title="${esc(hint(o.id, o.output || o.desc))}">${esc(o.id)} — ${esc(o.desc)}</option>`).join('');
      html += `</optgroup>`;
    }

    els.modelSelect.innerHTML = html;
    const saved = localStorage.getItem('model');
    els.modelSelect.value = allModels.some((o) => o.id === saved) ? saved : (info.defaultModel || allModels[0]?.id || 'local');
    if (!allModels.some((o) => o.id === els.modelSelect.value)) els.modelSelect.value = 'local';
  } catch {
    els.modelSelect.innerHTML = '<option value="">models unavailable — click refresh</option>';
    els.modelSelect.value = '';
  }
}

els.modelSelect.addEventListener('change', () => {
  localStorage.setItem('model', els.modelSelect.value);
  toast('Active model: ' + els.modelSelect.value);
});

els.refreshModelsBtn?.addEventListener('click', async () => {
  els.refreshModelsBtn.classList.add('spinning');
  try {
    const res = await api('/api/models/refresh', { method: 'POST' });
    await loadProviders();
    const count = (res.models && res.models.length) || 0;
    toast(`Models updated dynamically (${count} available)`, 'ok');
  } catch (e) {
    toast('Refresh failed: ' + e.message, 'error');
  } finally {
    setTimeout(() => els.refreshModelsBtn.classList.remove('spinning'), 600);
  }
});

/* ---------------- settings ---------------- */
async function refreshSettings() {
  try {
    const s = await api('/api/settings');
    els.dsStatus.className = 'status-dot ' + (s.deepseek_configured ? 'on' : 'off');
    els.dsMsg.textContent = s.deepseek_configured ? 'Token saved (' + s.deepseek_preview + ')' : 'No token saved';

    const hasGeminiAuth = s.gemini_cookies_configured || s.gemini_api_key_configured;
    els.geminiStatus.className = 'status-dot ' + (hasGeminiAuth ? 'on' : 'off');
    if (s.gemini_api_key_configured) {
      els.geminiMsg.textContent = 'API Key saved (' + s.gemini_api_key_preview + ')';
    } else if (s.gemini_cookies_configured) {
      els.geminiMsg.textContent = 'Cookies saved (' + s.gemini_cookies_preview + ')';
    } else {
      els.geminiMsg.textContent = 'Anonymous mode active (free fallback)';
    }

    els.aboutLine.textContent = `Model map v${s.mapVersion} · chats and files stay on this computer`;
  } catch {
    els.dsMsg.textContent = 'Could not load settings';
    if (els.geminiMsg) els.geminiMsg.textContent = 'Could not load settings';
  }
}

function openSettings() {
  els.settingsBackdrop.hidden = false;
  els.dsTokenInput.value = '';
  if (els.geminiPsidInput) els.geminiPsidInput.value = '';
  if (els.geminiPsidtsInput) els.geminiPsidtsInput.value = '';
  if (els.geminiKeyInput) els.geminiKeyInput.value = '';
  refreshSettings();
  setTimeout(() => els.dsTokenInput.focus(), 30);
}

function closeSettings() {
  els.settingsBackdrop.hidden = true;
}

els.settingsBtn.addEventListener('click', openSettings);
els.settingsClose.addEventListener('click', closeSettings);
els.settingsBackdrop.addEventListener('click', (e) => {
  if (e.target === els.settingsBackdrop) closeSettings();
});

els.geminiCookieSave.addEventListener('click', async () => {
  let psid = (els.geminiPsidInput ? els.geminiPsidInput.value : '').trim();
  let psidts = (els.geminiPsidtsInput ? els.geminiPsidtsInput.value : '').trim();

  // Strip keys if user pasted full key=value by habit
  if (psid.startsWith('__Secure-1PSID=')) psid = psid.slice('__Secure-1PSID='.length).trim();
  if (psidts.startsWith('__Secure-1PSIDTS=')) psidts = psidts.slice('__Secure-1PSIDTS='.length).trim();

  if (!psid && !psidts) return toast('Paste at least __Secure-1PSID value first', 'error');

  const parts = [];
  if (psid) parts.push(`__Secure-1PSID=${psid}`);
  if (psidts) parts.push(`__Secure-1PSIDTS=${psidts}`);
  const combined = parts.join('; ');

  try {
    await api('/api/settings', { method: 'POST', body: JSON.stringify({ gemini_cookies: combined }) });
    if (els.geminiPsidInput) els.geminiPsidInput.value = '';
    if (els.geminiPsidtsInput) els.geminiPsidtsInput.value = '';
    toast('Google cookies saved — Pro models unlocked!', 'ok');
    await refreshSettings();
    await loadProviders();
    if (els.modelSelect.querySelector('option[value="gemini-4-neon"]')) {
      els.modelSelect.value = 'gemini-4-neon';
      localStorage.setItem('model', 'gemini-4-neon');
    }
  } catch (e) {
    toast('Save failed: ' + e.message, 'error');
  }
});

[els.geminiPsidInput, els.geminiPsidtsInput].forEach((input) => {
  if (input) {
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        els.geminiCookieSave.click();
      }
    });
  }
});

els.geminiKeySave.addEventListener('click', async () => {
  const v = els.geminiKeyInput.value.trim();
  if (!v) return toast('Paste your Google AI Studio key first', 'error');
  try {
    await api('/api/settings', { method: 'POST', body: JSON.stringify({ gemini_api_key: v }) });
    els.geminiKeyInput.value = '';
    toast('Google AI Studio API key saved');
    await refreshSettings();
    await loadProviders();
  } catch (e) {
    toast('Save failed: ' + e.message, 'error');
  }
});

els.geminiRemove.addEventListener('click', async () => {
  const ok = await modal({ title: 'Remove Google credentials?', body: 'Saved Google cookies and API key will be deleted from this computer. App will revert to anonymous mode.', okText: 'Remove', danger: true });
  if (!ok) return;
  try {
    await api('/api/settings/gemini', { method: 'DELETE' });
    toast('Google credentials removed');
    await refreshSettings();
    await loadProviders();
  } catch (e) {
    toast('Remove failed: ' + e.message, 'error');
  }
});

els.geminiTest.addEventListener('click', async () => {
  els.geminiMsg.textContent = 'Testing connection…';
  try {
    const r = await api('/api/settings/gemini/test', { method: 'POST', body: JSON.stringify({}) });
    if (r.ok) {
      els.geminiMsg.textContent = `Connected (${r.type || 'active'})`;
      toast('Google connection successful', 'ok');
    } else {
      els.geminiMsg.textContent = 'Failed: ' + (r.error || 'unknown');
      toast('Google test failed: ' + (r.error || 'check console'), 'error');
    }
  } catch (e) {
    els.geminiMsg.textContent = 'Test failed: ' + e.message;
  }
});

els.dsSave.addEventListener('click', async () => {
  const v = els.dsTokenInput.value.trim();
  if (!v) return toast('Paste a token first', 'error');
  try {
    const r = await api('/api/settings', { method: 'POST', body: JSON.stringify({ deepseek_token: v }) });
    els.dsTokenInput.value = '';
    toast(r.deepseek_configured ? 'Token saved' : 'Saved, but token looks empty');
    await refreshSettings();
    await loadProviders();
  } catch (e) {
    toast('Save failed: ' + e.message, 'error');
  }
});

els.dsRemove.addEventListener('click', async () => {
  const ok = await modal({ title: 'Remove token?', body: 'The saved DeepSeek token will be deleted from this computer.', okText: 'Remove', danger: true });
  if (!ok) return;
  try {
    await api('/api/settings/deepseek', { method: 'DELETE' });
    toast('Token removed');
    await refreshSettings();
    await loadProviders();
  } catch (e) {
    toast('Remove failed: ' + e.message, 'error');
  }
});

els.dsTest.addEventListener('click', async () => {
  els.dsMsg.textContent = 'Testing…';
  try {
    const r = await api('/api/settings/deepseek/test', { method: 'POST', body: JSON.stringify({}) });
    els.dsMsg.textContent = r.ok ? 'Connection works' : `Failed (http ${r.status || '?'}) — token may be expired`;
    toast(r.ok ? 'DeepSeek connection works' : 'DeepSeek test failed', r.ok ? 'ok' : 'error');
  } catch (e) {
    els.dsMsg.textContent = 'Test failed: ' + e.message;
  }
});

/* ---------------- sessions ---------------- */
async function loadSessions() {
  try {
    const { sessions } = await api('/api/sessions');
    state.sessions = sessions;
    renderSessions();
    const { sessions: sc, messages: mc } = await api('/api/stats');
    els.stats.textContent = `${sc} chats • ${mc} messages`;
  } catch (e) {
    toast('Could not load chats: ' + e.message, 'error');
  }
}

function renderSessions() {
  const q = els.searchInput.value.trim().toLowerCase();
  const list = state.sessions.filter((s) => !q || s.title.toLowerCase().includes(q));
  els.listLabel.textContent = q ? 'Results' : 'Recent';
  els.sessionList.innerHTML = '';
  els.sessionList.hidden = !!q && !els.searchResults.hidden;

  if (!list.length) {
    els.sessionList.innerHTML = `<div class="empty-history">${q ? 'No chats match your search.' : 'No chats yet.<br>Start a new one!'}</div>`;
    return;
  }

  for (const s of list) {
    const li = document.createElement('li');
    li.className = 'session-item' + (s.id === state.currentId ? ' active' : '');
    li.innerHTML = `
      <span class="title">${esc(s.title)}</span>
      <span class="meta">${timeLabel(s.updatedAt)}</span>
      <span class="actions">
        <button class="act-rename" title="Rename">${ICONS.pencil}</button>
        <button class="act-delete" title="Delete">${ICONS.trash}</button>
      </span>`;
    li.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (btn) {
        e.stopPropagation();
        if (btn.classList.contains('act-delete')) return deleteSession(s.id, s.title);
        if (btn.classList.contains('act-rename')) return renameSession(s.id, s.title);
        return;
      }
      openSession(s.id);
    });
    els.sessionList.appendChild(li);
  }
}

async function renameSession(id, current) {
  const title = await modal({ title: 'Rename chat', body: 'Give this chat a new name.', input: current, placeholder: 'Chat name', okText: 'Rename' });
  if (title === null || !title.trim()) return;
  try {
    await api('/api/sessions/' + id, { method: 'PATCH', body: JSON.stringify({ title: title.trim() }) });
    await loadSessions();
    if (id === state.currentId) els.sessionTitle.textContent = title.trim();
    toast('Chat renamed');
  } catch (e) {
    toast('Rename failed: ' + e.message, 'error');
  }
}

async function deleteSession(id, title, opts = {}) {
  if (!opts.silent) {
    const ok = await modal({
      title: 'Delete chat?',
      body: `“${title || 'This chat'}” and all of its messages will be permanently deleted.`,
      okText: 'Delete',
      danger: true
    });
    if (!ok) return false;
  }
  try {
    await api('/api/sessions/' + id, { method: 'DELETE' });
  } catch (e) {
    if (!/not found|404/i.test(e.message)) {
      toast('Delete failed: ' + e.message, 'error');
      return false;
    }
    // already gone on the server — still refresh UI below
  }
  if (state.currentId === id) {
    state.currentId = null;
    state.messages = [];
    localStorage.removeItem('currentSession');
    renderMessages();
    els.sessionTitle.textContent = 'New chat';
  }
  await loadSessions();
  toast('Chat deleted');
  return true;
}

async function deleteAllChats() {
  if (!state.sessions.length) return toast('No chats to delete');
  const ok = await modal({
    title: 'Delete all chats?',
    body: `This will permanently delete all ${state.sessions.length} chats and every message inside them.`,
    okText: 'Delete all',
    danger: true
  });
  if (!ok) return;
  let failed = 0;
  for (const s of state.sessions) {
    try {
      await api('/api/sessions/' + s.id, { method: 'DELETE' });
    } catch (e) {
      if (!/not found|404/i.test(e.message)) failed++;
    }
  }
  state.currentId = null;
  state.messages = [];
  localStorage.removeItem('currentSession');
  els.sessionTitle.textContent = 'New chat';
  renderMessages();
  await loadSessions();
  toast(failed ? `Deleted, but ${failed} failed` : 'All chats deleted', failed ? 'error' : 'ok');
}

async function openSession(id) {
  try {
    const { session } = await api('/api/sessions/' + id);
    state.currentId = id;
    state.messages = session.messages;
    localStorage.setItem('currentSession', id);
    els.sessionTitle.textContent = session.title;
    renderSessions();
    renderMessages();
    closeSidebarMobile();
  } catch (e) {
    toast('Could not open chat: ' + e.message, 'error');
    state.currentId = null;
    localStorage.removeItem('currentSession');
    await loadSessions();
  }
}

function newChat() {
  state.currentId = null;
  state.messages = [];
  localStorage.removeItem('currentSession');
  els.sessionTitle.textContent = 'New chat';
  els.input.value = '';
  autoGrow();
  clearPending();
  renderMessages();
  renderSessions();
  els.input.focus();
  closeSidebarMobile();
}

/* ---------------- attachment rendering ---------------- */
function isImage(name) {
  return /\.(png|jpe?g|webp|gif|svg|bmp|ico)$/i.test(name || '');
}

function isAudio(name) {
  return /\.(mp3|wav|ogg|m4a|aac|flac|webm)$/i.test(name || '');
}

function getExtBadge(name) {
  const m = String(name || '').match(/\.([a-z0-9]+)$/i);
  return m ? m[1].toUpperCase() : 'DOC';
}

function renderAttachment(a) {
  const url = esc(a.url || '');
  const name = esc(a.name || 'file');
  const size = a.size ? fileSize(a.size) : '';

  if (isImage(a.name)) {
    return `
      <div class="attachment-image-card">
        <a href="${url}" target="_blank" rel="noopener" class="attachment-img-link" title="Click to view full image">
          <img src="${url}" alt="${name}" loading="lazy" class="attachment-img" />
        </a>
        <div class="attachment-img-meta">
          <span class="attachment-filename">${name}</span>
          ${size ? `<span class="attachment-filesize">${size}</span>` : ''}
        </div>
      </div>
    `;
  }

  if (isAudio(a.name)) {
    return `
      <div class="attachment-audio-card">
        <div class="audio-header">
          <span class="ext-badge audio-badge">AUDIO</span>
          <span class="attachment-filename">${name}</span>
          ${size ? `<span class="attachment-filesize">${size}</span>` : ''}
        </div>
        <audio controls src="${url}" preload="metadata" class="attachment-audio-player"></audio>
      </div>
    `;
  }

  const badge = getExtBadge(a.name);
  return `
    <a href="${url}" target="_blank" rel="noopener" class="attachment-doc-card" title="Open or download ${name}">
      <div class="doc-icon-wrap">
        <span class="ext-badge">${badge}</span>
      </div>
      <div class="doc-info">
        <span class="attachment-filename">${name}</span>
        ${size ? `<span class="attachment-filesize">${size}</span>` : ''}
      </div>
      <div class="doc-action">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
      </div>
    </a>
  `;
}

/* ---------------- messages ---------------- */
function messageNode(m, streaming) {
  const div = document.createElement('div');
  div.className = 'msg ' + m.role;
  const isUser = m.role === 'user';
  div.innerHTML = `
    <div class="avatar">${isUser ? ICONS.user : ICONS.bot}</div>
    <div class="body">
      ${!isUser && m.thought ? `
        <details class="thought-block">
          <summary class="thought-summary">
            <span class="thought-icon"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg></span>
            <span>Reasoning trace (${m.thought.length} chars)</span>
          </summary>
          <div class="thought-content">${esc(m.thought)}</div>
        </details>
      ` : ''}
      ${!isUser && m.agentTrace && m.agentTrace.length ? `
        <div class="tool-trace-container">
          ${m.agentTrace.map(step => {
            return (step.toolCalls || []).map((call, idx) => {
              const res = (step.toolResults || [])[idx];
              const resStr = typeof res === 'object' ? JSON.stringify(res, null, 2) : String(res);
              const argsStr = JSON.stringify(call.arguments || {}, null, 2);
              const isError = res && res.error;
              return `
                <details class="tool-call-card" open>
                  <summary class="tool-call-header">
                    <div class="tool-call-title">
                      <span class="tool-badge">⚡ ${esc(call.name)}</span>
                      <span>${esc(call.arguments?.command || call.arguments?.path || call.name)}</span>
                    </div>
                    <span class="tool-status-pill" style="${isError ? 'background:rgba(239,68,68,0.15);color:#ef4444' : ''}">
                      ${isError ? 'failed' : 'success'}
                    </span>
                  </summary>
                  <div class="tool-call-body">
                    <div style="margin-bottom:6px;color:var(--text-faint)">Args: ${esc(argsStr)}</div>
                    <div>Output:\n${esc(resStr)}</div>
                  </div>
                </details>
              `;
            }).join('');
          }).join('')}
        </div>
      ` : ''}
      <div class="text">${renderMarkdown(m.content)}${streaming ? '<span class="caret"></span>' : ''}</div>
      ${m.attachments && m.attachments.length ? `<div class="attached">${m.attachments.map(renderAttachment).join('')}</div>` : ''}
      ${!streaming ? `<div class="msg-tools">
        <button data-copy title="Copy message">${ICONS.copy}</button>
        ${!isUser ? `<button data-regen title="Regenerate">${ICONS.regen}</button><button data-continue title="Continue">${ICONS.cont}</button>` : ''}
        <span class="mtime">${timeLabel(m.createdAt)}${m.model ? ' · ' + esc(String(m.model).split(':').pop()) : ''}${m.ms ? ' · ' + (m.ms / 1000).toFixed(1) + 's' : ''}</span>
      </div>` : ''}
    </div>`;
  const copyBtn = div.querySelector('[data-copy]');
  copyBtn?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(m.content);
      copyBtn.classList.add('done');
      setTimeout(() => copyBtn.classList.remove('done'), 1400);
      toast('Copied to clipboard');
    } catch {
      toast('Copy failed', 'error');
    }
  });
  div.querySelector('[data-regen]')?.addEventListener('click', () => regenerate(m.id));
  div.querySelector('[data-continue]')?.addEventListener('click', () => {
    if (state.sending || !state.currentId) return;
    sendMessageContent('Please continue exactly where you left off. Output only the continuation, no recap or summary.', [], false);
  });
  div.querySelectorAll('pre').forEach((pre) => {
    const btn = document.createElement('button');
    btn.className = 'copy-code';
    btn.title = 'Copy code';
    btn.innerHTML = ICONS.copy;
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(pre.innerText);
        btn.classList.add('done');
        setTimeout(() => btn.classList.remove('done'), 1200);
        toast('Code copied');
      } catch {
        toast('Copy failed', 'error');
      }
    });
    pre.appendChild(btn);
  });
  return div;
}

function renderMessages() {
  els.messages.innerHTML = '';
  els.welcome.hidden = state.messages.length > 0;
  for (const m of state.messages) els.messages.appendChild(messageNode(m, false));
  scrollBottom();
  updateScrollBtn();
  refreshContinueButtons();
}

function appendNode(node) {
  els.welcome.hidden = true;
  els.messages.appendChild(node);
  scrollBottom();
  updateScrollBtn();
  refreshContinueButtons();
}

/* show Continue only on the last assistant message */
function refreshContinueButtons() {
  const items = els.messages.querySelectorAll('.msg.assistant');
  items.forEach((node, i) => {
    const btn = node.querySelector('[data-continue]');
    if (btn) btn.style.display = i === items.length - 1 ? '' : 'none';
  });
}

async function regenerate(messageId) {
  if (state.sending || !state.currentId) return;
  const idx = state.messages.findIndex((m) => m.id === messageId);
  if (idx < 1) return;
  const userMsg = state.messages[idx - 1];
  state.messages = state.messages.slice(0, idx - 1);
  renderMessages();
  const userNode = messageNode(userMsg, false);
  userNode.querySelector('.msg-tools')?.remove();
  appendNode(userNode);
  await sendMessageContent(userMsg.content, userMsg.attachments || [], true);
}

/* ---------------- export ---------------- */
function exportChat() {
  if (!state.messages.length) return toast('Nothing to export yet');
  const title = els.sessionTitle.textContent || 'chat';
  const lines = ['# ' + title, '', `Exported: ${new Date().toLocaleString()}`, ''];
  for (const m of state.messages) {
    lines.push(`**${m.role === 'user' ? 'You' : 'ChatBot'}** · ${new Date(m.createdAt).toLocaleString()}`);
    lines.push('');
    lines.push(m.content || '');
    for (const a of m.attachments || []) lines.push(`- attachment: ${a.name} (${a.url})`);
    lines.push('', '---', '');
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  const safeTitle = title.replace(/[^\w\d -]/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'chat';
  a.download = safeTitle + '.md';
  a.click();
  URL.revokeObjectURL(a.href);
  toast('Chat exported');
}

/* ---------------- send ---------------- */
function updateSendState() {
  els.sendBtn.disabled = state.sending || (!els.input.value.trim() && !state.pending.length);
}

async function sendMessageContent(content, attachments, skipUserRender) {
  state.sending = true;
  els.sendBtn.classList.add('loading');
  updateSendState();
  const mySid = state.currentId;

  if (!skipUserRender) {
    const um = { id: 'tmp', role: 'user', content, attachments, createdAt: Date.now() };
    appendNode(messageNode(um, false));
    els.messages.lastElementChild.querySelector('.msg-tools')?.remove();
  }

  const typing = document.createElement('div');
  typing.className = 'msg assistant typing';
  typing.innerHTML = `<div class="avatar">${ICONS.bot}</div><div class="body"><div class="text"><span class="dots"><span></span><span></span><span></span></span> Thinking...</div></div>`;
  appendNode(typing);

  try {
    let sid = state.currentId;
    if (!sid) {
      const created = await api('/api/sessions', { method: 'POST', body: JSON.stringify({}) });
      sid = created.session.id;
      state.currentId = sid;
      localStorage.setItem('currentSession', sid);
      await loadSessions();
    }

    const data = await api(`/api/sessions/${sid}/messages`, {
      method: 'POST',
      body: JSON.stringify({
        content,
        attachments,
        model: els.modelSelect.value,
        agentMode: state.agentMode
      })
    });

    typing.remove();
    if (state.currentId !== sid) {
      // user switched (or deleted) the chat mid-flight — the server saved the
      // reply in its original session, so just refresh the list instead of
      // injecting messages into the wrong view
      await loadSessions();
      toast('Reply saved in its original chat');
      return;
    }
    state.messages.push(data.userMessage, data.botMessage);
    els.sessionTitle.textContent = data.session.title;
    appendNode(messageNode(data.botMessage, false));
    await loadSessions();
    if (data.botMessage?.agentTrace?.length) {
      loadWorkspaceTree();
      loadGitStatus();
      if (els.previewFrame && !els.wsPreviewView.hidden) {
        els.previewFrame.src = els.previewUrlInput.value + '?t=' + Date.now();
      }
    }
  } catch (err) {
    typing.remove();
    toast('Message failed: ' + err.message, 'error');
    if (state.currentId === mySid) {
      const errNode = { id: 'err', role: 'assistant', content: 'Sorry, something went wrong: ' + err.message, createdAt: Date.now() };
      appendNode(messageNode(errNode, false));
    }
  } finally {
    state.sending = false;
    els.sendBtn.classList.remove('loading');
    updateSendState();
    els.input.focus();
  }
}

async function submit() {
  const content = els.input.value.trim();
  const attachments = state.pending.slice();
  if (!content && !attachments.length) return;
  if (state.sending) return;
  els.input.value = '';
  autoGrow();
  updateCounter();
  clearPending();
  await sendMessageContent(content, attachments, false);
}

/* ---------------- attachments ---------------- */
async function uploadFiles(fileList) {
  for (const file of fileList) {
    if (file.size > 40 * 1024 * 1024) {
      toast(`${file.name} is larger than 40MB`, 'error');
      continue;
    }
    try {
      const res = await fetch('/api/upload?filename=' + encodeURIComponent(file.name), {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: file
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'upload failed');
      state.pending.push({ name: data.file.name, size: data.file.size, url: data.file.url });
      toast(`Uploaded ${data.file.name}`);
    } catch (e) {
      toast('Upload failed: ' + e.message, 'error');
    }
  }
  renderPending();
  updateSendState();
}

function renderPending() {
  els.attachPreview.innerHTML = '';
  state.pending.forEach((f, i) => {
    const card = document.createElement('div');
    card.className = 'composer-thumb-card' + (!isImage(f.name) ? ' doc-card' : '');
    
    if (isImage(f.name)) {
      card.innerHTML = `
        <img src="${esc(f.url)}" alt="${esc(f.name)}" class="composer-thumb-img" />
        <div class="composer-thumb-info">
          <span class="composer-thumb-name">${esc(f.name)}</span>
          <span class="composer-thumb-size">${fileSize(f.size || 0)}</span>
        </div>
        <button class="composer-thumb-remove" title="Remove">${ICONS.x}</button>
      `;
    } else {
      card.innerHTML = `
        <span class="ext-badge">${getExtBadge(f.name)}</span>
        <div class="composer-thumb-info">
          <span class="composer-thumb-name">${esc(f.name)}</span>
          <span class="composer-thumb-size">${fileSize(f.size || 0)}</span>
        </div>
        <button class="composer-thumb-remove" title="Remove">${ICONS.x}</button>
      `;
    }

    card.querySelector('.composer-thumb-remove').addEventListener('click', () => {
      state.pending.splice(i, 1);
      renderPending();
      updateSendState();
    });
    els.attachPreview.appendChild(card);
  });
}

function clearPending() {
  state.pending = [];
  els.fileInput.value = '';
  renderPending();
}

/* ---------------- search history ---------------- */
async function runSearch() {
  const q = els.searchInput.value.trim();
  if (!q) {
    els.searchResults.hidden = true;
    els.sessionList.hidden = false;
    renderSessions();
    return;
  }
  els.searchResults.hidden = false;
  els.sessionList.hidden = true;
  els.listLabel.textContent = 'Search results';
  try {
    const { results } = await api('/api/search?q=' + encodeURIComponent(q));
    if (!results.length) {
      els.searchResults.innerHTML = '<div class="empty-history">No matches found.</div>';
      return;
    }
    const rx = new RegExp('(' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig');
    els.searchResults.innerHTML = results
      .map((r) => `<div class="result-item" data-sid="${r.sessionId}">
          <span class="r-title">${esc(r.sessionTitle)}</span>
          ${esc(r.snippet).replace(rx, '<mark>$1</mark>')}
        </div>`)
      .join('');
    els.searchResults.querySelectorAll('.result-item').forEach((node) => {
      node.addEventListener('click', () => {
        els.searchInput.value = '';
        els.searchResults.hidden = true;
        els.sessionList.hidden = false;
        openSession(node.dataset.sid);
      });
    });
  } catch (e) {
    els.searchResults.innerHTML = '<div class="empty-history">Search failed.</div>';
  }
}

/* ---------------- scroll button ---------------- */
function updateScrollBtn() {
  const distance = els.chat.scrollHeight - els.chat.scrollTop - els.chat.clientHeight;
  els.scrollBottomBtn.hidden = distance < 240 || !els.messages.children.length;
}

/* ---------------- wiring ---------------- */
function autoGrow() {
  els.input.style.height = 'auto';
  els.input.style.height = Math.min(els.input.scrollHeight, 200) + 'px';
}

function updateCounter() {
  const len = els.input.value.length;
  if (len > 1500) {
    els.counter.hidden = false;
    els.counter.textContent = `${len} / 60000`;
    els.counter.classList.toggle('warn', len > 57000);
  } else {
    els.counter.hidden = true;
  }
}

els.input.addEventListener('input', () => { autoGrow(); updateSendState(); updateCounter(); });
els.input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); }
});
els.composer.addEventListener('submit', (e) => { e.preventDefault(); submit(); });
els.fileInput.addEventListener('change', () => uploadFiles(els.fileInput.files));
els.newChatBtn.addEventListener('click', newChat);
els.exportBtn.addEventListener('click', exportChat);
els.deleteAllBtn.addEventListener('click', deleteAllChats);
els.clearBtn.addEventListener('click', () => {
  if (state.currentId) {
    const cur = state.sessions.find((s) => s.id === state.currentId);
    deleteSession(state.currentId, cur ? cur.title : 'This chat');
  } else {
    newChat();
  }
});

let searchTimer;
els.searchInput.addEventListener('input', () => {
  clearTimeout(searchTimer);
  els.searchResults.hidden = true;
  searchTimer = setTimeout(runSearch, 220);
});
els.searchInput.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { els.searchInput.value = ''; els.searchResults.hidden = true; els.sessionList.hidden = false; renderSessions(); }
});

els.openSidebar.addEventListener('click', () => {
  if (window.innerWidth <= 860) {
    els.sidebar.classList.add('open');
    els.backdrop.classList.add('show');
  } else {
    els.sidebar.classList.toggle('hidden');
  }
});
els.closeSidebar.addEventListener('click', closeSidebarMobile);
els.backdrop.addEventListener('click', closeSidebarMobile);
els.scrollBottomBtn.addEventListener('click', scrollBottom);
els.chat.addEventListener('scroll', updateScrollBtn, { passive: true });

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { closeSidebarMobile(); closeSettings(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    els.sidebar.classList.remove('hidden');
    els.searchInput.focus();
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
    if (e.target.closest && e.target.closest('input, textarea')) return;
    e.preventDefault();
    newChat();
  }
});

document.querySelectorAll('[data-fill]').forEach((c) => {
  c.addEventListener('click', () => {
    els.input.value = c.dataset.fill;
    autoGrow();
    updateSendState();
    els.input.focus();
  });
});

['dragover', 'drop'].forEach((ev) =>
  document.addEventListener(ev, (e) => {
    e.preventDefault();
    if (ev === 'drop') {
      dragDepth = 0;
      els.composer.classList.remove('dragging');
      if (e.dataTransfer?.files?.length) uploadFiles(e.dataTransfer.files);
    }
  })
);

let dragDepth = 0;
document.addEventListener('dragenter', (e) => {
  e.preventDefault();
  if (e.dataTransfer?.types?.includes('Files')) {
    dragDepth++;
    els.composer.classList.add('dragging');
  }
});
document.addEventListener('dragleave', (e) => {
  e.preventDefault();
  dragDepth = Math.max(0, dragDepth - 1);
  if (!dragDepth) els.composer.classList.remove('dragging');
});

/* paste screenshots / copied files straight into the chat */
document.addEventListener('paste', (e) => {
  const files = [...(e.clipboardData?.files || [])];
  if (files.length) {
    e.preventDefault();
    uploadFiles(files);
    toast(files.length === 1 ? 'Pasted 1 file' : `Pasted ${files.length} files`);
  }
});

/* ---------------- Coding Studio & IDE Architecture ---------------- */

// 1. Sidebar Switcher
function switchSidebarView(view) {
  state.activeSidebarView = view;
  els.tabChatsBtn?.classList.toggle('active', view === 'chats');
  els.tabExplorerBtn?.classList.toggle('active', view === 'explorer');
  els.tabGitBtn?.classList.toggle('active', view === 'git');

  if (els.chatsView) els.chatsView.hidden = view !== 'chats';
  if (els.explorerView) els.explorerView.hidden = view !== 'explorer';
  if (els.gitView) els.gitView.hidden = view !== 'git';

  if (view === 'explorer') loadWorkspaceTree();
  if (view === 'git') loadGitStatus();
}

// 2. Workspace File Tree
async function loadWorkspaceTree() {
  if (!els.fileTree) return;
  els.fileTree.innerHTML = '<div style="padding:10px;color:var(--text-faint)">Loading files...</div>';
  try {
    const res = await api('/api/workspace/tree?depth=4');
    els.fileTree.innerHTML = '';
    renderTreeNodes(res.entries || [], els.fileTree);
  } catch (e) {
    els.fileTree.innerHTML = `<div style="padding:10px;color:var(--danger)">Error: ${esc(e.message)}</div>`;
  }
}

function getVsCodeFileIcon(filename, isDirectory) {
  if (isDirectory) {
    return `<svg viewBox="0 0 24 24" width="14" height="14" fill="#eab308" stroke="currentColor" stroke-width="0.5"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>`;
  }
  const ext = (filename.split('.').pop() || '').toLowerCase();
  switch (ext) {
    case 'md':
    case 'markdown':
      return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="8" y2="17"/><polyline points="8 15 10 17 12 15"/><line x1="12" y1="13" x2="12" y2="17"/></svg>`;
    case 'html':
    case 'htm':
      return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#f97316" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><polyline points="9 15 7 17 9 19"/><polyline points="15 15 17 17 15 19"/></svg>`;
    case 'py':
    case 'python':
    case 'pyw':
      return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2C6.48 2 6 4 6 5.5V8h6V9H4.5C3 9 2 10.5 2 13.5s1 4.5 3 4.5H7v-2.5c0-1.5 1-2.5 2.5-2.5h5c1.5 0 2.5-1 2.5-2.5V5.5C17 4 16.5 2 12 2z"/><path d="M12 22c5.52 0 6-2 6-3.5V16h-6v-1h7.5c1.5 0 2.5-1.5 2.5-4.5s-1-4.5-3-4.5H17v2.5c0 1.5-1 2.5-2.5 2.5h-5C8 13 7 14 7 15.5V18.5C7 20 7.5 22 12 22z" stroke="#facc15"/></svg>`;
    case 'js':
    case 'mjs':
    case 'cjs':
      return `<svg viewBox="0 0 24 24" width="14" height="14" fill="#facc15" stroke="none"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9 8v8M15 8v5a3 3 0 0 1-3 3" stroke="#09090b" stroke-width="2.2" stroke-linecap="round"/></svg>`;
    case 'ts':
    case 'tsx':
      return `<svg viewBox="0 0 24 24" width="14" height="14" fill="#3b82f6" stroke="none"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 8h8M12 8v8" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/></svg>`;
    case 'css':
    case 'scss':
    case 'less':
      return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#06b6d4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M8 13h4M8 17h6"/></svg>`;
    case 'json':
      return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#fbbf24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M8 13c-1 0-1.5.5-1.5 1.5v1c0 .5-.5 1-1 1 .5 0 1 .5 1 1v1c0 1 .5 1.5 1.5 1.5"/><path d="M16 13c1 0 1.5.5 1.5 1.5v1c0 .5.5 1 1 1-.5 0-1 .5-1 1v1c0 1-.5 1.5-1.5 1.5"/></svg>`;
    case 'png':
    case 'jpg':
    case 'jpeg':
    case 'gif':
    case 'svg':
    case 'webp':
      return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#10b981" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>`;
    default:
      return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#94a3b8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>`;
  }
}

function renderTreeNodes(nodes, container) {
  for (const node of nodes) {
    const isDir = node.type === 'directory';
    const item = document.createElement('div');
    item.className = 'tree-item';
    
    const row = document.createElement('div');
    row.className = `tree-node ${isDir ? 'tree-folder' : 'tree-file'}`;
    row.innerHTML = `
      <span class="tree-icon">${getVsCodeFileIcon(node.name, isDir)}</span>
      <span class="tree-name">${esc(node.name)}</span>
    `;

    if (isDir) {
      const childrenCont = document.createElement('div');
      childrenCont.className = 'tree-children';
      childrenCont.hidden = false;

      row.addEventListener('click', () => {
        childrenCont.hidden = !childrenCont.hidden;
      });

      item.appendChild(row);
      if (node.children && node.children.length) {
        renderTreeNodes(node.children, childrenCont);
      }
      item.appendChild(childrenCont);
    } else {
      row.addEventListener('click', () => {
        document.querySelectorAll('.tree-node.active-file').forEach(el => el.classList.remove('active-file'));
        row.classList.add('active-file');
        openFileInEditor(node.path);
      });
      item.appendChild(row);
    }

    container.appendChild(item);
  }
}

// 3. Editor View
async function openFileInEditor(filePath) {
  try {
    const res = await api(`/api/workspace/file?path=${encodeURIComponent(filePath)}`);
    if (res.error) throw new Error(res.error);
    state.currentOpenFile = filePath;
    if (els.editorFilePath) els.editorFilePath.textContent = filePath;
    if (els.editorTextarea) els.editorTextarea.value = res.rawContent || '';
    switchWorkspaceTab('editor');
    toggleWorkspacePane(true);
  } catch (e) {
    toast('Could not open file: ' + e.message, 'error');
  }
}

async function saveCurrentFile() {
  if (!state.currentOpenFile) return toast('No file open to save', 'error');
  try {
    const res = await api('/api/workspace/file', {
      method: 'POST',
      body: JSON.stringify({
        path: state.currentOpenFile,
        content: els.editorTextarea.value,
        overwrite: true
      })
    });
    if (res.error) throw new Error(res.error);
    toast(`Saved ${state.currentOpenFile}`);
    loadGitStatus();
  } catch (e) {
    toast('Save failed: ' + e.message, 'error');
  }
}

// 4. Workspace Tabs
function switchWorkspaceTab(tab) {
  state.activeWorkspaceTab = tab;
  els.wsTabEditor?.classList.toggle('active', tab === 'editor');
  els.wsTabPreview?.classList.toggle('active', tab === 'preview');
  els.wsTabTerminal?.classList.toggle('active', tab === 'terminal');

  if (els.wsEditorView) els.wsEditorView.hidden = tab !== 'editor';
  if (els.wsPreviewView) els.wsPreviewView.hidden = tab !== 'preview';
  if (els.wsTerminalView) els.wsTerminalView.hidden = tab !== 'terminal';

  if (tab === 'preview' && els.previewFrame && !els.previewFrame.src) {
    els.previewFrame.src = els.previewUrlInput?.value || '/preview/index.html';
  }
}

function toggleWorkspacePane(forceOpen) {
  if (!els.workspacePane) return;
  const shouldOpen = forceOpen !== undefined ? forceOpen : els.workspacePane.classList.contains('collapsed');
  els.workspacePane.classList.toggle('collapsed', !shouldOpen);
  els.toggleWorkspaceBtn?.classList.toggle('active', shouldOpen);
}

// 5. Terminal Execution (Pro Monospace Terminal with History & ANSI cleaner)
function stripAnsi(str) {
  return String(str || '').replace(/[\u001b\u009b][[()#;?]*(?:[0-9]{1,4}(?:;[0-9]{0,4})*)?[0-9A-ORZcf-nqry=><]/g, '');
}

async function runTerminalCommand(cmd) {
  cmd = cmd.trim();
  if (!cmd) return;

  // Add to command history
  state.terminalHistory.push(cmd);
  state.terminalHistoryIdx = state.terminalHistory.length;

  if (els.terminalStatusPill) {
    els.terminalStatusPill.textContent = 'Running...';
    els.terminalStatusPill.classList.add('running');
  }
  if (els.terminalRunBtn) els.terminalRunBtn.disabled = true;

  const entry = document.createElement('div');
  entry.className = 'terminal-entry';
  entry.innerHTML = `<div class="terminal-cmd-line"><span style="color:#10b981">$</span> ${esc(cmd)}</div>`;
  els.terminalOutput.appendChild(entry);
  els.terminalOutput.scrollTop = els.terminalOutput.scrollHeight;

  const startTime = Date.now();

  try {
    const res = await api('/api/terminal/run', {
      method: 'POST',
      body: JSON.stringify({ command: cmd, timeoutMs: 60000 })
    });

    const cleanStdout = stripAnsi(res.stdout);
    const cleanStderr = stripAnsi(res.stderr);

    if (cleanStdout) {
      const outDiv = document.createElement('div');
      outDiv.className = 'terminal-stdout';
      outDiv.textContent = cleanStdout;
      entry.appendChild(outDiv);
    }
    if (cleanStderr) {
      const errDiv = document.createElement('div');
      errDiv.className = 'terminal-stderr';
      errDiv.textContent = cleanStderr;
      entry.appendChild(errDiv);
    }

    const meta = document.createElement('div');
    meta.className = 'terminal-meta';
    meta.textContent = `Exit code ${res.exitCode ?? 0} · ${Date.now() - startTime}ms`;
    entry.appendChild(meta);
  } catch (e) {
    const errDiv = document.createElement('div');
    errDiv.className = 'terminal-stderr';
    errDiv.textContent = 'Execution failed: ' + e.message;
    entry.appendChild(errDiv);
  } finally {
    if (els.terminalStatusPill) {
      els.terminalStatusPill.textContent = 'Ready';
      els.terminalStatusPill.classList.remove('running');
    }
    if (els.terminalRunBtn) els.terminalRunBtn.disabled = false;
    els.terminalOutput.scrollTop = els.terminalOutput.scrollHeight;
    loadWorkspaceTree();
    loadGitStatus();
  }
}

// 5b. Workspace Info & Project Switcher
async function loadWorkspaceInfo() {
  try {
    const info = await api('/api/workspace/info');
    state.currentWorkspacePath = info.workspaceRoot;
    if (els.workspaceActiveName) els.workspaceActiveName.textContent = info.name || 'Workspace';
    if (els.terminalCwdBadge) els.terminalCwdBadge.textContent = info.workspaceRoot || '/workspace';

    // Render recent workspaces in modal
    if (els.recentWorkspacesList) {
      els.recentWorkspacesList.innerHTML = '';
      const recents = info.recent || [];
      if (!recents.length) {
        els.recentWorkspacesList.innerHTML = '<div style="color:var(--text-faint);padding:6px">No recent workspaces</div>';
      } else {
        for (const p of recents) {
          const item = document.createElement('div');
          item.className = 'recent-item';
          const name = p.split(/[\\/]/).pop() || p;
          item.innerHTML = `<span>📁 ${esc(name)}</span><span style="font-size:10.5px;color:var(--text-faint)">${esc(p)}</span>`;
          item.addEventListener('click', () => {
            switchWorkspaceTo(p);
          });
          els.recentWorkspacesList.appendChild(item);
        }
      }
    }
  } catch (e) {
    console.error('Failed to load workspace info:', e);
  }
}

async function switchWorkspaceTo(targetPath) {
  if (!targetPath || !targetPath.trim()) return toast('Please enter a directory path', 'error');
  try {
    const res = await api('/api/workspace/set', {
      method: 'POST',
      body: JSON.stringify({ path: targetPath.trim() })
    });
    if (res.error) throw new Error(res.error);

    toast(`Switched workspace to ${res.name}`);
    if (els.projectModalBackdrop) els.projectModalBackdrop.hidden = true;
    await loadWorkspaceInfo();
    await loadWorkspaceTree();
    await loadGitStatus();
  } catch (e) {
    toast('Could not open workspace: ' + e.message, 'error');
  }
}

async function cloneAndOpenRepo(gitUrl) {
  if (!gitUrl || !gitUrl.trim()) return toast('Please enter a GitHub URL', 'error');
  if (els.cloneProgressBox) els.cloneProgressBox.hidden = false;
  if (els.cloneProjectConfirmBtn) els.cloneProjectConfirmBtn.disabled = true;

  try {
    const res = await api('/api/workspace/clone', {
      method: 'POST',
      body: JSON.stringify({ url: gitUrl.trim() })
    });
    if (res.error) throw new Error(res.error);

    toast(`Cloned & opened repository ${res.name}!`);
    if (els.projectModalBackdrop) els.projectModalBackdrop.hidden = true;
    if (els.gitCloneUrlInput) els.gitCloneUrlInput.value = '';
    await loadWorkspaceInfo();
    await loadWorkspaceTree();
    await loadGitStatus();
  } catch (e) {
    toast('Clone failed: ' + e.message, 'error');
  } finally {
    if (els.cloneProgressBox) els.cloneProgressBox.hidden = true;
    if (els.cloneProjectConfirmBtn) els.cloneProjectConfirmBtn.disabled = false;
  }
}

// 6. Git Operations
async function loadGitStatus() {
  if (!els.gitFileList) return;
  try {
    const res = await api('/api/git/status');
    if (els.gitBranchName) els.gitBranchName.textContent = res.branch || 'main';
    els.gitFileList.innerHTML = '';
    
    if (!res.files || !res.files.length) {
      els.gitFileList.innerHTML = '<div style="padding:8px;color:var(--text-faint)">Working tree clean</div>';
      return;
    }

    for (const f of res.files) {
      const row = document.createElement('div');
      row.className = 'git-file-item';
      row.innerHTML = `
        <span style="overflow:hidden;text-overflow:ellipsis">${esc(f.file)}</span>
        <span class="git-status-tag ${esc(f.status)}">${esc(f.status)}</span>
      `;
      row.addEventListener('click', () => {
        openFileInEditor(f.file);
      });
      els.gitFileList.appendChild(row);
    }
  } catch (e) {
    if (els.gitFileList) els.gitFileList.innerHTML = `<div style="padding:8px;color:var(--text-faint)">Git error: ${esc(e.message)}</div>`;
  }
}

async function commitGitChanges() {
  const msg = els.gitCommitInput?.value?.trim();
  if (!msg) return toast('Please enter a commit message', 'error');

  try {
    const res = await api('/api/git/commit', {
      method: 'POST',
      body: JSON.stringify({ message: msg })
    });
    if (res.error) throw new Error(res.error);
    toast('Changes committed to git');
    if (els.gitCommitInput) els.gitCommitInput.value = '';
    loadGitStatus();
  } catch (e) {
    toast('Commit failed: ' + e.message, 'error');
  }
}

// 7. Initialization
function initCodingStudio() {
  // Agent mode toggle
  if (els.agentModeToggle) {
    els.agentModeToggle.classList.toggle('active', state.agentMode);
    els.agentModeToggle.addEventListener('click', () => {
      state.agentMode = !state.agentMode;
      localStorage.setItem('agentMode', state.agentMode);
      els.agentModeToggle.classList.toggle('active', state.agentMode);
      toast(state.agentMode ? '⚡ Agent Mode: Active (tools enabled)' : '💬 Chat Mode: Normal');
    });
  }

  // Sidebar navigation
  els.tabChatsBtn?.addEventListener('click', () => switchSidebarView('chats'));
  els.tabExplorerBtn?.addEventListener('click', () => switchSidebarView('explorer'));
  els.tabGitBtn?.addEventListener('click', () => switchSidebarView('git'));
  els.refreshTreeBtn?.addEventListener('click', () => loadWorkspaceTree());
  els.refreshGitBtn?.addEventListener('click', () => loadGitStatus());

  // Workspace Pane Toggle
  els.toggleWorkspaceBtn?.addEventListener('click', () => toggleWorkspacePane());
  els.closeWorkspaceBtn?.addEventListener('click', () => toggleWorkspacePane(false));

  // Workspace Tabs
  els.wsTabEditor?.addEventListener('click', () => switchWorkspaceTab('editor'));
  els.wsTabPreview?.addEventListener('click', () => switchWorkspaceTab('preview'));
  els.wsTabTerminal?.addEventListener('click', () => switchWorkspaceTab('terminal'));

  // Editor Actions
  els.editorSaveBtn?.addEventListener('click', saveCurrentFile);

  // Live Preview Actions
  els.previewReloadBtn?.addEventListener('click', () => {
    if (els.previewFrame && els.previewUrlInput) {
      els.previewFrame.src = els.previewUrlInput.value + (els.previewUrlInput.value.includes('?') ? '&' : '?') + 't=' + Date.now();
    }
  });
  els.previewUrlInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (els.previewFrame) els.previewFrame.src = els.previewUrlInput.value;
    }
  });
  els.previewExternalBtn?.addEventListener('click', () => {
    if (els.previewUrlInput) window.open(els.previewUrlInput.value, '_blank');
  });

  // Terminal Actions
  els.clearTerminalBtn?.addEventListener('click', () => {
    if (els.terminalOutput) {
      els.terminalOutput.innerHTML = '<div class="terminal-welcome-msg">Terminal cleared.</div>';
    }
  });
  els.terminalForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = els.terminalInput?.value;
    if (val) {
      runTerminalCommand(val);
      els.terminalInput.value = '';
    }
  });

  // Terminal Quick Command Chips
  document.querySelectorAll('.quick-cmd-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const cmd = chip.dataset.cmd;
      if (cmd) {
        if (els.terminalInput) els.terminalInput.value = cmd;
        runTerminalCommand(cmd);
      }
    });
  });

  // Terminal Arrow History Navigation
  els.terminalInput?.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (state.terminalHistory.length && state.terminalHistoryIdx > 0) {
        state.terminalHistoryIdx--;
        els.terminalInput.value = state.terminalHistory[state.terminalHistoryIdx];
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (state.terminalHistoryIdx < state.terminalHistory.length - 1) {
        state.terminalHistoryIdx++;
        els.terminalInput.value = state.terminalHistory[state.terminalHistoryIdx];
      } else {
        state.terminalHistoryIdx = state.terminalHistory.length;
        els.terminalInput.value = '';
      }
    }
  });

  // Workspace Info & Project Switcher Modal
  loadWorkspaceInfo();
  els.openProjectModalBtn?.addEventListener('click', () => {
    if (els.projectModalBackdrop) {
      els.projectModalBackdrop.hidden = false;
      loadWorkspaceInfo();
      if (els.projectPathInput) {
        els.projectPathInput.value = state.currentWorkspacePath || '';
        els.projectPathInput.focus();
      }
    }
  });
  els.projectModalClose?.addEventListener('click', () => {
    if (els.projectModalBackdrop) els.projectModalBackdrop.hidden = true;
  });
  els.projectModalBackdrop?.addEventListener('click', (e) => {
    if (e.target === els.projectModalBackdrop) els.projectModalBackdrop.hidden = true;
  });

  els.modalTabLocal?.addEventListener('click', () => {
    els.modalTabLocal.classList.add('active');
    els.modalTabGit.classList.remove('active');
    els.paneLocalFolder.hidden = false;
    els.paneGitClone.hidden = true;
  });
  els.modalTabGit?.addEventListener('click', () => {
    els.modalTabGit.classList.add('active');
    els.modalTabLocal.classList.remove('active');
    els.paneGitClone.hidden = false;
    els.paneLocalFolder.hidden = true;
  });

  els.openProjectConfirmBtn?.addEventListener('click', () => {
    switchWorkspaceTo(els.projectPathInput?.value);
  });
  els.projectPathInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      switchWorkspaceTo(els.projectPathInput?.value);
    }
  });

  els.cloneProjectConfirmBtn?.addEventListener('click', () => {
    cloneAndOpenRepo(els.gitCloneUrlInput?.value);
  });
  els.gitCloneUrlInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      cloneAndOpenRepo(els.gitCloneUrlInput?.value);
    }
  });

  // New File Action in Explorer
  els.newFileBtn?.addEventListener('click', async () => {
    const filename = prompt('Enter new file path (e.g. app.js or src/test.js):');
    if (filename && filename.trim()) {
      try {
        await api('/api/workspace/file', {
          method: 'POST',
          body: JSON.stringify({ path: filename.trim(), content: '' })
        });
        toast(`Created ${filename.trim()}`);
        await loadWorkspaceTree();
        openFileInEditor(filename.trim());
      } catch (e) {
        toast('Create file failed: ' + e.message, 'error');
      }
    }
  });

  // Git Commit Action
  els.gitCommitBtn?.addEventListener('click', commitGitChanges);

  // Keyboard Shortcuts: Ctrl+B to toggle workspace pane, Ctrl+S to save editor file
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      toggleWorkspacePane();
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      if (state.currentOpenFile && state.activeWorkspaceTab === 'editor') {
        e.preventDefault();
        saveCurrentFile();
      }
    }
  });
}

/* ---------------- init ---------------- */
(async function init() {
  initCodingStudio();
  await loadProviders();
  await loadSessions();
  if (state.currentId) {
    try {
      await openSession(state.currentId);
    } catch {
      state.currentId = null;
      localStorage.removeItem('currentSession');
    }
  }
  renderMessages();
  updateSendState();
  updateCounter();
  els.input.focus();
})();
