// =====================================================================
// errlog.js — Catatan crash/galat LOKAL (v0.17.1). Tidak dikirim ke mana pun;
// pemain bisa menyalin log lewat menu Jeda → "Laporkan Masalah".
// =====================================================================
const KEY = 'warmindo-crashlog', MAX = 20;
export const APP_VERSION = '0.34.0';

function read() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } }
function push(msg) {
  try {
    const list = read();
    const last = list[list.length - 1];
    if (last && last.m === msg) { last.n = (last.n || 1) + 1; last.t = Date.now(); }
    else list.push({ t: Date.now(), m: String(msg).slice(0, 400), v: APP_VERSION });
    while (list.length > MAX) list.shift();
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch (e) { /* penyimpanan penuh/tidak tersedia: abaikan */ }
}

export function installErrorLog() {
  window.addEventListener('error', (e) => push(`${e.message} @ ${(e.filename || '').split('/').pop()}:${e.lineno}`));
  window.addEventListener('unhandledrejection', (e) => push(`Promise: ${e.reason && (e.reason.message || e.reason)}`));
}
export const errLog = {
  list: read,
  clear() { try { localStorage.removeItem(KEY); } catch (e) { /* abaikan */ } },
  text() {
    const L = read();
    const head = `Warmindo Simulator ${APP_VERSION} · ${navigator.userAgent}\n`;
    return head + (L.length ? L.map(x => `${new Date(x.t).toISOString()} [${x.v}]${x.n > 1 ? ` ×${x.n}` : ''} ${x.m}`).join('\n') : '(tidak ada galat tercatat)');
  },
};
