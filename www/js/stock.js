// =====================================================================
// stock.js — Stok bahan & "Belanja ke Grosir" (v0.9).
//
//   • Bahan dibeli per pak di grosir sebelum warung buka (lebih murah).
//   • Memasak memakai stok. Stok habis → beli eceran di warung sebelah
//     (lebih mahal), jadi pemain tidak pernah buntu.
//   • Harga grosir naik-turun tiap hari + mini-game tawar-menawar.
//   • Sayur layu: sebagian stok terbuang tiap malam.
// Data stok disimpan di econ.stock (ikut localStorage).
// =====================================================================
import { STOCK, NOODLES, TOPPINGS, SNACKS, TOWN } from './config.js';
import { rp } from './economy.js';
import { haptic } from './haptics.js';

/** Id stok untuk bahan dapur (null = tidak memakai stok, mis. cabai). */
export function stockIdFor(kind, id) {
  if (kind === 'noodle') return id;                       // goreng / kuah
  if (kind === 'topping') return STOCK.items[id] ? id : null;
  if (kind === 'drink') return 'saset';
  if (kind === 'snack') return SNACKS[id].stock;
  return null;
}

export class StockSystem {
  constructor(game) {
    this.g = game;
    this.prices = {};          // pengali harga hari ini per item
    this.warned = new Set();   // item yang sudah diperingatkan hari ini
    this.eceranToast = new Set();
    this.roll();
  }

  get econ() { return this.g.econ; }
  count(id) { return this.econ.stock[id] || 0; }

  /** Item yang bisa dibeli (premium butuh upgrade dulu). */
  items() {
    return Object.entries(STOCK.items).filter(([, it]) => !it.needs || this.econ.owns(it.needs));
  }

  /** Harga grosir per pak hari ini (setelah bonus koleksi). */
  packPrice(id, mult = 1) {
    const it = STOCK.items[id];
    return Math.round(it.unit * it.pack * (this.prices[id] || 1) * this.econ.costMult * mult / 500) * 500;
  }

  /** Harian: acak harga grosir + sayur layu. Dipanggil saat hari baru dimulai. */
  newDay() {
    this.roll();
    this.warned.clear(); this.eceranToast.clear();
    const spoiled = {};
    for (const [id, it] of Object.entries(STOCK.items)) {
      if (!it.spoil || !this.count(id) || this.econ.owns('freezer')) continue;   // v0.19: freezer
      const lost = Math.floor(this.count(id) * it.spoil);
      if (lost) { this.econ.stock[id] -= lost; spoiled[id] = lost; }
    }
    return spoiled;
  }

  roll() {
    const [lo, hi] = STOCK.priceSwing;
    for (const id of Object.keys(STOCK.items)) this.prices[id] = +(lo + Math.random() * (hi - lo)).toFixed(2);
  }

  /**
   * Ambil 1 porsi bahan. Ada stok → gratis (sudah dibayar di grosir).
   * Habis → beli eceran (unitCost × 1,6). @returns 'stock' | 'eceran'
   */
  take(sid, unitCost, label) {
    if (!sid) { this.econ.spend(unitCost); return 'cash'; }
    if (this.count(sid) > 0) {
      this.econ.stock[sid]--;
      const left = this.count(sid);
      if (left <= STOCK.lowWarn && !this.warned.has(sid)) {
        this.warned.add(sid);
        this.g.ui.toast(`📦 Stok ${STOCK.items[sid].name} tinggal ${left}!`, 'warn');
      }
      return 'stock';
    }
    this.econ.spend(Math.round(unitCost * STOCK.eceranMult / 100) * 100);
    if (!this.eceranToast.has(sid)) {
      this.eceranToast.add(sid);
      this.g.ui.toast(`${label || STOCK.items[sid].name} habis! Beli eceran di warung sebelah (lebih mahal)`, 'warn');
    }
    return 'eceran';
  }

  /** Kembalikan 1 porsi ke stok (topping batal dipakai). */
  giveBack(sid) { if (sid) this.econ.stock[sid] = this.count(sid) + 1; }

  /** Perkiraan nilai stok tersisa (harga grosir normal). */
  value() { return Object.entries(this.econ.stock).reduce((t, [id, n]) => t + (STOCK.items[id] ? STOCK.items[id].unit * n : 0), 0); }

