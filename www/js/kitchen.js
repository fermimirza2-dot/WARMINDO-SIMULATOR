// =====================================================================
// kitchen.js — Dapur interaktif (overlay bottom-sheet):
//   • Kompor  : 1–3 tungku (upgrade). Tiap tungku punya bar timing
//               sendiri (kuning/hijau/merah) dan tombol ANGKAT.
//   • Racik   : toggle topping (menu premium muncul setelah dibeli)
//   • Minum   : pilih saset → tap ADUK beberapa kali
//
// Alur mangkuk:
//   tungku → ANGKAT → masuk NAMPAN (jika kosong) atau ke antrean
//   "mangkuk siap". Setelah disajikan, mangkuk siap berikutnya otomatis
//   naik ke nampan. Tap chip mangkuk siap untuk menukarnya ke nampan.
// =====================================================================
import { ico } from './icons.js';
import { NOODLES, TOPPINGS, DRINKS, BOIL, STIR_TAPS, EVENTS, SNACKS, SNACK_COOK } from './config.js';
import { emptyTray, availToppings, availDrinks, effectiveOrder, availSnacks } from './orders.js';
import { stockIdFor } from './stock.js';
import { rp } from './economy.js';
import { haptic } from './haptics.js';
import { SACHETS, mixResult, market } from './recipes.js';

export class Kitchen {
  /**
   * @param {object} deps { ui, sfx, econ, steams[], getSelected(), onTrayChange(), onCooking(bool), setFlame(bool) }
   */
  constructor(deps) {
    Object.assign(this, deps);
    this.tray = emptyTray();
    this.ready = [];         // mangkuk mie siap yang belum di nampan: { noodle, toppings:Set }
    this.kokiBowls = [];     // v0.10: masakan Koki per pelanggan: { c, noodle, toppings:Set }
    this.burners = [this.newBurner()];
    this.mode = null;        // 'kompor' | 'racik' | 'minum' | null
    this.stir = null;        // { id, taps }
    this.gasOut = false;     // event "Gas 3kg Habis"
    this.gasTurns = 0;
    this.snack = null;       // v0.9: camilan yang sedang dimasak { id, cook, phase, t, q1, taps }
    // this.stock (StockSystem) diisi Game
  }

  /** Ambil bahan dari stok (atau eceran jika habis). Tanpa stok sistem: bayar tunai. */
  takeIng(kind, id, cost) {
    if (!this.stock) { this.econ.spend(cost); return; }
    const label = kind === 'noodle' ? NOODLES[id].name : kind === 'topping' ? TOPPINGS[id].name : kind === 'snack' ? SNACKS[id].name : null;
    this.stock.take(stockIdFor(kind, id), cost, label);
  }
  ingTag(kind, id, cost) { return this.stock ? this.stock.tag(stockIdFor(kind, id), cost) : (cost ? 'modal ' + rp(cost) : 'gratis'); }

  newBurner() { return { busy: false, type: null, t: 0 }; }

  /** Sesuaikan jumlah tungku dengan upgrade (dipanggil Game). */
  setBurnerCount(n) {
    while (this.burners.length < n) this.burners.push(this.newBurner());
    if (this.burners.length > n) this.burners.length = n;   // reset level kompor saat buka cabang
  }

  get isBoiling() { return this.burners.some(b => b.busy); }

  /** Pesanan pelanggan terpilih (untuk menandai bahan yang diminta). */
  wanted() {
    return effectiveOrder(this.getSelected());
  }

  open(mode) {
    this.mode = mode;
    this.sfx.tap();
    if (mode === 'kompor') this.gasOut ? this.renderGas() : this.renderKompor();
    else if (mode === 'racik') this.renderRacik();
    else if (mode === 'minum') this.renderMinum();
    else if (mode === 'camilan') this.renderCamilan();
    this.onCooking(true);
  }

  close() {
    if (this.playerBoiling && !this.gasOut) this.ui.toast('Mie masih direbus, jangan sampai lembek!', 'warn');
    else if (this.snack) this.ui.toast('Camilan masih di api, jangan sampai gosong!', 'warn');
    this.mode = null;
    this.stir = null;
    this.ui.closeSheet();
    this.onCooking(this.isBoiling || !!this.snack);
  }

