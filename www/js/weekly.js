// =====================================================================
// weekly.js — v0.19: event mingguan bergilir (tiap hari ke-6, 13, 20, …).
// Memberi alasan menunggu "malam spesial" di tengah game: pelanggan,
// tip, atau harga sedikit naik semalam. Tema berganti tiap minggu.
// =====================================================================
import { WEEKLY } from './config.js';

export class WeeklyEvent {
  constructor(game) { this.g = game; }

  /** Event yang berlaku malam ini (atau null). */
  get today() { return this.forDay(this.g.econ.day); }
  forDay(day) {
    if (day < WEEKLY.firstDay || day % WEEKLY.every !== WEEKLY.every - 1) return null;
    const list = WEEKLY.themes;
    return list[Math.floor(day / WEEKLY.every) % list.length];
  }
  /** Hari menuju event berikutnya (0 = malam ini). */
  daysUntil(day = this.g.econ.day) {
    for (let k = 0; k < WEEKLY.every + WEEKLY.firstDay; k++) if (this.forDay(day + k)) return k;
    return -1;
  }
  get spawnMult() { const t = this.today; return t && this.g.playing ? (t.spawn || 1) : 1; }
  get tipMult() { const t = this.today; return t ? (t.tip || 1) : 1; }
  get priceMult() { const t = this.today; return t ? (t.price || 1) : 1; }
  weight(id) { const t = this.today; return t && t.weights && t.weights[id] ? t.weights[id] : 1; }

  newsLine() {
    const k = this.daysUntil();
    if (k < 0) return '';
    const t = this.forDay(this.g.econ.day + k);
    if (k === 0) return `<div class="newsItem hot">${t.icon} <b>Malam ini ${t.name}!</b> ${t.desc}</div>`;
    return `<div class="newsItem">${t.icon} ${t.name} ${k} hari lagi.</div>`;
  }
}