  /** Label kecil di tombol bahan dapur. */
  tag(sid, unitCost) {
    if (!sid) return unitCost ? 'modal ' + rp(unitCost) : 'gratis';
    const n = this.count(sid);
    return n > 0 ? `stok ${n}` : `<b class="habis">habis · eceran ${rp(Math.round(unitCost * STOCK.eceranMult / 100) * 100)}</b>`;
  }

  // =================================================================
  // UI Belanja Grosir
  // =================================================================
  /**
   * opts (v0.12, lapak pasar): { title, items:[id], mult, noHaggle, onHaggle, lead, skipLabel }
   * Tanpa opts = grosir pesan-antar dari layar koran (kena ongkir jika mode jelajah aktif).
   */
  open(onDone, opts = {}) {
    const g = this.g;
    const cart = {};
    let discount = 0, haggled = !!opts.noHaggle;
    const mult = opts.mult ?? (g.exploreEnabled ? TOWN.grosirDelivery : 1);
    const pp = (id) => this.packPrice(id, mult);
    const total = () => Object.entries(cart).reduce((t, [id, n]) => t + pp(id) * n, 0);
    const pay = () => Math.round(total() * (1 - discount) / 500) * 500;

    const render = () => {
      const rows = this.items().filter(([id]) => !opts.items || opts.items.includes(id)).map(([id, it]) => {
        const pm = this.prices[id];
        const trend = pm > 1.08 ? '<span class="up">▲ mahal</span>' : pm < 0.93 ? '<span class="down">▼ murah</span>' : '<span>• normal</span>';
        const n = cart[id] || 0, have = this.count(id);
        return `<div class="gRow ${have <= STOCK.lowWarn ? 'low' : ''}">
          <span class="gIc">${it.icon}</span>
          <div class="gTxt"><b>${it.name}</b><small>stok ${have} · ${it.pack} porsi/pak · ${rp(pp(id))} ${trend}${it.spoil && !this.econ.owns('freezer') ? ' · cepat layu' : ''}</small></div>
          <div class="gQty"><button type="button" class="qb" data-m="${id}" ${n ? '' : 'disabled'}>−</button><b>${n}</b><button type="button" class="qb" data-p="${id}">+</button></div>
        </div>`;
      }).join('');
      const t = total(), p = pay();
      g.ui.modal(`
        <h2>${opts.title || '🛒 Belanja ke Grosir'}</h2>
        <p class="lead">Saldo <b>${rp(this.econ.money)}</b>. ${opts.lead || (mult > 1 ? `Grosir pesan-antar (ongkir +${Math.round((mult - 1) * 100)}%). Di pasar lebih murah!` : 'Stok dipakai saat memasak; kalau habis harus beli eceran (+60%).')}</p>
        <div class="grosir">${rows}</div>
        <div class="gTotal"><span>Total ${discount ? `<s>${rp(t)}</s> ` : ''}<b>${rp(p)}</b>${discount ? ` <em>hemat ${Math.round(discount * 100)}%</em>` : ''}</span>
          <button type="button" class="buyBtn" id="gHaggle" ${haggled || !t ? 'disabled' : ''}>🤝 Tawar</button></div>`, [
        { label: t ? `Bayar ${rp(p)}` : 'Selesai belanja', cls: 'primary', onClick: () => checkout() },
        { label: opts.skipLabel || 'Lewati', onClick: () => { g.ui.closeModal(); onDone && onDone(); } },
      ]);
      const mc = g.ui.el.modalCard;
      mc.querySelectorAll('[data-p]').forEach(b => b.onclick = () => {
        const id = b.dataset.p;
        if (pay() + Math.round(pp(id) * (1 - discount)) > this.econ.money) { g.ui.toast('Saldo nggak cukup', 'warn'); return; }
        cart[id] = (cart[id] || 0) + 1; g.sfx.tap(); render();
      });
      mc.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { const id = b.dataset.m; cart[id] = Math.max(0, (cart[id] || 0) - 1); g.sfx.tap(); render(); });
      const hb = mc.querySelector('#gHaggle');
      if (hb) hb.onclick = () => { haggled = true; opts.onHaggle && opts.onHaggle(); this.haggle((d) => { discount = d; render(); }); };
    };

