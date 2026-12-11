// =====================================================================
// analytics.js — v0.20: pencatatan perilaku bermain (funnel) yang SIAP Firebase.
//
// • Selalu: hitungan & 150 kejadian terakhir disimpan LOKAL di HP (tidak dikirim).
//   Ringkasannya ikut di menu 🐞 Laporkan Masalah → berguna untuk playtest.
// • Firebase Analytics: aktif otomatis bila plugin @capacitor-firebase/analytics
//   terpasang di build Android (butuh google-services.json milik developer).
//   Lihat README bagian "Analitik". Tanpa plugin → tidak ada yang dikirim.
// =====================================================================
const KEY = 'warmindo-analytics';
let mem = null;

function load() {
  if (mem) return mem;
  try { mem = JSON.parse(localStorage.getItem(KEY)) || null; } catch { mem = null; }
  if (!mem || typeof mem !== 'object') mem = { c: {}, ev: [], first: Date.now() };
  return mem;
}
let saveT = 0;
function save() {
  clearTimeout(saveT);
  saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* penuh / diblokir */ } }, 400);
}

function firebase() {
  const P = window.Capacitor && window.Capacitor.Plugins;
  return P && P.FirebaseAnalytics && typeof P.FirebaseAnalytics.logEvent === 'function' ? P.FirebaseAnalytics : null;
}

/** Catat kejadian. name: snake_case ≤ 40 huruf; params: angka/teks pendek saja (tanpa data pribadi). */
export function track(name, params = {}) {
  const m = load();
  m.c[name] = (m.c[name] || 0) + 1;
  m.ev.push({ t: Date.now(), n: name, p: params });
  if (m.ev.length > 150) m.ev.splice(0, m.ev.length - 150);
  save();
  const fb = firebase();
  if (fb) { try { fb.logEvent({ name, params }); } catch { /* jangan ganggu permainan */ } }
}

/** Ringkasan untuk laporan playtest. */
export function summaryText() {
  const m = load();
  const top = Object.entries(m.c).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}: ${v}`).join(' · ');
  const last = m.ev.slice(-25).map(e => `${new Date(e.t).toISOString().slice(5, 16)} ${e.n} ${Object.entries(e.p).map(([k, v]) => `${k}=${v}`).join(' ')}`).join('\n');
  return `— Jejak bermain (sejak ${new Date(m.first).toISOString().slice(0, 10)}) —\n${top || '(kosong)'}\n— 25 kejadian terakhir —\n${last}`;
}
export const analyticsEnabledRemote = () => !!firebase();