  // =================================================================
  // KOMPOR (multi-tungku)
  // =================================================================
  /** Zona hijau (Al Dente). Bonus koleksi "Taplak Kotak-kotak" melebarkan zona. */
  zone() { return { greenStart: BOIL.greenStart, greenEnd: Math.min(0.9, BOIL.greenEnd + (this.greenBonus || 0)) }; }

  renderKompor() {
    const want = this.wanted();
    const z = this.zone();
    const slots = this.burners.map((b, i) => {
      const head = this.burners.length > 1 ? `<div class="bHead">Tungku ${i + 1}</div>` : '';
      if (b.busy && b.koki) {   // tungku sedang dipakai Mbak Koki
        const who = b.koki.online ? `Online ${b.koki.name}` : `Meja ${b.koki.seat + 1}`;
        return `<div class="burner busy koki">${head}
          <div class="bRow"><div class="boil"><div class="zones">
            <span class="zy" style="width:${z.greenStart * 100}%">Mentah</span>
            <span class="zg" style="width:${(z.greenEnd - z.greenStart) * 100}%">Pas!</span>
            <span class="zr" style="width:${(1 - z.greenEnd) * 100}%">Lembek</span></div>
            <div class="needle" id="needle${i}" style="left:${Math.min(100, b.t * 100)}%"></div></div>
          <div class="kokiTag">👩‍🍳 Koki<br><small>${who}</small></div></div></div>`;
      }
      if (!b.busy) {
        const opts = Object.values(NOODLES).map(n => `
          <button type="button" class="pick slim ${want && want.noodle === n.id ? 'wanted' : ''}" data-b="${i}" data-n="${n.id}">
            <span class="ic">${ico(n)}</span><span>${n.name}</span><small>${this.ingTag('noodle', n.id, n.cost)}</small></button>`).join('');
        return `<div class="burner">${head}<div class="grid2">${opts}</div></div>`;
      }
      const st = b.t < z.greenStart ? 'raw' : b.t <= z.greenEnd ? 'pas' : 'soft';
      return `<div class="burner busy">${head}
        <div class="pot" id="pot${i}" data-st="${st}"><div class="potIn"><div class="mie"></div><i></i><i></i><i></i></div><div class="steam"><b></b><b></b><b></b></div></div>
        <div class="bRow"><div class="boil">
          <div class="zones">
            <span class="zy" style="width:${z.greenStart * 100}%">Mentah</span>
            <span class="zg" style="width:${(z.greenEnd - z.greenStart) * 100}%">Pas!</span>
            <span class="zr" style="width:${(1 - z.greenEnd) * 100}%">Lembek</span>
          </div>
          <div class="needle" id="needle${i}" style="left:${Math.min(100, b.t * 100)}%"></div>
        </div>
        <button type="button" class="big hot lift" data-lift="${i}">ANGKAT ${NOODLES[b.type].icon}</button></div></div>`;
    }).join('');
    const title = this.burners.length > 1 ? `🔥 Kompor ${this.burners.length} tungku` : '🔥 Kompor';
    const hint = this.isBoiling
      ? 'Tap <b>ANGKAT</b> saat jarum di zona <b class="g">hijau</b>.'
      : 'Pilih mie untuk direbus.';
    this.ui.openSheet(title, `${slots}<p class="hint">${hint}${this.ready.length ? ` · ${this.ready.length} mangkuk menunggu di meja` : ''}</p>`);
    const body = this.ui.el.sheetBody;
    body.querySelectorAll('[data-n]').forEach(btn => btn.onclick = () => this.startBoil(+btn.dataset.b, btn.dataset.n));
    body.querySelectorAll('[data-lift]').forEach(btn => btn.onclick = () => this.lift(+btn.dataset.lift));
  }

  startBoil(i, type, koki = null) {
    const b = this.burners[i];
    if (!b || b.busy || this.gasOut) return false;
    this.takeIng('noodle', type, NOODLES[type].cost);
    Object.assign(b, { busy: true, type, t: 0, koki });
    this.sfx.startBoil();
    this.steams[i] && this.steams[i].setBoiling(true);
    if (!koki) { this.onCooking(true); this.renderKompor(); }
    else if (this.mode === 'kompor') this.renderKompor();
    return true;
  }

  /** Tungku yang dipakai pemain sendiri (bukan Koki). */
  get playerBoiling() { return this.burners.some(b => b.busy && !b.koki); }

