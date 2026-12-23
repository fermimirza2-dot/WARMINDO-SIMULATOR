// =====================================================================
// gfxmode.js — v0.36: pilihan kualitas grafis, dibaca SEBELUM aset dimuat.
// Mode Rendah memakai model HD versi ringan (assets/lite/*): bentuk sama,
// segitiga ±1/3 dan tekstur ±1/4, supaya HP RAM 2–3 GB tidak kehabisan memori.
// =====================================================================
import { GFX } from './config.js';

const KEY = 'warmindo-gfx', MANUAL = 'warmindo-gfx-manual';
const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };

export function savedGfx() {
  const k = get(KEY); if (k && GFX[k]) return k;
  const dpr = window.devicePixelRatio || 1, mem = navigator.deviceMemory || 4, cores = navigator.hardwareConcurrency || 4;   // deviceMemory: 0,25–8 GB (dibulatkan browser)
  if (mem <= 2) return 'rendah';
  return dpr >= 2 && cores >= 8 && mem > 4 ? 'tinggi' : 'sedang';
}
export function markManual() { try { localStorage.setItem(MANUAL, '1'); } catch (e) { /* abaikan */ } }
/** Otomatis menurunkan kualitas hanya bila pemain belum memilih sendiri. (Browser uji otomatis: mati, kecuali __autoGfx.) */
export const autoGfxOn = () => !get(MANUAL) && !window.__noAutoGfx && (!navigator.webdriver || !!window.__autoGfx);
/** Aset yang dipakai sesi ini (ditentukan sekali saat boot). */
export const LITE_AT_BOOT = savedGfx() === 'rendah';
