/*
 * model-watch — learns each bucket's normal behavior (speed, reply size)
 * from real replies. No extra requests: it piggybacks on normal chats.
 * If a bucket suddenly gets much slower/faster, the backend behind it
 * probably changed — that gets flagged so a human can check official
 * releases and update models.json.
 */
const fs = require('fs');
const path = require('path');

const WATCH_PATH = path.join(__dirname, '..', 'data', 'model-watch.json');
const MIN_SAMPLES = 5;
const RATIO = 3;

function readWatch() {
  try {
    return JSON.parse(fs.readFileSync(WATCH_PATH, 'utf8'));
  } catch {
    return {};
  }
}

function update(id, ms, chars, now) {
  const w = readWatch();
  const prev = w[id] || { count: 0, avgMs: 0, avgChars: 0 };
  const count = prev.count + 1;
  const avgMs = prev.avgMs + (ms - prev.avgMs) / count;
  const avgChars = prev.avgChars + (chars - prev.avgChars) / count;
  let flag = '';
  if (prev.count >= MIN_SAMPLES && prev.avgMs > 0) {
    if (ms > prev.avgMs * RATIO) {
      flag = `slower than usual (this ${(ms / 1000).toFixed(1)}s vs usual ${(prev.avgMs / 1000).toFixed(1)}s) — backend may have changed`;
    } else if (ms < prev.avgMs / RATIO) {
      flag = 'faster than usual — backend may have changed';
    }
  }
  w[id] = {
    count,
    avgMs: Math.round(avgMs),
    avgChars: Math.round(avgChars),
    updatedAt: now,
    flag
  };
  try {
    fs.writeFileSync(WATCH_PATH, JSON.stringify(w, null, 2));
  } catch (e) {
    return { ok: false, error: e.message };
  }
  return { ok: true, flag };
}

module.exports = { readWatch, update, WATCH_PATH };