  /** Koki mengangkat mie (tanpa menyentuh nampan pemain). @returns noodle */
  kokiLift(i) {
    const b = this.burners[i], z = this.zone();
    const quality = b.t < z.greenStart ? 'mentah' : b.t <= z.greenEnd ? 'pas' : 'lembek';
    const noodle = { type: b.type, quality };
    Object.assign(b, { busy: false, type: null, t: 0, koki: null });
    this.steams[i] && this.steams[i].setBoiling(false);
    if (!this.isBoiling) this.sfx.stopBoil();
    this.sfx.pop();
    if (this.mode === 'kompor') this.renderKompor();
    return noodle;
  }

  /** Masakan Koki untuk pelanggan c (jika ada). */
  kokiBowlFor(c) { return this.kokiBowls.find(k => k.c === c); }

  /** Pindahkan masakan Koki untuk c ke nampan (nampan harus belum berisi mie). */
  loadKokiBowl(c) {
    const k = this.kokiBowlFor(c);
    if (!k || this.tray.noodle) return false;
    this.kokiBowls.splice(this.kokiBowls.indexOf(k), 1);
    this.tray.noodle = k.noodle; this.tray.toppings = k.toppings;
    this.onTrayChange();
    return true;
  }

  /** Masakan untuk pelanggan yang sudah pergi → jadi mangkuk biasa di meja dapur. */
  orphanKokiBowls() {
    for (let i = this.kokiBowls.length - 1; i >= 0; i--) {
      const k = this.kokiBowls[i];
      if (k.c.state === 'waiting') continue;
      this.kokiBowls.splice(i, 1);
      this.ready.push({ noodle: k.noodle, toppings: k.toppings });
      this.onTrayChange();
    }
  }

  /** Tap ANGKAT: nilai kematangan berdasar posisi jarum tungku i. */
  lift(i) {
    const b = this.burners[i];
    if (!b || !b.busy || b.koki) return;
    const z = this.zone();
    if (this.liftGuard && !this.liftGuard(b.t < z.greenStart ? 'mentah' : 'ok')) return;   // v0.38: tutorial tidak bisa gagal
    if (b.t < z.greenStart) this.finishBurner(i, 'mentah', 'Kecepetan, mie masih keras', 'warn');
    else if (b.t <= z.greenEnd) this.finishBurner(i, 'pas', 'Pas! Kenyal sempurna 👌', 'good');
    else this.finishBurner(i, 'lembek', 'Kelamaan, mie lembek', 'warn');
  }

  finishBurner(i, quality, msg, cls) {
    const b = this.burners[i];
    const noodle = { type: b.type, quality };
    Object.assign(b, { busy: false, type: null, t: 0 });
    this.steams[i] && this.steams[i].setBoiling(false);
    if (!this.isBoiling) this.sfx.stopBoil();
    quality === 'pas' ? this.sfx.good() : this.sfx.bad();
    haptic(quality === 'pas' ? 'perfect' : 'bad');   // Al Dente = getar ganda
    this.onLift && this.onLift(quality);
    this.ui.toast(msg, cls);

    // ke nampan jika kosong, selain itu tunggu di meja
    let toTray = false;
    if (!this.tray.noodle) { this.tray.noodle = noodle; this.tray.toppings = new Set(); toTray = true; }
    else this.ready.push({ noodle, toppings: new Set() });
    this.onTrayChange();

    if (this.mode === 'kompor') {
      const w = this.wanted();
      // satu-satunya rebusan selesai & pesanan butuh topping -> lanjut ke Racik
      if (toTray && !this.playerBoiling && w && w.toppings.length) setTimeout(() => { if (this.mode === 'kompor' && !this.playerBoiling) this.open('racik'); }, 600);
      else if (toTray && !this.playerBoiling && w && w.drink && !this.tray.drink) setTimeout(() => { if (this.mode === 'kompor' && !this.playerBoiling) this.open('minum'); }, 600);   // v0.35
      else if (!this.playerBoiling && this.burners.length === 1) setTimeout(() => { if (this.mode === 'kompor' && !this.playerBoiling) this.close(); }, 600);
      else this.renderKompor();
    }
    if (this.mode === 'racik') this.renderRacik();
    if (!this.playerBoiling && !this.mode) this.onCooking(false);
  }

