// =====================================================================
// critic.js — BOSS BATTLE mingguan: Kritikus Kuliner Galak.
//
// Hari 7, 14, 21, ... sekitar jam 19.30 datang pelanggan spesial:
//   • kesabaran sangat ketat
//   • memesan 2 hidangan BERUNTUN (hidangan ke-2 dipesan setelah yang
//     pertama habis), keduanya wajib sesuai pesanan & matang Al Dente
// Berhasil → Plakat Penghargaan permanen + bayaran besar + buff
//            "Warung Viral" sisa malam ini + 2 hari penuh berikutnya.
// Gagal    → "review pedas": rating turun.
// =====================================================================
import { CRITIC } from './config.js';
import { orderPrice, availToppings } from './orders.js';
import { rp } from './economy.js';
import { haptic } from './haptics.js';

export class CriticSystem {
  constructor(game) {
    this.g = game;
    this.reset();
  }

  isCriticDay(day = this.g.econ.day) { return day % CRITIC.everyDays === 0; }
  daysUntil(day = this.g.econ.day) { return (CRITIC.everyDays - (day % CRITIC.everyDays)) % CRITIC.everyDays; }

  reset() { this.spawned = false; this.c = null; this.warned = false; }

  /** Pesanan hidangan ke-n: mie berbeda tiap hidangan, 1–2 topping, tanpa minuman. */
  course(n) {
    const type = (n === 1) === (Math.random() < 0.5) ? 'goreng' : 'kuah';
    const pool = availToppings().map(t => t.id).filter(t => t !== 'kuahbanyak');
    const tops = pool.sort(() => Math.random() - 0.5).slice(0, 1 + (Math.random() < 0.5 ? 1 : 0));
    return { noodle: n === 2 && this.firstType ? (this.firstType === 'goreng' ? 'kuah' : 'goreng') : type, toppings: tops, drink: null, label: null, critic: n };
  }

  update() {
    const g = this.g;
    if (this.spawned || !this.isCriticDay() || g.state !== 'playing' || g.tutorial.active) return;
    if (g.clock.hour < CRITIC.arriveHour) return;
    if (!this.warned) {
      this.warned = true;
      g.ui.shout('KRITIKUS DATANG! 🧐', 'purple');
      g.ui.achievement('<img class="porIc" src="assets/ui/por_kritikus.png" alt="">', '⚠️ Kritikus Kuliner', 'Pak Kritikus datang!', '2 hidangan · wajib Al Dente & tepat pesanan');   // v0.28: kartu potret
      g.sfx.alarm(); haptic('bad');
    }
    if (g.customers.freeSeat() < 0) return;            // tunggu ada kursi bersih
    const first = this.course(1);
    this.firstType = first.noodle;
    g.customers.forceOrder = first;
    g.customers.trySpawn('kritikus');
    this.c = g.customers.list[g.customers.list.length - 1];
    this.c.course = 1;
    this.spawned = true;
  }

  /** Dipanggil Game.serve() untuk kritikus: nilai hidangan. */
  onServed(c, tray, score) {
    c.criticOk = score >= 0.95 && !!tray.noodle && tray.noodle.quality === 'pas';
    this.g.ui.toast(c.criticOk ? `📝 Kritikus mencicipi… "Hmm, boleh juga." (${c.course}/${CRITIC.courses})` : '📝 Kritikus mengernyit… ada yang kurang pas', c.criticOk ? 'good' : 'warn');
  }

  /**
   * Dipanggil saat kritikus selesai makan.
   * @returns {'continue'|'done'} continue = lanjut hidangan berikutnya
   */
  onFinishedEating(c) {
    const g = this.g;
    if (!c.criticOk) { this.fail(c, 'Masakan di bawah standar'); return 'done'; }
    if (c.course < CRITIC.courses) {
      // bersihkan piring hidangan pertama, lalu pesan hidangan kedua
      for (const pr of c.props) g.customers.props.release(pr);
      c.props.length = 0;
      c.course += 1;
      c.order = this.course(c.course);
      c.state = 'waiting';
      c.noodleDone = false; c.kokiClaim = false; c.waiterClaim = false;   // v0.10: course baru, Koki boleh masak lagi
      c.patience = c.maxPatience;
      c.char.setAnim('sit'); c.char.setEmote('wait'); c.char.setMood('neutral');
      g.selected = c; g.ui.showOrder(c);
      g.ui.toast(`🧐 Hidangan ke-${c.course}: ${c.order.noodle === 'kuah' ? 'Mie Kuah' : 'Mie Goreng'}. Cepat!`, 'warn');
      g.sfx.bell();
      return 'continue';
    }
    this.win(c);
    return 'done';
  }

  win(c) {
    const g = this.g, e = g.econ;
    const amount = Math.round(orderPrice(c.order) * CRITIC.winPay * e.priceMult / 500) * 500;
    c.payout = { amount, tip: 0, stars: 5, perfect: true };
    e.plaques.push({ day: e.day, branch: e.branch });
    e.viralDays = CRITIC.viralDays;
    g.viralToday = true;
    e.addReview(5); e.addReview(5);
    e.save();
    g.applyUpgrades();                                  // pasang plakat 3D
    g.ui.shout('PLAKAT DIRAIH! 🏆');
    g.ui.achievement('🏆', 'Kritikus terkesan!', 'Plakat Penghargaan', `Bayaran ${rp(amount)} · Warung Viral malam ini + ${CRITIC.viralDays} hari`);
    haptic('achieve');
    g.checkAch();
  }

  fail(c, why) {
    const g = this.g, e = g.econ;
    if (c.criticFailed) return;
    c.criticFailed = true;
    c.payout = { amount: 0, tip: 0, stars: 1, perfect: false };
    e.rating = Math.max(1, e.rating - CRITIC.failRating);
    g.ui.shout('REVIEW PEDAS 🌶️', 'purple');
    g.ui.toast(`🧐 ${why}. Rating −${CRITIC.failRating}`, 'warn');
    g.sfx.bad(); haptic('bad');
  }

  /** Kesabaran kritikus habis. */
  onLeft(c) { this.fail(c, 'Kelamaan! Kritikus pergi'); }
}
