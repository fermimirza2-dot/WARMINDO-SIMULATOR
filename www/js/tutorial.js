// =====================================================================
// tutorial.js — Malam pertama pemain baru (v0.38: 2 pelanggan).
//
//   Pelanggan 1: Mie Goreng polos  → Kompor, ANGKAT, Sajikan, Ambil Uang
//   Pelanggan 2: + Telor & Es Teh  → Racik, Minum, Sajikan
//
// Langkah maju otomatis dengan memeriksa kondisi game tiap frame (polling).
// Selama tutorial: pelanggan lain, event acak, hujan & QRIS dimatikan, dan
// mie tidak bisa gagal: ANGKAT di luar zona hijau hanya diberi tahu.
// =====================================================================
import { TUTORIAL } from './config.js';

const el = (q) => document.querySelector(q);
const lift = { done: (g) => !!g.kitchen.tray.noodle };
const STEPS = [
  { id: 'wait', text: '👋 Pelanggan pertamamu sedang jalan ke warung…', done: (g, c) => c && c.state === 'waiting' },
  { id: 'kompor', text: 'Dia pesan <b>Mie Goreng</b>. Tekan <b>Kompor</b>.', target: '#btnKompor', done: (g) => g.kitchen.mode === 'kompor' || g.kitchen.isBoiling },
  { id: 'pick', text: 'Pilih <b>Mie Goreng</b>.', target: '[data-b="0"][data-n="goreng"]', done: (g) => g.kitchen.isBoiling || !!g.kitchen.tray.noodle },
  { id: 'lift', text: 'Tunggu jarum masuk zona <b class="g">hijau</b>, lalu tekan <b>ANGKAT</b>!', target: '[data-lift="0"]', ...lift },
  { id: 'serve', text: 'Mie siap! Tekan <b>Sajikan</b>.', target: '#btnSaji', closeSheet: true, done: (g, c) => c && c.state !== 'waiting' },
  { id: 'eat', text: 'Sip! Tunggu dia selesai makan…', done: (g, c) => c && c.state === 'paying' },
  { id: 'money', text: 'Tekan <b>Ambil Uang</b>! 💰', target: '#tutMoney', done: (g, c) => !c || c.state === 'pausing' || c.state === 'leaving' },
  { id: 'wait2', text: 'Pelanggan kedua pesan lebih lengkap: mie + <b>telor</b> + <b>es teh</b>.', enter: (t) => t.spawn({ noodle: 'goreng', toppings: ['telur'], drink: 'esteh' }), done: (g, c) => c && c.state === 'waiting' },
  { id: 'kompor2', text: 'Rebus <b>Mie Goreng</b> dulu.', target: () => el('[data-b="0"][data-n="goreng"]') || el('#btnKompor'), done: (g) => g.kitchen.isBoiling || !!g.kitchen.tray.noodle },
  { id: 'lift2', text: '<b>ANGKAT</b> di zona <b class="g">hijau</b>.', target: '[data-lift="0"]', ...lift },
  { id: 'racik', text: 'Tambah topping: tekan <b>⚡ Racik Sesuai Pesanan</b>.', target: () => el('[data-act="auto"]') || el('[data-t="telur"]') || el('#btnRacik'), done: (g) => g.kitchen.tray.toppings.has('telur') },
  { id: 'minum', text: 'Seduh <b>Es Teh</b>, lalu <b>ADUK</b>.', target: () => el('#btnAduk') || el('[data-d="esteh"]') || el('#btnMinum'), done: (g) => !!g.kitchen.tray.drink },
  { id: 'serve2', text: 'Lengkap! Tekan <b>Sajikan</b>.', target: '#btnSaji', closeSheet: true, done: (g, c) => c && c.state !== 'waiting' },
];

export class Tutorial {
  constructor(game) { this.g = game; this.active = false; this.step = 0; this.customer = null; }
  get stepId() { return this.active ? STEPS[this.step].id : null; }
  get targetEl() { const t = this.active && STEPS[this.step].target; return !t ? null : typeof t === 'function' ? t() : el(t); }