  // =================================================================
  // EVENT: GAS 3 KG HABIS
  // =================================================================
  /** Dipanggil EventManager: kompor mati mendadak (semua tungku berhenti). */
  killGas() {
    if (this.gasOut) return;
    this.gasOut = true;
    this.gasTurns = 0;
    this.setFlame(false);
    this.sfx.hiss();
    if (this.isBoiling) { this.sfx.stopBoil(); this.steams.forEach(s => s.setBoiling(false)); }
    if (this.mode === 'kompor') this.renderGas();
  }

  renderGas() {
    const k = this.gasTurns / EVENTS.gasTurns;
    this.ui.openSheet('⛽ Gas habis! Kompor mati', `
      <div class="gasGame">
        <div class="tank"><div class="valve"><div class="knob" id="knob" style="transform:rotate(${this.gasTurns * 60}deg)"></div></div>
          <div class="tankBody"><span>3 kg</span></div></div>
        <div class="gasInfo">
          <p class="hint">${this.gasTurns === 0 ? `Ganti tabung melon baru (<b>${rp(EVENTS.gasRefillCost)}</b>), lalu putar regulator sampai klik!` : 'Terus putar regulatornya…'}</p>
          <div class="meter"><i style="width:${k * 100}%"></i></div>
        </div>
      </div>
      <div class="row"><button type="button" class="big hot" id="btnPutar">PUTAR! ↻</button></div>`);
    this.ui.el.sheetBody.querySelector('#btnPutar').onclick = () => this.turnRegulator();
  }

  turnRegulator() {
    if (!this.gasOut) return;
    if (this.gasTurns === 0) this.econ.spendOther('gas', Math.round(EVENTS.gasRefillCost * (this.gasMult || 1) / 500) * 500);   // v0.24 skill Hemat
    this.gasTurns++;
    this.sfx.ratchet();
    if (this.gasTurns < EVENTS.gasTurns) {
      const knob = this.ui.el.sheetBody.querySelector('#knob');
      if (knob) knob.style.transform = `rotate(${this.gasTurns * 60}deg)`;
      const bar = this.ui.el.sheetBody.querySelector('.meter i');
      if (bar) bar.style.width = (this.gasTurns / EVENTS.gasTurns * 100) + '%';
      const hint = this.ui.el.sheetBody.querySelector('.gasInfo .hint');
      if (hint) hint.textContent = 'Terus putar regulatornya…';
      return;
    }
    // menyala kembali!
    this.gasOut = false;
    this.econ.bump('gasFixed');
    this.setFlame(true);
    this.sfx.fwoosh();
    this.ui.toast('Blup! Kompor nyala lagi 🔥', 'good');
    if (this.isBoiling) {
      this.sfx.startBoil();
      this.burners.forEach((b, i) => b.busy && this.steams[i] && this.steams[i].setBoiling(true));
    }
    this.renderKompor();
  }

  // =================================================================
  // RACIK TOPPING
  // =================================================================
  renderRacik() {
    const body = this.ui.el.sheetBody;
    if (!this.tray.noodle) {
      this.ui.openSheet('🥚 Racik', `<p class="hint">Rebus mie dulu sebelum menambah topping.</p>
        <div class="row"><button type="button" class="big" data-act="kompor">🔥 Ke Kompor</button></div>`);
      body.querySelector('[data-act=kompor]').onclick = () => this.open('kompor');
      return;
    }
    const want = this.wanted();
    const html = availToppings().map(t => {
      const on = this.tray.toppings.has(t.id);
      const wanted = want && want.toppings.includes(t.id);
      const cost = market.toppingCost(t.id);
      const pricey = t.id === 'cabai' && market.cabaiMult > 1;
      return `<button type="button" class="pick ${on ? 'on' : ''} ${wanted ? 'wanted' : ''} ${pricey ? 'pricey' : ''}" data-t="${t.id}">
        <span class="ic">${ico(t)}</span><span>${t.name}</span><small>${on ? '✓ ditambah' : this.ingTag('topping', t.id, cost) + (pricey ? ' 📈' : '')}</small></button>`;
    }).join('');
    // v0.8.1: tombol sekali tap, pasang topping persis sesuai pesanan pelanggan terpilih
    const avail = new Set(availToppings().map(t => t.id));
    const canAuto = want && want.toppings.some(id => avail.has(id) && !this.tray.toppings.has(id));
    this.ui.openSheet('🥚 Racik topping', `${canAuto ? '<div class="row"><button type="button" class="big" data-act="auto">⚡ Racik Sesuai Pesanan</button></div>' : ''}<div class="grid3">${html}</div>
      <div class="row"><button type="button" class="big ${canAuto ? 'ghost' : ''}" data-act="done">Selesai</button></div>`);
    body.querySelectorAll('[data-t]').forEach(b => b.onclick = () => this.toggleTopping(b.dataset.t));
    body.querySelector('[data-act=done]').onclick = () => this.nextAfterRacik();
    const auto = body.querySelector('[data-act=auto]');
    if (auto) auto.onclick = () => this.autoRacik(want, avail);
  }