    const checkout = () => {
      const p = pay();
      if (p > this.econ.money) { g.ui.toast('Saldo nggak cukup', 'warn'); return; }
      let packs = 0;
      for (const [id, n] of Object.entries(cart)) {
        if (!n) continue;
        this.econ.stock[id] = this.count(id) + n * STOCK.items[id].pack;
        packs += n;
      }
      if (p) {
        this.econ.spendOther('grosir', p);
        this.econ.bump('grosir');
        g.sfx.cash(); haptic('money');
        g.ui.toast(`📦 ${packs} pak bahan masuk stok`, 'good');
      }
      this.econ.save();
      g.ui.closeModal();
      onDone && onDone();
    };
    render();
  }

  /** Mini-game tawar-menawar: hentikan jarum di zona hijau. */
  /**
   * v0.15: Tawar-menawar = negosiasi (bukan tap timing).
   * Penjual punya batas diskon rahasia & kesabaran 3 kali. Geser slider,
   * ajukan tawaran; kalau kelewatan, penjual memberi tawaran balik yang
   * bisa langsung diambil — atau nekat tawar lagi (risiko ngambek).
   */
  haggle(done) {
    const g = this.g, H = STOCK.haggle;
    const limit = 0.08 + Math.random() * 0.14;           // batas diskon rahasia 8–22%
    let patience = 3, offer = 15, counter = 0, face = '🙂', say = '"Mau nawar berapa, Mas?"', over = false;
    const render = () => {
      g.ui.modal(`
        <h2>🤝 Tawar Harga</h2>
        <div class="hagSeller"><span class="hagFace">${face}</span><p>${say}</p></div>
        <div class="hagRow"><span>Minta diskon</span><b id="hagVal">${offer}%</b></div>
        <input type="range" id="hagSlide" min="1" max="30" step="1" value="${offer}" class="hagSlide">
        <div class="hagPat">Kesabaran penjual: ${'😤'.repeat(3 - patience)}${'🙂'.repeat(patience)}</div>
        <p class="hint2">Makin besar diskon makin hemat — tapi kalau kelewatan, penjual makin kesal. Habis sabar = harga naik ${H.failUp * 100}%.</p>`,
        [{ label: `🗣️ Tawar ${offer}%`, cls: 'primary', onClick: () => propose() },
         ...(counter ? [{ label: `🤝 Deal ${counter}%`, cls: 'okBtn', onClick: () => finish(counter / 100) }] : []),
         { label: 'Nggak jadi nawar', onClick: () => finish(0) }]);
      const sl = g.ui.el.modalCard.querySelector('#hagSlide'), val = g.ui.el.modalCard.querySelector('#hagVal');
      const btn = g.ui.el.modalCard.querySelector('.mBtn.primary');
      sl.oninput = () => { offer = +sl.value; val.textContent = offer + '%'; btn.textContent = `🗣️ Tawar ${offer}%`; };
    };
    const propose = () => {
      if (over) return;
      const o = offer / 100;
      if (o <= limit) {
        g.econ.bump('haggleWin'); g.sfx.good();
        g.ui.toast(o >= 0.15 ? `Jago nawar! Hemat ${offer}% 🎉` : `Deal! Hemat ${offer}%`, 'good');
        return finish(o, true);
      }
      patience--; g.sfx.bad(); haptic('bad');
      const gap = o - limit;
      if (patience <= 0) {
        g.ui.toast('Penjualnya ngambek, harga malah naik 😅', 'warn');
        return finish(-H.failUp, true);
      }
      counter = Math.max(1, Math.floor((limit - Math.random() * 0.03) * 100));
      face = gap < 0.04 ? '😅' : gap < 0.1 ? '😐' : '😠';
      say = gap < 0.04 ? `"Aduh tipis banget untungnya… ${counter}% deh, gimana?"` : gap < 0.1 ? `"Nggak bisa segitu, Mas. Paling ${counter}%."` : `"Waduh, rugi saya! Maksimal ${counter}%, itu udah mentok!"`;
      render();
    };
    const finish = (d, toasted) => {
      if (over) return; over = true;
      if (!toasted && d > 0) { g.sfx.good(); g.ui.toast(`Deal! Hemat ${Math.round(d * 100)}%`, 'good'); }
      setTimeout(() => done(d), 250);
    };
    render();
  }
}

/** Biaya eceran satu porsi untuk ditampilkan (dipakai kitchen). */
export function unitCostOf(kind, id) {
  if (kind === 'noodle') return NOODLES[id].cost;
  if (kind === 'topping') return TOPPINGS[id].cost;
  if (kind === 'snack') return SNACKS[id].cost;
  return 0;
}
