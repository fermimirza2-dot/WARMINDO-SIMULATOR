// =====================================================================
// setoran.js — v0.37: cabang yang sudah dibuka tetap berjualan saat game
// ditutup. Setoran menumpuk paling lama SETORAN.maxHours jam.
// =====================================================================
import { SETORAN } from './config.js';
import { totalStars } from './tur.js';

export function setoranRate(e) { return SETORAN.perBranch * e.branch + SETORAN.perStar * Math.min(12, totalStars(e.tour)); }
export function setoranNow(e, now = Date.now()) {
  if (!e.branch) return { money: 0, hours: 0, full: false };
  if (!e.setoranAt || e.setoranAt > now) { e.setoranAt = now; }        // pertama kali / jam HP dimundurkan
  const h = Math.min(SETORAN.maxHours, (now - e.setoranAt) / 3600000);
  return { money: Math.floor(setoranRate(e) * h / 500) * 500, hours: h, full: h >= SETORAN.maxHours };
}
/** Ambil setoran; mult 2 bila menonton iklan. */
export function takeSetoran(e, mult = 1) {
  const m = setoranNow(e).money * mult;
  if (m <= 0) return 0;
  e.money += m; e.setoranAt = Date.now(); e.save();
  return m;
}