  autoRacik(want, avail) {
    // samakan isi nampan dengan pesanan: tambah yang kurang, buang yang tidak diminta (modal dikembalikan)
    for (const id of [...this.tray.toppings]) if (!want.toppings.includes(id)) this.removeTopping(id);
    for (const id of want.toppings) if (avail.has(id) && !this.tray.toppings.has(id)) this.addTopping(id);
    this.sfx.plop();
    this.onTrayChange();
    this.nextAfterRacik();
  }

  /** v0.35: selesai racik → langsung ke Minum bila pesanan minta minuman & nampan belum ada (hemat 1 tap). */
  nextAfterRacik() {
    const w = this.wanted();
    if (w && w.drink && !this.tray.drink && !this.stir) this.open('minum'); else this.close();
  }

  addTopping(id) {
    this.tray.toppings.add(id);
    this.takeIng('topping', id, market.toppingCost(id));   // stok dulu; cabai tetap bayar harga pasar
  }

  removeTopping(id) {
    this.tray.toppings.delete(id);
    const sid = stockIdFor('topping', id);
    if (sid && this.stock) this.stock.giveBack(sid);       // bahan kembali ke stok
    else this.econ.spend(-market.toppingCost(id));         // modal dikembalikan
  }

  toggleTopping(id) {
    if (this.tray.toppings.has(id)) this.removeTopping(id);
    else this.addTopping(id);
    this.tray.toppings.has(id) ? this.sfx.plop() : this.sfx.pop();
    this.onTrayChange();
    this.renderRacik();
  }

  // =================================================================
  // MINUMAN SASET
  // =================================================================
  renderMinum() {
    const body = this.ui.el.sheetBody;
    if (this.tray.drink) {
      this.ui.openSheet('🧋 Minum', `<p class="hint">Minuman sudah siap di nampan.</p>
        <div class="row"><button type="button" class="big ghost" data-act="close">Oke</button></div>`);
      body.querySelector('[data-act=close]').onclick = () => this.close();
      return;
    }
    const want = this.wanted();
    const list = availDrinks();
    const html = list.map(d => `
      <button type="button" class="pick ${want && want.drink === d.id ? 'wanted' : ''}" data-d="${d.id}">
        <span class="ic">${ico(d)}</span><span>${d.name}</span><small>${this.ingTag('drink', d.id, d.cost)}</small></button>`).join('');
    this.ui.openSheet('🧋 Seduh minuman saset', `<div class="${list.length > 2 ? 'grid3' : 'grid2'}">${html}</div>
      <div class="row"><button type="button" class="big ghost" data-act="mix">🧪 Racik Campuran (2 saset)</button></div>`);
    body.querySelectorAll('[data-d]').forEach(b => b.onclick = () => this.startStir(b.dataset.d));
    body.querySelector('[data-act=mix]').onclick = () => { this.mixPick = []; this.renderMix(); };
  }

  /** Campur 2 saset — cara menemukan minuman rahasia. */
  renderMix() {
    const body = this.ui.el.sheetBody;
    const html = Object.values(SACHETS).map(sc => `
      <button type="button" class="pick ${this.mixPick.includes(sc.id) ? 'on' : ''}" data-m="${sc.id}">
        <span class="ic">${ico(sc)}</span><span>${sc.name}</span><small>modal ${rp(sc.cost)}</small></button>`).join('');
    this.ui.openSheet('🧪 Racik Campuran', `<p class="hint">Pilih 2 saset lalu aduk. Siapa tahu jadi menu rahasia…</p>
      <div class="grid2">${html}</div>
      <div class="row"><button type="button" class="big hot" data-act="go" ${this.mixPick.length === 2 ? '' : 'disabled'}>Campur & Aduk</button></div>`);
    body.querySelectorAll('[data-m]').forEach(b => b.onclick = () => {
      const id = b.dataset.m, i = this.mixPick.indexOf(id);
      if (i >= 0) this.mixPick.splice(i, 1);
      else { if (this.mixPick.length >= 2) this.mixPick.shift(); this.mixPick.push(id); }
      this.sfx.tap(); this.renderMix();
    });
    body.querySelector('[data-act=go]').onclick = () => {
      if (this.mixPick.length !== 2) return;
      const cost = this.mixPick.reduce((t, k) => t + SACHETS[k].cost, 0);
      this.startStir(mixResult(this.mixPick[0], this.mixPick[1]), cost);
    };
  }

