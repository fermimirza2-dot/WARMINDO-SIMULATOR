// =====================================================================
// tutorial.js — Onboarding Hari ke-1 untuk pemain baru (belum ada save).
//
// Memandu melayani 1 pelanggan pertama dengan tangan penunjuk animasi:
//   Kompor → pilih Mie Goreng → ANGKAT di zona hijau → Sajikan → Ambil Uang
// Langkah maju otomatis dengan memeriksa kondisi game tiap frame
// (polling), jadi tidak perlu menyisipkan kode tutorial ke banyak modul.
// Selama tutorial: pelanggan lain, event acak, hujan & QRIS dimatikan.
// =====================================================================
import { TUTORIAL } from './config.js';

const STEPS = [
  { id: 'wait',  text: '👋 Selamat datang! Pelanggan pertamamu sedang jalan ke warung…', target: null,
    done: (g, c) => c && c.state === 'waiting' },
  { id: 'kompor', text: 'Dia pesan <b>Mie Goreng</b>. Tap <b>Kompor</b> untuk mulai merebus.', target: '#btnKompor',
    done: (g) => g.kitchen.mode === 'kompor' || g.kitchen.isBoiling },
  { id: 'pick',  text: 'Pilih <b>Mie Goreng</b>.', target: '[data-b="0"][data-n="goreng"]',
    done: (g) => g.kitchen.isBoiling || !!g.kitchen.tray.noodle },
  { id: 'lift',  text: 'Perhatikan jarum. Tap <b>ANGKAT</b> saat jarum di zona <b class="g">hijau</b>!', target: '[data-lift="0"]',
    done: (g) => !!g.kitchen.tray.noodle },
  { id: 'serve', text: 'Mie siap di nampan. Tap <b>Sajikan</b> ke pelanggan.', target: '#btnSaji', closeSheet: true,
    done: (g, c) => c && c.state !== 'waiting' },
  { id: 'eat',   text: 'Sip! Tunggu dia selesai makan…', target: null,
    done: (g, c) => c && c.state === 'paying' },
  { id: 'money', text: 'Pelanggan bayar. Tap <b>Ambil Uang</b>! 💰', target: '#tutMoney',
    done: (g, c) => !c || c.state === 'pausing' || c.state === 'leaving' },
];

export class Tutorial {
  constructor(game) {
    this.g = game;
    this.active = false;
    this.step = 0;
    this.customer = null;
  }

  /** Mulai tutorial (dipanggil saat hari pertama dibuka & belum ada save). */
  start() {
    const g = this.g;
    this.active = true;
    this.step = 0;
    // tenangkan dunia: tanpa event, hujan, pelanggan lain
    g.events.timer = 1e9;
    g.weather.set('cerah', true); g.weather.timer = 1e9;
    g.customers.spawnTimer = 1e9;
    g.kitchen.boilSlow = TUTORIAL.boilSlow;
    g.customers.forceOrder = { noodle: 'goreng', toppings: [], drink: null };
    g.customers.trySpawn('reguler');
    this.customer = g.customers.list[g.customers.list.length - 1];

    // elemen UI tutorial
    this.hand = document.createElement('div');
    this.hand.className = 'tutHand';
    this.hand.textContent = '👆';
    this.card = document.createElement('div');
    this.card.className = 'tutCard';
    document.getElementById('app').append(this.hand, this.card);
    this.render();
  }

  render() {
    const s = STEPS[this.step];
    this.card.innerHTML = `<small>TUTORIAL · ${this.step + 1}/${STEPS.length}<button type="button" class="tutSkip">Lewati ✕</button></small><p>${s.text}</p>`;
    this.card.querySelector('.tutSkip').onclick = () => this.finish(true);
    this.card.classList.toggle('top', s.id === 'lift' || s.id === 'pick');
    if (s.id === 'money') this.showMoneyButton();
  }

  /** Tombol "Ambil Uang" di atas pelanggan yang sudah bayar. */
  showMoneyButton() {
    const g = this.g, c = this.customer;
    const b = document.createElement('button');
    b.type = 'button'; b.id = 'tutMoney'; b.className = 'tutMoney';
    b.innerHTML = `💰 Ambil Uang<small>${g.priceLabel(c)}</small>`;
    b.onclick = () => {
      b.remove();
      g.collect(c);
      g.customers.finishPay(c);
    };
    document.getElementById('app').appendChild(b);
    this.moneyBtn = b;
  }

  /** Dipanggil tiap frame dari Game.loop(). Murah: 1 getBoundingClientRect. */
  update() {
    if (!this.active) return;
    const g = this.g, s = STEPS[this.step];
    if (s.done(g, this.customer)) {
      this.step++;
      if (this.step >= STEPS.length) { this.finish(false); return; }
      if (STEPS[this.step].closeSheet && g.kitchen.mode) g.kitchen.close();
      this.render();
      return;
    }
    // posisikan tombol uang di atas pelanggan
    if (this.moneyBtn && this.customer) {
      const p = g.screenPos(this.customer.char.group.position, 2.3);
      const half = (this.moneyBtn.offsetWidth || 160) / 2 + 8;
      const x = Math.min(g.w - half, Math.max(half, p.x));   // jangan terpotong tepi layar
      this.moneyBtn.style.transform = `translate(${x.toFixed(0)}px, ${p.y.toFixed(0)}px) translate(-50%, -100%)`;
    }
    // tangan penunjuk mengikuti target
    const el = s.target && document.querySelector(s.target);
    const r = el && el.getBoundingClientRect();
    if (r && r.width > 0 && getComputedStyle(el).visibility !== 'hidden') {
      this.hand.style.display = '';
      this.hand.style.transform = `translate(${(r.left + r.width / 2).toFixed(0)}px, ${(r.top + r.height * 0.6).toFixed(0)}px)`;
    } else {
      this.hand.style.display = 'none';
    }
  }

  finish(skipped) {
    const g = this.g;
    this.active = false;
    this.hand && this.hand.remove();
    this.card && this.card.remove();
    this.moneyBtn && this.moneyBtn.remove();
    g.kitchen.boilSlow = 1;
    g.customers.forceOrder = null;
    if (skipped && this.customer && this.customer.state === 'paying') { g.collect(this.customer); g.customers.finishPay(this.customer); }
    // kembalikan dunia normal
    g.events.timer = 40;
    g.weather.timer = 60;
    g.customers.spawnTimer = 2;
    g.econ.tutorialDone = true;
    g.econ.save();
    if (!skipped) {
      g.ui.shout('Siap Jualan! 🔥');
      g.ui.toast('Tutorial selesai. Warung resmi buka, layani semua pelanggan!', 'good');
    }
  }
}
