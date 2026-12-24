// =====================================================================
// clock.js — Jam shift malam 18.00 → 03.00 WIB.
// Waktu game disimpan sebagai "jam desimal" (18.5 = 18.30, 25 = 01.00).
// =====================================================================
import { TIME } from './config.js';

export class GameClock {
  constructor() { this.reset(); }

  reset() { this.hour = TIME.startHour; this.closed = false; this.rate = 1; }

  /** Kecepatan: berapa jam game per detik nyata. */
  get speed() { return (TIME.endHour - TIME.startHour) / TIME.realSecondsPerShift; }

  update(dt) {
    if (this.closed) return;
    this.hour += dt * this.speed * this.rate;
    if (this.hour >= TIME.endHour) { this.hour = TIME.endHour; this.closed = true; }
  }

  /** Masih boleh ada pelanggan baru? */
  get acceptingCustomers() { return this.hour < TIME.lastCustomerHour; }

  /** Progres shift 0..1 (untuk bar di HUD). */
  get progress() { return (this.hour - TIME.startHour) / (TIME.endHour - TIME.startHour); }

  /** Format "HH.MM" dibulatkan per 5 menit. */
  get label() {
    const h = Math.floor(this.hour) % 24;
    const m = Math.floor((this.hour % 1) * 60 / 5) * 5;
    return `${String(h).padStart(2, '0')}.${String(m).padStart(2, '0')}`;
  }
}
