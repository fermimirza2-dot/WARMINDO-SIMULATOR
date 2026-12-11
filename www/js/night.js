// =====================================================================
// night.js — Kejadian malam baru (v0.9):
//   • Ngutang  : pelanggan minta dicatat di Buku Bon, dibayar (atau raib) nanti
//   • Mati lampu: warung gelap, pelanggan gelisah → nyalakan lilin / tarik genset
//   • Razia trotoar: rapikan lapak sebelum petugas lewat, atau kena denda
// Penjadwalan mati lampu & razia ditangani EventManager (events.js).
// =====================================================================
import { NIGHT, UNLOCK } from './config.js';
import { rp } from './economy.js';
import { haptic } from './haptics.js';

const BON_NAMES = ['Dimas', 'Rara', 'Bayu', 'Putri', 'Fajar', 'Sinta', 'Ucup', 'Wulan', 'Gilang', 'Tiara'];
const RAZIA_ITEMS = ['🪑', '🪑', '🪑', '⛱️', '📦', '🧺', '🪧'];

export class NightEvents {
  constructor(game) {
    this.g = game;
    this.el = document.getElementById('blackout');
    this.reset();
  }

  reset() {
    if (this.g.ui && this.g.ui.el.eventCard) this.g.ui.el.eventCard.classList.remove('razia', 'stack');
    this.blackout = 0;        // sisa detik mati lampu (0 = normal)
    this.candle = false;
    this.pulls = 0;
    this.razia = null;        // { t, left:[...] }
    this.quiet = 0;           // detik tanpa pelanggan baru (petugas lewat)
    this.raziaToday = false;
    this.blackoutToday = false;
    this.setDark(0);
  }

  get busy() { return this.blackout > 0 || !!this.razia; }
  /** Pengali laju kesal pelanggan. */
  get drainMult() { return this.blackout > 0 ? (this.candle ? NIGHT.candleDrain : NIGHT.blackoutDrain) : 1; }
  /** Pengali datangnya pelanggan. */
  get spawnMult() { return this.quiet > 0 ? 0 : this.blackout > 0 ? 0.5 : 1; }
  /** Kecerahan lampu warung (dipakai loop lampu bohlam). */
  get lightK() { return this.blackout > 0 ? (this.candle ? 0.35 : 0.05) : 1; }

  setDark(level) {
    if (!this.el) return;
    this.el.style.opacity = level;
    this.el.classList.toggle('on', level > 0);
    this.el.classList.toggle('candle', this.candle && level > 0);
  }

  update(dt) {
    if (this.quiet > 0) this.quiet = Math.max(0, this.quiet - dt);
    if (this.blackout > 0) {
      this.blackout -= dt;
      if (this.blackout <= 0) this.lightsOn('⚡ Listrik PLN nyala lagi!');
    }
    if (this.razia) this.updateRazia(dt);
  }

