// =====================================================================
// nobar.js — Event "Nobar Timnas": tiap 5 hari, jam 21.00–01.00.
//   • TV menyala (kalau belum punya TV, warung pinjam TV tetangga)
//   • Pelanggan datang 2x lipat
//   • Tiap belasan detik: "GOOOL!" → semua pelanggan yang sedang makan
//     langsung kasih bonus tip
// =====================================================================
import { NOBAR } from './config.js';
import { rp } from './economy.js';
import { haptic } from './haptics.js';

export class NobarSystem {
  constructor(game) {
    this.g = game;
    this.active = false;
    this.goalT = 0;
    this.score = [0, 0];
  }

  /** Apakah hari ini jadwal nobar? */
  isNobarDay(day = this.g.econ.day) { return day % NOBAR.everyDays === 0; }

  /** Hari nobar berikutnya (untuk berita pagi). */
  daysUntil(day = this.g.econ.day) { return (NOBAR.everyDays - (day % NOBAR.everyDays)) % NOBAR.everyDays; }

  get spawnMult() { return this.active ? NOBAR.spawnMult : 1; }

  reset() {
    if (this.active) this.stop(true);
    this.score = [0, 0];
  }

  update(dt) {
    const g = this.g, h = g.clock.hour;
    const shouldRun = this.isNobarDay() && h >= NOBAR.fromHour && h < NOBAR.toHour && g.state === 'playing';
    if (shouldRun && !this.active) this.start();
    else if (!shouldRun && this.active && g.state !== 'qris' && g.state !== 'shop') this.stop();
    if (!this.active) return;

    this.goalT -= dt;
    if (this.goalT <= 0) {
      this.goalT = NOBAR.goalEvery[0] + Math.random() * (NOBAR.goalEvery[1] - NOBAR.goalEvery[0]);
      this.goal();
    }
  }

  start() {
    const g = this.g;
    this.active = true;
    this.goalT = 8;
    this.score = [0, 0];
    g.facilities.setTV();
    g.facilities.setTVVisible(true);
    g.facilities.setTVMode('timnas', this.score);
    g.facilities.setBunting(true);
    g.ui.shout('NOBAR TIMNAS! ⚽');
    g.ui.toast(g.econ.owns('tv') ? '📺 Kick-off! Warung penuh penonton' : '📺 Pinjam TV tetangga buat nobar. Kick-off!', 'good');
    g.sfx.cheer();
  }

  stop(silent = false) {
    const g = this.g;
    this.active = false;
    g.facilities.setTVMode('liga');
    g.facilities.setTVVisible(g.econ.owns('tv'));
    g.facilities.setBunting(false);
    if (!silent) g.ui.toast(`🏁 Peluit panjang! Skor akhir ${this.score[0]}-${this.score[1]}`, this.score[0] >= this.score[1] ? 'good' : 'warn');
  }

  /** Gol! Timnas lebih sering cetak gol, penonton kasih tip. */
  goal() {
    const g = this.g;
    const timnas = Math.random() < 0.75;
    this.score[timnas ? 0 : 1]++;
    g.facilities.setTVMode('timnas', this.score, true);
    if (!timnas) { g.ui.toast('😱 Kebobolan… penonton lemas', 'warn'); g.sfx.bad(); return; }

    g.econ.bump('goals');
    g.ui.shout('GOOOL!!! ⚽');
    g.sfx.cheer();
    let total = 0;
    for (const c of g.customers.list) {
      if (c.state !== 'eating') continue;
      const tip = Math.round((NOBAR.goalTip[0] + Math.random() * (NOBAR.goalTip[1] - NOBAR.goalTip[0])) / 500) * 500;
      g.econ.earn(0, tip);
      total += tip;
      c.char.setEmote('love');
      g.ui.floatAt(c.char.group.position.clone().setY(2.3), `Tip gol +${rp(tip)}`, 'tip', g.camera, g.w, g.h);
    }
    if (total) { g.sfx.cash(); haptic('money'); g.ui.toast(`Penonton girang! Bonus tip ${rp(total)}`, 'good'); }
    g.checkAch();
  }
}