  startStir(id, costOverride) {
    if (costOverride !== undefined) { this.takeIng('drink', id, costOverride / 2); this.takeIng('drink', id, costOverride / 2); } // campuran = 2 saset
    else this.takeIng('drink', id, DRINKS[id].cost);
    this.stir = { id, taps: 0 };
    this.sfx.pop();
    this.ui.openSheet(`🧋 ${DRINKS[id].name}`, `
      <div class="stir"><div class="glass ${id}"><div class="fill" id="fill"></div><div class="spoon" id="spoon"></div></div>
      <p class="hint">Sobek saset, tuang, lalu tap <b>ADUK</b> ${STIR_TAPS}×</p></div>
      <div class="row"><button type="button" class="big hot" id="btnAduk">ADUK!</button></div>`);
    this.ui.el.sheetBody.querySelector('#btnAduk').onclick = () => this.stirTap();
  }

  stirTap() {
    if (!this.stir) return;
    this.stir.taps++;
    this.sfx.stir();
    const k = this.stir.taps / STIR_TAPS;
    const fill = this.ui.el.sheetBody.querySelector('#fill');
    const spoon = this.ui.el.sheetBody.querySelector('#spoon');
    if (fill) fill.style.height = (30 + k * 60) + '%';
    if (spoon) spoon.style.transform = `rotate(${this.stir.taps % 2 ? 18 : -18}deg)`;
    if (this.stir.taps >= STIR_TAPS) {
      this.tray.drink = this.stir.id;
      this.stir = null;
      this.sfx.good();
      if (this.tray.drink !== 'aneh') this.ui.toast(`${DRINKS[this.tray.drink].name} siap!`, 'good');
      else this.ui.toast('Rasanya… aneh. Bukan resep rahasia 😅', 'warn');
      this.onTrayChange();
      setTimeout(() => { if (this.mode === 'minum') this.close(); }, 350);
    }
  }

  // =================================================================
  // CAMILAN (v0.9): Roti Bakar (balik 2 sisi) & Pisang Goreng (goreng + tiriskan)
  // =================================================================
  get snackBusy() { return !!this.snack; }