  /** Mulai tutorial (malam pertama, belum pernah melayani). */
  start() {
    const g = this.g;
    this.active = true; this.step = 0;
    g.events.timer = 1e9;
    g.weather.set('cerah', true); g.weather.timer = 1e9;
    g.customers.spawnTimer = 1e9;
    g.kitchen.boilSlow = TUTORIAL.boilSlow;
    // mie tidak bisa gagal selama belajar
    g.kitchen.liftGuard = (st) => { if (st === 'mentah') { g.ui.toast('Sabar… tunggu jarum masuk zona hijau 👀', 'warn'); return false; } return true; };
    g.kitchen.hold = true;      // jarum berhenti di ujung zona hijau
    this.spawn({ noodle: 'goreng', toppings: [], drink: null });

    this.hand = document.createElement('div'); this.hand.className = 'tutHand'; this.hand.textContent = '👆';
    this.card = document.createElement('div'); this.card.className = 'tutCard';
    document.getElementById('app').append(this.hand, this.card);
    document.body.classList.add('tut');
    this.render();
  }
  spawn(order) {
    const g = this.g;
    if (g.customers.dirtySeats().length) g.customers.dirtySeats().forEach(i => g.customers.cleanSeat(i));
    g.customers.forceOrder = order; g.customers.trySpawn('reguler');
    this.customer = g.customers.list[g.customers.list.length - 1];
  }

  render() {
    const s = STEPS[this.step];
    this.card.innerHTML = `<small>BELAJAR · ${this.step + 1}/${STEPS.length}<button type="button" class="tutSkip">Lewati ✕</button></small><p>${s.text}</p>`;
    this.card.querySelector('.tutSkip').onclick = () => this.finish(true);
    this.card.classList.toggle('top', ['lift', 'pick', 'kompor2', 'lift2', 'racik', 'minum'].includes(s.id));
    if (s.id === 'money') this.showMoneyButton();
  }

  /** Tombol "Ambil Uang" di atas pelanggan yang sudah bayar. */
  showMoneyButton() {
    const g = this.g, c = this.customer, b = document.createElement('button');
    b.type = 'button'; b.id = 'tutMoney'; b.className = 'tutMoney';
    b.innerHTML = `💰 Ambil Uang<small>${g.priceLabel(c)}</small>`;
    b.onclick = () => { b.remove(); g.collect(c); g.customers.finishPay(c); };
    document.getElementById('app').appendChild(b);
    this.moneyBtn = b;
  }

  /** Dipanggil tiap frame dari Game.loop(). Murah: 1 getBoundingClientRect. */
  update() {
    if (!this.active) return;
    const g = this.g, s = STEPS[this.step], c = this.customer;
    if (c && c.maxPatience) c.patience = c.maxPatience;     // tidak ada yang marah saat belajar
    if (s.done(g, c)) {
      this.step++;
      if (this.step >= STEPS.length) { this.finish(false); return; }
      const n = STEPS[this.step];
      if (n.closeSheet && g.kitchen.mode) g.kitchen.close();
      if (n.enter) n.enter(this);
      g.sfx.tap(); this.render();
      return;
    }
    if (this.moneyBtn && c) {
      const p = g.screenPos(c.char.group.position, 2.3), half = (this.moneyBtn.offsetWidth || 160) / 2 + 8;
      const x = Math.min(g.w - half, Math.max(half, p.x));   // jangan terpotong tepi layar
      this.moneyBtn.style.transform = `translate(${x.toFixed(0)}px, ${p.y.toFixed(0)}px) translate(-50%, -100%)`;
    }
    const t = this.targetEl, r = t && t.getBoundingClientRect();
    if (r && r.width > 0 && getComputedStyle(t).visibility !== 'hidden') {
      this.hand.style.display = '';
      this.hand.style.transform = `translate(${(r.left + r.width / 2).toFixed(0)}px, ${(r.top + r.height * 0.6).toFixed(0)}px)`;
    } else this.hand.style.display = 'none';
  }

  finish(skipped) {
    const g = this.g, id = STEPS[Math.min(this.step, STEPS.length - 1)].id;
    this.active = false;
    [this.hand, this.card, this.moneyBtn].forEach(x => x && x.remove());
    document.body.classList.remove('tut');
    g.kitchen.boilSlow = 1; g.kitchen.liftGuard = null; g.kitchen.hold = false;
    g.customers.forceOrder = null;
    if (skipped && this.customer && this.customer.state === 'paying') { g.collect(this.customer); g.customers.finishPay(this.customer); }
    g.events.timer = 40; g.weather.timer = g.econ.day === 1 ? 1e9 : 60;   // malam pertama selalu cerah
    g.customers.spawnTimer = 2;
    g.econ.tutorialDone = true; g.econ.save();
    g.trackTut && g.trackTut(skipped ? id : 'selesai');
    if (!skipped) { g.ui.shout('Siap Jualan! 🔥'); g.fx && g.fx.confetti(40); g.ui.toast('Mantap! Sekarang layani pelanggan sebanyak-banyaknya', 'good'); }
  }
}
