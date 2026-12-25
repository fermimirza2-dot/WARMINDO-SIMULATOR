// =====================================================================
// simpan.js — v0.39: salinan simpanan di penyimpanan asli Android.
// localStorage milik WebView tidak ikut cadangan Android dengan andal,
// jadi simpanan disalin ke SharedPreferences (plugin Preferences). File
// itulah satu-satunya yang diizinkan ikut Cadangan Google
// (res/xml/cadangan*.xml). Saat game dipasang ulang / pindah HP dan
// localStorage masih kosong, simpanan diambil dari sana.
// Di browser modul ini tidak melakukan apa-apa.
// =====================================================================
import { ECONOMY } from './config.js';

const KEY = ECONOMY.saveKey;
let timer = 0, last = null;
const pref = () => { const C = window.Capacitor; return (C && C.Plugins && C.Plugins.Preferences) || null; };
export const nativeBackup = () => !!pref();

function push() {
  timer = 0; const P = pref(); if (!P || last === null) return Promise.resolve(false);
  const value = last; last = null;
  return Promise.resolve(P.set({ key: KEY, value })).then(() => true, () => false);
}
/** Dipanggil tiap econ.save(); ditulis paling sering 1× per 1,5 detik. */
export function mirror(raw) { if (!pref()) return; last = raw; if (!timer) timer = setTimeout(push, 1500); }
/** Tulis sekarang juga (aplikasi ke latar belakang). */
export function flush() { if (timer) clearTimeout(timer); return push(); }
/** Pemain memilih "Mulai dari awal": salinan ikut dihapus agar tidak kembali sendiri. */
export function forget() { if (timer) clearTimeout(timer); timer = 0; last = null; const P = pref(); if (P) Promise.resolve(P.remove({ key: KEY })).catch(() => {}); }

/** Sebelum game dibuat: pulihkan bila localStorage kosong. true = dipulihkan. */
export async function restoreIfEmpty(wait = 2000) {
  const P = pref(); if (!P) return false;
  try {
    const here = localStorage.getItem(KEY);
    if (here) { mirror(here); return false; }
    const r = await Promise.race([P.get({ key: KEY }), new Promise(res => setTimeout(() => res(null), wait))]);
    const raw = r && r.value; if (!raw) return false;
    const d = JSON.parse(raw);
    if (!d || typeof d.day !== 'number' || typeof d.money !== 'number') return false;
    localStorage.setItem(KEY, raw); window.__pulih = d.day;
    return true;
  } catch { return false; }
}