  renderCamilan() {
    const body = this.ui.el.sheetBody;
    const sn = this.snack;
    const [z0, z1] = SNACK_COOK.zone;
    if (!sn) {
      if (this.tray.snack) {
        this.ui.openSheet('🍞 Camilan', `<p class="hint">${SNACKS[this.tray.snack.id].icon} ${SNACKS[this.tray.snack.id].name} sudah di nampan. Sajikan dulu.</p>
          <div class="row"><button type="button" class="big ghost" data-act="close">Oke</button></div>`);
        body.querySelector('[data-act=close]').onclick = () => this.close();
        return;
      }
      const want = this.wanted();
      const html = availSnacks().map(sk => `
        <button type="button" class="pick ${want && want.snack === sk.id ? 'wanted' : ''}" data-s="${sk.id}">
          <span class="ic">${ico(sk)}</span><span>${sk.name}</span><small>${this.ingTag('snack', sk.id, sk.cost)}</small></button>`).join('');
      this.ui.openSheet('🍞 Camilan', `<div class="grid2">${html}</div>
        <p class="hint">${availSnacks().length ? 'Pilih camilan untuk dimasak.' : 'Beli Panggangan Roti atau Wajan Gorengan di Toko.'}</p>`);
      body.querySelectorAll('[data-s]').forEach(b => b.onclick = () => this.startSnack(b.dataset.s));
      return;
    }
    const S = SNACKS[sn.id];
    const zones = `<div class="zones">
        <span class="zy" style="width:${z0 * 100}%">Pucat</span>
        <span class="zg" style="width:${(z1 - z0) * 100}%">Keemasan</span>
        <span class="zr" style="width:${(1 - z1) * 100}%">Gosong</span></div>`;
    let title, hint, btn;
    if (sn.cook === 'flip') {
      title = `${S.icon} ${S.name} · sisi ${sn.phase === 'side1' ? '1' : '2'}`;
      hint = sn.phase === 'side1' ? 'Tap <b>BALIK</b> saat sisi bawah keemasan.' : 'Sisi kedua! Tap <b>ANGKAT</b> di zona keemasan.';
      btn = sn.phase === 'side1' ? 'BALIK 🔄' : 'ANGKAT 🍞';
    } else if (sn.phase === 'fry') {
      title = `${S.icon} ${S.name} · menggoreng`;
      hint = 'Tap <b>ANGKAT</b> saat pisang keemasan.';
      btn = 'ANGKAT 🍌';
    } else {
      title = `${S.icon} ${S.name} · tiriskan`;
      hint = `Goyang saringan, tap <b>TIRISKAN</b> ${SNACK_COOK.drainTaps}× biar nggak berminyak.`;
      btn = `TIRISKAN 💧 ${sn.taps}/${SNACK_COOK.drainTaps}`;
    }
    const showBar = !(sn.cook === 'fry' && sn.phase === 'drain');
    this.ui.openSheet(title, `
      <div class="snackCook ${sn.cook}"><div class="snackIc ${sn.phase}" id="snIc">${S.icon}</div>
        ${showBar ? `<div class="boil">${zones}<div class="needle" id="snNeedle" style="left:${Math.min(100, sn.t * 100)}%"></div></div>` : '<div class="drip" id="snDrip">💧💧💧</div>'}
        <p class="hint">${hint}</p></div>
      <div class="row"><button type="button" class="big hot" id="btnSnack">${btn}</button></div>`);
    body.querySelector('#btnSnack').onclick = () => this.snackTap();
  }

  startSnack(id) {
    if (this.snack || this.tray.snack) return;
    const S = SNACKS[id];
    this.takeIng('snack', id, S.cost);
    this.snack = { id, cook: S.cook, phase: S.cook === 'flip' ? 'side1' : 'fry', t: 0, q1: null, taps: 0 };
    this.sfx.startBoil(); setTimeout(() => { if (!this.isBoiling) this.sfx.stopBoil(); }, 400); // desis singkat
    this.sfx.pop();
    this.renderCamilan();
  }

  snackQuality(t) {
    const [z0, z1] = SNACK_COOK.zone;
    return t < z0 ? 'mentah' : t <= z1 ? 'pas' : 'gosong';
  }

  snackTap() {
    const sn = this.snack;
    if (!sn) return;
    if (sn.cook === 'flip' && sn.phase === 'side1') {
      sn.q1 = this.snackQuality(sn.t); sn.phase = 'side2'; sn.t = 0;
      this.sfx.tap(); haptic('press');
      this.ui.toast(sn.q1 === 'pas' ? 'Sisi 1 keemasan 👌' : sn.q1 === 'gosong' ? 'Sisi 1 agak gosong…' : 'Sisi 1 masih pucat', sn.q1 === 'pas' ? 'good' : 'warn');
    } else if (sn.cook === 'flip') {
      this.finishSnack(this.worse(sn.q1, this.snackQuality(sn.t)));
      return;
    } else if (sn.phase === 'fry') {
      sn.q1 = this.snackQuality(sn.t); sn.phase = 'drain'; sn.taps = 0;
      this.sfx.tap(); haptic('press');
    } else {
      sn.taps++; this.sfx.stir();
      if (sn.taps >= SNACK_COOK.drainTaps) { this.finishSnack(sn.q1); return; }
    }
    if (this.mode === 'camilan') this.renderCamilan();
  }

  worse(a, b) { const r = { pas: 0, mentah: 1, gosong: 2 }; return r[a] >= r[b] ? a : b; }

  finishSnack(quality) {
    const id = this.snack.id;
    this.snack = null;
    this.tray.snack = { id, quality };
    quality === 'pas' ? this.sfx.good() : this.sfx.bad();
    haptic(quality === 'pas' ? 'perfect' : 'bad');
    this.ui.toast(quality === 'pas' ? `${SNACKS[id].name} keemasan sempurna! ✨` : quality === 'gosong' ? `${SNACKS[id].name} gosong 😬` : `${SNACKS[id].name} masih pucat`, quality === 'pas' ? 'good' : 'warn');
    this.onTrayChange();
    if (this.mode === 'camilan') setTimeout(() => { if (this.mode === 'camilan' && !this.snack) this.close(); }, 500);
  }