  // =================================================================
  // NGUTANG / BUKU BON
  // =================================================================
  /** Dipanggil Game.onPay: true jika pelanggan ini minta ngutang (modal dibuka). */
  maybeBon(c, done) {
    if (this.g.econ.day < UNLOCK.bon) return false;
    const g = this.g;
    if (c.type === 'kritikus' || c.type === 'misterius' || !c.payout || !c.payout.amount) return false;
    const p = c.type === 'mahasiswa' ? NIGHT.bonChance.mahasiswa : NIGHT.bonChance.other;
    if (Math.random() >= p) return false;
    const name = BON_NAMES[Math.floor(Math.random() * BON_NAMES.length)];
    const amount = c.payout.amount;
    const prev = g.state;
    g.state = 'qris';          // jeda game seperti cek QRIS
    g.sfx.stopBoil();
    const finish = (kind) => {
      g.ui.closeModal();
      g.state = prev; g.last = performance.now();
      if (g.kitchen.isBoiling && !g.kitchen.gasOut) g.sfx.startBoil();
      if (kind === 'bon') {
        g.econ.bon.push({ name, amount, day: g.econ.day });
        g.econ.stats.bonNew += amount;
        c.payout.amount = 0; c.payout.tip = 0;
        c.payout.stars = Math.max(c.payout.stars, 4);   // senang dipercaya
        g.ui.floatAt(c.char.group.position.clone().setY(2.2), `📒 Bon ${rp(amount)}`, 'tip', g.camera, g.w, g.h);
        g.ui.toast(`📒 Bon ${name} dicatat. "Makasih Bang, besok dibayar!"`, 'good');
        g.econ.save();
      } else {
        c.payout.amount = Math.round(amount * NIGHT.bonRefusePay / 500) * 500;
        c.payout.tip = 0;
        c.payout.stars = Math.max(1, c.payout.stars - 1);
        g.ui.toast(`${name} ngorek receh, cuma bisa bayar ${rp(c.payout.amount)}…`, 'warn');
      }
      done();
    };
    const owed = g.econ.bon.reduce((t, b) => t + b.amount, 0);
    g.ui.modal(`
      <div class="bonCard"><span class="bonIc">🙏</span>
        <h2>"Bang, ngutang dulu ya…"</h2>
        <p class="lead"><b>${name}</b> (Meja ${c.seat + 1}) lupa bawa dompet. Tagihan <b>${rp(amount)}</b>.</p>
        <p class="hint2">${g.econ.bon.length ? `📒 Buku Bon sekarang: ${g.econ.bon.length} orang · ${rp(owed)}. ` : ''}Bon biasanya dibayar besok-besok (kadang ditambah uang terima kasih), tapi bisa juga raib.</p></div>`, [
      { label: '📒 Catat di Buku Bon', cls: 'okBtn', onClick: () => finish('bon') },
      { label: '✋ Tolak', cls: 'primary', onClick: () => finish('tolak') },
    ], true);
    haptic('press');
    return true;
  }

  /** Pagi hari: bon ditagih. @returns baris berita HTML */
  collectBon() {
    const g = this.g, e = g.econ, lines = [];
    const keep = [];
    for (const b of e.bon) {
      const age = e.day - b.day;
      if (age < 1) { keep.push(b); continue; }
      const r = Math.random();
      if (r < NIGHT.bonRepay) {
        const pay = Math.round(b.amount * (1 + (Math.random() < 0.5 ? NIGHT.bonThanks : 0)) / 500) * 500;
        e.earn(pay, 0);
        e.stats.bonPaid += pay; e.bump('bonPaid');
        lines.push(`<div class="newsItem good">📒 <b>${b.name}</b> bayar bon ${rp(pay)}${pay > b.amount ? ' (plus uang terima kasih!)' : ''}</div>`);
      } else if (r < NIGHT.bonRepay + NIGHT.bonRunAway || age >= NIGHT.bonMaxDays) {
        lines.push(`<div class="newsItem bad">📒 Bon <b>${b.name}</b> ${rp(b.amount)} raib. Nomornya nggak aktif…</div>`);
      } else keep.push(b);
    }
    e.bon = keep;
    if (keep.length) lines.push(`<div class="newsItem">📒 Masih ada ${keep.length} bon belum dibayar (${rp(keep.reduce((t, b) => t + b.amount, 0))}).</div>`);
    return lines.join('');
  }

  // =================================================================
  // MATI LAMPU
  // =================================================================
  triggerBlackout() {
    const g = this.g;
    this.blackoutToday = true;
    this.blackout = NIGHT.blackoutTime;
    this.candle = false; this.pulls = 0;
    this.setDark(0.72);
    g.sfx.hiss(); g.sfx.alarm(); haptic('bad');
    g.ui.toast('💡 Mati lampu! Pelanggan gelisah', 'warn');
    this.renderBlackoutCard();
  }