  updateSnack(dt) {
    const sn = this.snack;
    if (!sn || (sn.cook === 'fry' && sn.phase === 'drain')) return;
    sn.t += dt / (sn.cook === 'flip' ? SNACK_COOK.sideTime : SNACK_COOK.fryTime);
    if (this.mode === 'camilan') {
      const nd = this.ui.el.sheetBody.querySelector('#snNeedle');
      if (nd) nd.style.left = Math.min(100, sn.t * 100) + '%';
      const ic = this.ui.el.sheetBody.querySelector('#snIc');
      if (ic) ic.style.filter = `sepia(${Math.min(1, sn.t * 0.9).toFixed(2)}) brightness(${(1.15 - Math.max(0, sn.t - 0.8) * 2.5).toFixed(2)})`;
    }
    if (sn.t >= 1) { // dibiarkan → gosong, lanjut otomatis
      if (sn.cook === 'flip' && sn.phase === 'side1') { sn.q1 = 'gosong'; sn.phase = 'side2'; sn.t = 0; this.ui.toast('Rotinya gosong sebelah! Cepat balik sisi kedua', 'warn'); if (this.mode === 'camilan') this.renderCamilan(); }
      else if (sn.cook === 'flip') this.finishSnack('gosong');
      else { sn.q1 = 'gosong'; sn.phase = 'drain'; sn.taps = 0; this.ui.toast('Pisangnya gosong! Tiriskan dulu', 'warn'); if (this.mode === 'camilan') this.renderCamilan(); }
    }
  }

  // =================================================================
  update(dt) {
    this.updateSnack(dt);
    if (this.gasOut) return; // gas habis = semua rebusan berhenti
    this.burners.forEach((b, i) => {
      if (!b.busy) return;
      b.t += dt / BOIL.duration * (this.boilSlow || 1) * (this.boilSpeed || 1);
      if (this.hold) b.t = Math.min(b.t, this.zone().greenEnd - 0.03);   // v0.38: tutorial
       // lebih lambat saat tutorial · v0.24 skill Tangan Cepat
      const needle = this.mode === 'kompor' ? this.ui.el.sheetBody.querySelector('#needle' + i) : null;
      if (needle) needle.style.left = Math.min(100, b.t * 100) + '%';
      if (needle) { const pot = this.ui.el.sheetBody.querySelector('#pot' + i), z = this.zone(); if (pot) { const st = b.t < z.greenStart ? 'raw' : b.t <= z.greenEnd ? 'pas' : 'soft'; if (pot.dataset.st !== st) pot.dataset.st = st; } }
      if (b.t >= 1 && !b.koki) this.finishBurner(i, 'lembek', `Tungku ${i + 1}: kelamaan, mie lembek!`, 'warn');
    });
  }

  /** Tukar mangkuk siap ke-idx dengan isi nampan. */
  swapReady(idx) {
    const bowl = this.ready[idx];
    if (!bowl) return;
    this.ready.splice(idx, 1);
    if (this.tray.noodle) this.ready.push({ noodle: this.tray.noodle, toppings: this.tray.toppings });
    this.tray.noodle = bowl.noodle;
    this.tray.toppings = bowl.toppings;
    this.sfx.tap();
    this.onTrayChange();
  }

  /** Buang isi nampan (modal bahan hangus). Mangkuk siap berikutnya naik. */
  discard() {
    this.tray = emptyTray();
    this.promoteReady();
    this.onTrayChange();
  }

  /** Dipakai setelah menyajikan. */
  takeTray() {
    const t = this.tray;
    this.tray = emptyTray();
    this.promoteReady();
    this.onTrayChange();
    return t;
  }

  promoteReady() {
    const next = this.ready.shift();
    if (next) { this.tray.noodle = next.noodle; this.tray.toppings = next.toppings; }
  }

  reset() {
    this.sfx.stopBoil();
    this.steams.forEach(s => s.setBoiling(false));
    this.burners = this.burners.map(() => this.newBurner());
    this.ready = [];
    this.kokiBowls = [];
    this.stir = null; this.mode = null;
    this.gasOut = false; this.setFlame(true);
    this.snack = null;
    this.tray = emptyTray();
    this.ui.closeSheet();
    this.onTrayChange();
  }
}