  renderBlackoutCard() {
    const g = this.g, btns = [];
    if (!this.candle) btns.push({ label: `🕯️ Lilin ${rp(NIGHT.candleCost)}`, onClick: () => this.lightCandle() });
    if (g.econ.owns('genset')) btns.push({ label: `⚡ Tarik Genset ${this.pulls}/${NIGHT.gensetPulls}`, onClick: () => this.pullGenset() });
    g.ui.el.eventCard.classList.add('stack');
    g.ui.showEventCard(`<b>💡 Mati lampu!</b><span>${this.candle ? 'Lilin menyala, lumayan terang. ' : 'Gelap gulita, pelanggan cepat kesal. '}${g.econ.owns('genset') ? 'Tarik tali genset!' : 'Beli Genset Mini di Toko untuk lain kali.'}</span>`, btns);
  }

  lightCandle() {
    const g = this.g;
    if (this.candle || this.blackout <= 0) return;
    g.econ.spendOther('lilin', NIGHT.candleCost);
    this.candle = true;
    this.blackout = Math.min(this.blackout, NIGHT.candleTime);   // lilin sambil tunggu PLN
    this.setDark(0.42);
    g.sfx.pop();
    g.ui.toast('🕯️ Lilin menyala. Romantis juga…', 'good');
    this.renderBlackoutCard();
  }

  pullGenset() {
    const g = this.g;
    if (this.blackout <= 0) return;
    this.pulls++;
    g.sfx.ratchet(); haptic('press');
    if (this.pulls >= NIGHT.gensetPulls) { g.econ.bump('genset'); this.lightsOn('⚡ Brrrm! Genset nyala, warung terang lagi'); g.sfx.fwoosh(); return; }
    this.renderBlackoutCard();
  }

  lightsOn(msg) {
    this.blackout = 0; this.candle = false; this.pulls = 0;
    this.setDark(0);
    this.g.ui.hideEventCard();
    this.g.ui.el.eventCard.classList.remove('stack');
    this.g.sfx.good();
    this.g.ui.toast(msg, 'good');
  }

  // =================================================================
  // RAZIA TROTOAR
  // =================================================================
  triggerRazia() {
    const g = this.g;
    this.raziaToday = true;
    this.razia = { t: NIGHT.raziaWarn, left: RAZIA_ITEMS.map((ic, i) => ({ ic, i })) };
    g.sfx.alarm(); haptic('bad');
    g.ui.toast('🚓 Ada razia trotoar! Rapikan lapak!', 'warn');
    this.renderRazia();
  }

  renderRazia() {
    const r = this.razia;
    this.g.ui.showEventCard(
      `<b>🚓 Razia dalam <span id="rzT">${Math.ceil(r.t)}</span> detik!</b><span>Tap semua barang yang makan trotoar (${RAZIA_ITEMS.length - r.left.length}/${RAZIA_ITEMS.length})</span>`,
      r.left.map(it => ({ label: it.ic, onClick: () => this.tidy(it.i) })));
    const card = this.g.ui.el.eventCard;
    card.classList.add('razia', 'stack');
  }

  tidy(i) {
    const r = this.razia;
    if (!r) return;
    r.left = r.left.filter(it => it.i !== i);
    this.g.sfx.pop(); haptic('press');
    if (!r.left.length) { this.endRazia(true); return; }
    this.renderRazia();
  }

  updateRazia(dt) {
    const r = this.razia;
    r.t -= dt;
    const el = document.getElementById('rzT');
    if (el) { const v = String(Math.max(0, Math.ceil(r.t))); if (el.textContent !== v) el.textContent = v; }
    if (r.t <= 0) this.endRazia(false);
  }

  endRazia(ok) {
    const g = this.g;
    this.razia = null;
    g.ui.el.eventCard.classList.remove('razia', 'stack');
    g.ui.hideEventCard();
    this.quiet = NIGHT.raziaQuiet;
    if (ok) {
      g.econ.bump('raziaOk');
      g.econ.addReview(4.5);
      g.sfx.good();
      g.ui.toast('👮 Petugas lewat… lapak rapi, aman! 👍', 'good');
    } else {
      g.econ.spendOther('denda', NIGHT.raziaFine);
      g.sfx.bad(); haptic('bad');
      g.ui.toast(`👮 Kena tegur! Denda ${rp(NIGHT.raziaFine)}`, 'warn');
    }
  }
}
