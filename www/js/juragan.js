// =====================================================================
// juragan.js — v0.24: sistem "biar nggak bosan"
//   • Pricing   : atur harga (5 tingkat) + menu andalan harian
//   • Regulars  : 3 pelanggan langganan dengan cerita bersambung
//   • Rival     : Warung Mas Bro buka di sebelah, 3 malam adu laris
//   • Seasons   : event musiman mengikuti kalender asli HP
//   • Skills    : XP dari melayani → poin skill juragan
// Semua angka tuning ada di bagian atas file ini.
// =====================================================================
import * as THREE from 'three';
import { rp } from './economy.js';
import { TOPPINGS } from './config.js';
import { glowTexture } from './textures.js';

// ---------------------------------------------------------------------
// 1) HARGA & MENU ANDALAN
// ---------------------------------------------------------------------
export const PRICE_LEVELS = {
  '-2': { name: 'Murah Meriah', icon: '🏷️', price: 0.8, spawn: 1.28, tip: 1.1, patience: 1.08, desc: 'Ramai banget, untung tipis, capek.' },
  '-1': { name: 'Hemat', icon: '💸', price: 0.9, spawn: 1.13, tip: 1.05, patience: 1.04, desc: 'Sedikit lebih ramai.' },
  '0':  { name: 'Normal', icon: '⚖️', price: 1, spawn: 1, tip: 1, patience: 1, desc: 'Harga standar warmindo.' },
  '1':  { name: 'Agak Mahal', icon: '💰', price: 1.15, spawn: 0.84, tip: 0.92, patience: 0.96, desc: 'Untung per porsi naik, pelanggan berkurang.' },
  '2':  { name: 'Premium', icon: '👑', price: 1.3, spawn: 0.7, tip: 0.82, patience: 0.92, desc: 'Cuma laku kalau rating tinggi (≥4.5 penalti sepi dipotong separuh).' },
};
export const FEATURE_BOOST = 0.3;   // tambahan peluang topping andalan dipesan

export class Pricing {
  constructor(game) { this.g = game; }
  get level() { const l = this.g.econ.priceLevel || 0; return PRICE_LEVELS[l] ? l : 0; }
  get cur() { return PRICE_LEVELS[this.level]; }
  get priceMult() { return this.cur.price; }
  get spawnMult() {
    const c = this.cur;
    if (c.spawn >= 1) return c.spawn;
    const famous = this.g.econ.rating >= 4.5 ? 0.5 : 1;   // warung terkenal: pelanggan tetap mau bayar mahal
    return 1 - (1 - c.spawn) * famous;
  }
  get tipMult() { return this.cur.tip; }
  get patienceMult() { return this.cur.patience; }

  /** Modal atur harga & menu andalan (dipanggil dari koran pagi / jeda). */
  open(back) {
    const g = this.g, e = g.econ;
    const render = () => {
      const rows = Object.entries(PRICE_LEVELS).map(([k, p]) => `
        <button type="button" class="prRow ${String(this.level) === k ? 'on' : ''}" data-pl="${k}">
          <span class="prIc">${p.icon}</span><span><b>${p.name}</b> <em>${p.price === 1 ? 'harga normal' : (p.price > 1 ? '+' : '') + Math.round((p.price - 1) * 100) + '% harga'}</em><small>${p.desc}</small></span>
          <span class="prFx">👥 ${p.spawn > 1 ? '+' : ''}${Math.round((p.spawn - 1) * 100)}%</span></button>`).join('');
      const tops = Object.values(TOPPINGS).filter(t => t.price > 0 && (!t.locked || e.owns(t.id)));
      const feat = tops.map(t => `<button type="button" class="pick ${e.featured === t.id ? 'on' : ''}" data-ft="${t.id}">${t.icon} ${t.name}</button>`).join('');
      g.ui.modal(`<h2>🏷️ Harga & Menu Andalan</h2>
        <p class="lead">Mahal = untung per porsi naik tapi lebih sepi. Murah = ramai tapi modal bahan tetap sama.</p>
        <div class="prList">${rows}</div>
        <p class="lead" style="margin-top:8px"><b>⭐ Menu andalan hari ini</b> — topping ini lebih sering dipesan:</p>
        <div class="pickRow">${feat}<button type="button" class="pick ${!e.featured ? 'on' : ''}" data-ft="">Tidak ada</button></div>`,
      [{ label: 'Simpan', cls: 'primary', back: true, onClick: () => { g.ui.closeModal(); g.applyFeatured(); e.save(); back && back(); } }]);
      const card = g.ui.el.modalCard;
      card.querySelectorAll('[data-pl]').forEach(b => b.addEventListener('click', () => { e.priceLevel = +b.dataset.pl; g.sfx.pop && g.sfx.pop(); render(); }));
      card.querySelectorAll('[data-ft]').forEach(b => b.addEventListener('click', () => { e.featured = b.dataset.ft || null; render(); }));
    };
    render();
  }

  newsLine() {
    const c = this.cur, f = this.g.econ.featured && TOPPINGS[this.g.econ.featured];
    return `<div class="newsItem">${c.icon} Harga: <b>${c.name}</b>${f ? ` · ⭐ Andalan: ${f.icon} ${f.name}` : ''} <small>(ubah lewat 🏷️)</small></div>`;
  }
}

// ---------------------------------------------------------------------
// 2) PELANGGAN LANGGANAN BERCERITA
// ---------------------------------------------------------------------
// order: pesanan favorit ("yang biasa"). twist: pesanan khusus di bab tertentu.
// Mulai bab ke-2 mereka cuma bilang "yang biasa ya" — pemain harus hafal
// (catatan ada di 📖 Buku → Langganan).
export const REGULARS = [
  {
    id: 'pakrt', name: 'Pak RT Darto', badge: '🧓', fromDay: 2, por: 'por_pakrt.png',
    look: { skin: '#c48a5c', shirt: '#8a5a2b', pants: '#3a3a3a', hair: 'short', hairColor: '#d9d4cc', mustache: true },
    order: { noodle: 'kuah', toppings: ['telur'], drink: 'kopi' },
    perk: { spawn: 0.05, text: 'Warga sekampung ikut mampir: pelanggan +5% permanen' },
    chapters: [
      { text: 'Malam, Mas! Saya Darto, ketua RT sini. Habis ronda paling enak mie kuah telor sama kopi hitam. Inget ya, <b>yang biasa</b>!', reward: { money: 10000 } },
      { text: 'Pos ronda lagi sepi, Mas. Anak-anak muda sekarang pada main HP. Nanti saya ajak mereka ngopi di sini, biar rame.', reward: { money: 15000 } },
      { text: 'Mas, bocoran resep almarhum istri saya: mie <b>goreng</b>, telor, sama <b>keju</b>. Katanya anak muda suka yang lumer-lumer.', reward: { recipe: 'kejulumer' } },
      { text: 'Malam ini pengen yang beda, Mas: <b>mie kuah pedas, telor, sayur</b>. Lagi meriang, biar keringetan.', reward: { tokens: 1 }, twist: { noodle: 'kuah', toppings: ['telur', 'cabai', 'sayur'], drink: 'kopi' } },
      { text: 'Rapat warga kemarin, semua setuju: warung Mas ini warung resmi kampung kita! Saya umumkan di masjid. 😄', reward: { money: 30000, perk: true } },
    ],
  },
  {
    id: 'sari', name: 'Mbak Sari (Perawat)', badge: '🩺', fromDay: 4, por: 'por_sari.png',
    look: { skin: '#e3b18c', shirt: '#dff1f5', pants: '#7fb3c4', hair: 'hijab', hairColor: '#8cc3d4', hd: 'sari' },
    order: { noodle: 'goreng', toppings: ['sayur'], drink: 'esteh' },
    perk: { patience: 0.06, text: 'Teman-teman perawat jadi langganan: kesabaran pelanggan +6%' },
    chapters: [
      { text: 'Permisi Mas, baru pulang jaga IGD. Mie goreng pakai sayur, es teh ya. Butuh yang seger. Ini bakal jadi <b>yang biasa</b> saya.', reward: { money: 10000 } },
      { text: 'Tadi ada pasien kecelakaan ojol. Alhamdulillah selamat. Makan di sini bikin saya bisa napas lagi, Mas.', reward: { money: 15000 } },
      { text: 'Mas tahu nggak? <b>Teh celup</b> dicampur <b>susu kental manis</b> itu "teh tarik" ala ruang jaga. Coba racik deh, pasti laku.', reward: { tokens: 1, recipe: 'tehtarik' } },
      { text: 'Saya lulus ujian kompetensi! Traktir diri sendiri: <b>mie goreng, telor, keju</b>, plus es teh. Hari spesial!', reward: { money: 20000 }, twist: { noodle: 'goreng', toppings: ['telur', 'keju'], drink: 'esteh' } },
      { text: 'Saya dipindah ke RS di kota, Mas… tapi tiap libur pasti mampir. Teman-teman perawat udah saya kenalin ke warung ini.', reward: { money: 30000, tokens: 1, perk: true } },
    ],
  },
  {
    id: 'jago', name: 'Bang Jago (Ojol)', badge: '🏍️', fromDay: 6, por: 'por_jago.png',
    look: { skin: '#a8714a', shirt: '#0f9d58', pants: '#2d3436', hair: 'helmet', jacket: true, hd: 'gojek' },
    order: { noodle: 'kuah', toppings: ['telur', 'cabai'], drink: 'kopi' },
    perk: { tip: 0.06, text: 'Komunitas ojol royal: tip +6% permanen' },
    chapters: [
      { text: 'Bang! Jago, driver 5 tahun. Mie kuah, telor, <b>pedes</b>, kopi item. Cepet ya, orderan nunggu! Itu <b>yang biasa</b>.', reward: { money: 10000 } },
      { text: 'Anak saya ultah minggu depan, Bang. Lagi kejar setoran buat beliin sepeda. Doain ya.', reward: { money: 15000 } },
      { text: 'Rahasia jalanan, Bang: mie <b>kuah</b> + <b>bakso</b> + cabe banyak = "Mercon". Driver pada nyariin itu!', reward: { recipe: 'mercon' } },
      { text: 'Sepedanya kebeli! 🎉 Malam ini saya traktir temen: <b>mie goreng telor + kornet</b>, kopi item. Jangan salah ya Bang!', reward: { tokens: 1 }, twist: { noodle: 'goreng', toppings: ['telur', 'kornet'], drink: 'kopi' } },
      { text: 'Bang, warung ini udah jadi basecamp grup ojol kita. Mulai sekarang anak-anak tip lebih, sebagai terima kasih!', reward: { money: 30000, perk: true } },
    ],
  },
];
export const REGULAR = { arriveFrom: 19.2, arriveTo: 23.5, cooldown: 1, rememberTip: 3000, minScore: 0.8 };

export class Regulars {
  constructor(game) { this.g = game; this.tonight = null; this.spawned = false; this.at = 99; }
  state(id) {
    const e = this.g.econ;
    e.regulars = e.regulars || {};
    return e.regulars[id] || (e.regulars[id] = { ch: 0, next: 0 });
  }
  def(id) { return REGULARS.find(r => r.id === id); }
  /** Perk permanen dari langganan yang ceritanya tamat. */
  perks() {
    const out = { spawn: 0, patience: 0, tip: 0 };
    for (const r of REGULARS) if (this.state(r.id).ch >= r.chapters.length) for (const k in r.perk) if (k in out) out[k] += r.perk[k];
    return out;
  }
  /** Pilih satu langganan yang datang malam ini. */
  plan(day) {
    this.spawned = false; this.tonight = null;
    const due = REGULARS.filter(r => day >= r.fromDay && this.state(r.id).ch < r.chapters.length && this.state(r.id).next <= day);
    if (!due.length || window.__noRegulars) return;
    // prioritas: yang belum pernah datang / paling lama nggak datang
    due.sort((a, b) => this.state(a.id).next - this.state(b.id).next);
    this.tonight = due[0];
    this.at = REGULAR.arriveFrom + Math.random() * (REGULAR.arriveTo - REGULAR.arriveFrom);
  }
  newsLine() {
    if (!this.tonight) return '';
    const st = this.state(this.tonight.id);
    return `<div class="newsItem good">${this.tonight.badge} <b>${this.tonight.name}</b> kemungkinan mampir malam ini${st.ch ? ' — ingat pesanan <i>yang biasa</i>-nya!' : '.'}</div>`;
  }
  update() {
    const g = this.g;
    if (!this.tonight || this.spawned || g.state !== 'playing' || g.tutorial.active || g.customers.shut) return;
    if (g.clock.hour < this.at || g.customers.freeSeat() < 0) return;
    const r = this.tonight, st = this.state(r.id);
    const ch = r.chapters[st.ch];
    const ord = ch.twist || r.order;
    g.customers.forceOrder = { ...ord, toppings: [...ord.toppings], label: null };
    g.customers.forceLook = r.look;
    g.customers.trySpawn('langganan');
    const c = g.customers.list[g.customers.list.length - 1];
    if (!c || c.type !== 'langganan') return;
    c.regular = r.id; c.regName = r.name; c.regBadge = r.badge;
    c.arch = { ...c.arch, badge: r.badge, label: r.name };
    c.biasa = st.ch > 0 && !ch.twist;   // mulai bab 2: cuma bilang "yang biasa"
    this.spawned = true;
    g.ui.toast(`${r.badge} ${r.name} datang!${c.biasa ? ' "Yang biasa ya!"' : ''}`, 'good');
  }
  /** Dipanggil saat langganan selesai makan & bayar. */
  onDone(c, score) {
    const g = this.g, r = this.def(c.regular);
    if (!r) return;
    const st = this.state(r.id);
    st.next = g.econ.day + REGULAR.cooldown;
    if (score < REGULAR.minScore) {
      g.ui.toast(`${r.badge} ${r.name} kecewa… "Kok beda sama biasanya?" Cerita belum berlanjut.`, 'warn');
      g.econ.save();
      return;
    }
    const ch = r.chapters[st.ch];
    st.ch += 1;
    const rw = ch.reward || {}, got = [];
    if (rw.money) { g.econ.money += rw.money; got.push(`💵 ${rp(rw.money)}`); }
    if (rw.tokens) { g.econ.tokens += rw.tokens; got.push(`🎟️ ${rw.tokens} token`); }
    if (rw.recipe) { g.econ.hints = [...new Set([...(g.econ.hints || []), rw.recipe])]; got.push('📖 bocoran resep rahasia'); }
    if (rw.perk) { got.push(`🌟 ${r.perk.text}`); g.refreshBonuses(); }
    if (c.biasa) got.push(`🧠 Hafal pesanan: tip +${rp(REGULAR.rememberTip)}`);
    g.econ.bump('regularCh');
    g.econ.save();
    g.story = { r, text: ch.text, got, n: st.ch, total: r.chapters.length };
  }
  /** Tampilkan kartu cerita (jeda sebentar). */
  showStory(after) {
    const g = this.g, s = g.story;
    if (!s) return after && after();
    g.story = null;
    g.ui.modal(`<h2>${s.r.badge} ${s.r.name}</h2>${s.r.por ? `<img class="porIc" src="assets/ui/${s.r.por}" alt="">` : ''}<p class="saved">Cerita ${s.n}/${s.total}</p>
      <div class="storyText">“${s.text}”</div>
      ${s.got.length ? `<div class="newsItem good">${s.got.join(' · ')}</div>` : ''}
      ${s.n >= s.total ? '<div class="newsItem hot">✅ Cerita tamat! Bonus permanen aktif.</div>' : ''}`,
    [{ label: 'Lanjut jualan', cls: 'primary', back: true, onClick: () => { g.ui.closeModal(); after && after(); } }]);
  }
  bookHTML() {
    return REGULARS.map(r => {
      const st = this.state(r.id), met = st.ch > 0, day = this.g.econ.day;
      const o = r.order;
      const fav = met ? `${o.noodle === 'kuah' ? '🍜 Mie Kuah' : '🍝 Mie Goreng'} ${o.toppings.map(t => TOPPINGS[t].icon + ' ' + TOPPINGS[t].name).join(' ')} · ${o.drink === 'kopi' ? '☕ Kopi Hitam' : '🧋 Es Teh'}` : '???';
      return `<div class="rcp ${met ? 'found' : ''}"><span class="rIc">${met ? (r.por ? `<img src="assets/ui/${r.por}" alt="">` : r.badge) : '❔'}</span><div><b>${met ? r.name : (day >= r.fromDay ? 'Belum kenal' : `Muncul mulai hari ${r.fromDay}`)}</b>
        <small>Yang biasa: ${fav}</small><small>Cerita ${st.ch}/${r.chapters.length}${st.ch >= r.chapters.length ? ' · 🌟 ' + r.perk.text : ''}</small></div></div>`;
    }).join('');
  }
}

// ---------------------------------------------------------------------
// 3) WARUNG SAINGAN
// ---------------------------------------------------------------------
export const RIVAL = { firstDay: 8, every: 10, nights: 3, spawn: 0.78, cheapSpawn: 0.93, promoCost: 15000, promoAdd: 0.1, winFives: 12, winMoney: 50000, winTokens: 2, quietDays: 14 };

export class Rival {
  constructor(game) { this.g = game; this.mesh = null; this.promo = false; }
  get st() { const e = this.g.econ; return e.rival || (e.rival = { start: 0, fives: 0, next: RIVAL.firstDay, won: 0 }); }
  /** Malam ini ada saingan? */
  get active() { const s = this.st, d = this.g.econ.day; return s.start > 0 && d >= s.start && d < s.start + RIVAL.nights; }
  nightIndex() { return this.g.econ.day - this.st.start + 1; }
  beginDay() {
    const s = this.st, d = this.g.econ.day;
    this.promo = false;
    if (!this.g.econ.tutorialDone) return;
    if (!this.active && d >= s.next && !window.__noRival) { s.start = d; s.fives = 0; s.next = d + RIVAL.every; }
    if (this.active && this.nightIndex() === 1) this.g.econ.bump('rivals');
    this.show(this.active);
  }
  get spawnMult() {
    if (!this.active || this.g.state !== 'playing') return 1;
    const lvl = this.g.econ.priceLevel || 0;
    let m = lvl < 0 ? RIVAL.cheapSpawn : RIVAL.spawn;
    if (this.promo) m = Math.min(1, m + RIVAL.promoAdd);
    return m;
  }
  onFive() { if (this.active) this.st.fives += 1; }
  newsLine() {
    if (!this.active) {
      const k = this.st.next - this.g.econ.day;
      return this.g.econ.tutorialDone && k > 0 && k <= 2 ? `<div class="newsItem">🏪 Kabarnya ada warung baru mau buka di sebelah ${k} hari lagi…</div>` : '';
    }
    const n = this.nightIndex();
    return `<div class="newsItem hot"><img class="porIc sm" src="assets/ui/por_rival.png" alt="">🏪 <b>Warung Mas Bro</b> buka di sebelah! (malam ${n}/${RIVAL.nights}) Pelanggan −${Math.round((1 - RIVAL.spawn) * 100)}%.
      Kalahkan: <b>${RIVAL.winFives} pelanggan ⭐5</b> selama 3 malam (${this.st.fives}/${RIVAL.winFives}). Tips: turunkan harga ke Hemat, atau sebar brosur.</div>`;
  }
  newsButton() {
    if (!this.active || this.promo) return null;
    return { label: `📣 Brosur Promo (${rp(RIVAL.promoCost)})`, onClick: () => {
      const g = this.g;
      if (g.econ.money < RIVAL.promoCost) { g.ui.toast('Uangnya belum cukup', 'warn'); return; }
      g.econ.money -= RIVAL.promoCost; this.promo = true; g.econ.stats.grosir = (g.econ.stats.grosir || 0);
      g.ui.toast('📣 Brosur disebar! Penalti saingan berkurang malam ini', 'good');
      g.renderNews();
    } };
  }
  /** Akhir malam: cek menang/kalah di malam terakhir. Mengembalikan baris HTML untuk rekap. */
  endNight() {
    if (!this.active) return '';
    const s = this.st, n = this.nightIndex(), g = this.g;
    if (s.fives >= RIVAL.winFives) {
      s.start = 0; s.won += 1; s.next = g.econ.day + RIVAL.quietDays;
      g.econ.money += RIVAL.winMoney; g.econ.tokens += RIVAL.winTokens; g.econ.rating = Math.min(5, g.econ.rating + 0.1);
      g.econ.bump('rivalWin');
      this.show(false);
      return `<div class="newsItem good">🏆 <b>Warung Mas Bro gulung tikar!</b> Pelanggannya pindah ke kamu. +${rp(RIVAL.winMoney)}, +${RIVAL.winTokens} token, rating +0.1</div>`;
    }
    if (n >= RIVAL.nights) {
      s.start = 0;
      this.show(false);
      return `<div class="newsItem bad">🏪 Warung Mas Bro bertahan (${s.fives}/${RIVAL.winFives} ⭐5). Dia pindah lokasi… tapi bakal balik lagi.</div>`;
    }
    return `<div class="newsItem">🏪 Adu laris vs Mas Bro: ${s.fives}/${RIVAL.winFives} ⭐5 (sisa ${RIVAL.nights - n} malam)</div>`;
  }
  /** Gerobak saingan 3D di sebelah kiri warung. */
  show(on) {
    if (on && !this.mesh) this.mesh = buildRivalCart();
    if (!this.mesh) return;
    if (on && !this.mesh.parent) this.g.scene.add(this.mesh);
    if (!on && this.mesh.parent) this.mesh.parent.remove(this.mesh);
  }
}

function buildRivalCart() {
  const g = new THREE.Group();
  const m = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
  const box = (w, h, d, mat, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); b.position.set(x, y, z); b.castShadow = true; g.add(b); return b; };
  box(2.4, 0.9, 1.0, m('#3d6fd1'), 0, 0.75, 0);            // badan gerobak biru
  box(2.5, 0.08, 1.1, m('#e8e2d0'), 0, 1.24, 0);           // meja
  for (const x of [-1.1, 1.1]) box(0.07, 1.2, 0.07, m('#ddd'), x, 1.85, 0.45);
  box(2.7, 0.1, 1.3, m('#f2c230'), 0, 2.48, 0.15);         // atap kuning
  box(0.9, 0.5, 0.5, m('#bbb'), -0.5, 1.5, -0.1);          // panci
  // papan nama
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
  const x = cv.getContext('2d'); x.fillStyle = '#d6332e'; x.fillRect(0, 0, 256, 64);
  x.fillStyle = '#fff'; x.font = 'bold 30px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('MAS BRO 🔥', 128, 34);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.55), new THREE.MeshBasicMaterial({ map: tex }));
  sign.position.set(0, 2.85, 0.5); g.add(sign);
  // v0.25: tanpa PointLight (mahal di HP) — cukup sprite glow
  const lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('255,210,120'), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  lamp.scale.set(2.6, 2.6, 1); lamp.position.set(0, 2.2, 0.6); g.add(lamp);
  for (let i = 0; i < 2; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.45, 10), m(['#e74c3c', '#2ecc71'][i])); s.position.set(-0.6 + i * 1.2, 0.23, 1.2); g.add(s); }
  g.position.set(8.7, 0, -0.9);   // kanan warung, terlihat di layar HP horizontal
  g.rotation.y = -0.2;
  return g;
}

// ---------------------------------------------------------------------
// 4) EVENT MUSIMAN (kalender asli HP)
// ---------------------------------------------------------------------
const RAMADAN = [['2027-02-08', '2027-03-09'], ['2028-01-28', '2028-02-26'], ['2029-01-16', '2029-02-14'], ['2030-01-05', '2030-02-04']];
export const SEASONS = {
  tahunbaru: { name: 'Malam Tahun Baru', icon: '🎆', desc: 'Kembang api tengah malam! Pelanggan ramai lewat jam 23.00, tip +20%.', tip: 1.2, late: 1.6, bonusToken: 1 },
  ramadan:   { name: 'Bulan Ramadan', icon: '🌙', desc: 'Buka puasa (18–19) & sahur (01–03) rame banget. Es teh laris!', early: 1.7, sahur: 1.8, drink: 'esteh' },
  agustusan: { name: 'Semarak 17-an', icon: '🇮🇩', desc: 'Warga habis lomba, lapar semua. Pelanggan +15%, tip +15%.', spawn: 1.15, tip: 1.15, bonusToken: 1 },
  hujan:     { name: 'Musim Hujan', icon: '🌧️', desc: 'Sering hujan: mie kuah & kopi lebih laku. Pasang terpal!', rain: 1.6, kuah: 0.65 },
};

export class Seasons {
  constructor(game) { this.g = game; this.fwT = 0; this.fw = []; }
  /** id musim yang aktif hari ini (pakai tanggal HP). Tes: window.__season. */
  get id() {
    if (window.__season !== undefined) return window.__season || null;
    const d = new Date(), m = d.getMonth() + 1, day = d.getDate();
    const iso = d.toISOString().slice(0, 10);
    if ((m === 12 && day >= 26) || (m === 1 && day <= 2)) return 'tahunbaru';
    if (RAMADAN.some(([a, b]) => iso >= a && iso <= b)) return 'ramadan';
    if (m === 8 && day >= 10 && day <= 20) return 'agustusan';
    if (m >= 11 || m <= 2) return 'hujan';
    return null;
  }
  get cur() { return this.id ? SEASONS[this.id] : null; }
  spawnMult(hour) {
    const s = this.cur; if (!s) return 1;
    let k = s.spawn || 1;
    if (s.late && hour >= 23) k *= s.late;
    if (s.early && hour < 19) k *= s.early;
    if (s.sahur && hour >= 25) k *= s.sahur;
    return k;
  }
  get tipMult() { const s = this.cur; return s && s.tip || 1; }
  get rainMult() { const s = this.cur; return s && s.rain || 1; }
  get kuahBias() { const s = this.cur; return s && s.kuah || null; }
  newsLine() {
    const s = this.cur; if (!s) return '';
    return `<div class="newsItem hot">${s.icon} <b>${s.name}</b> — ${s.desc}</div>`;
  }
  /** Bonus token sekali per musim per tahun. */
  claimBonus() {
    const s = this.cur, e = this.g.econ; if (!s || !s.bonusToken) return;
    const key = this.id + new Date().getFullYear();
    e.seasonsSeen = e.seasonsSeen || [];
    if (e.seasonsSeen.includes(key)) return;
    e.seasonsSeen = [...e.seasonsSeen, key].slice(-12);
    e.tokens += s.bonusToken;
    this.g.ui.toast(`${s.icon} Bonus ${s.name}: +${s.bonusToken} token!`, 'good');
  }
  /** Kembang api tahun baru: jam 23.30–01.00 di langit. */
  update(dt) {
    if (this.id !== 'tahunbaru' || this.g.state !== 'playing') return;
    const h = this.g.clock.hour;
    if (h < 23.5 || h > 25) return;
    this.fwT -= dt;
    if (this.fwT <= 0) { this.fwT = 0.7 + Math.random() * 1.2; this.burst(); }
    for (let i = this.fw.length - 1; i >= 0; i--) {
      const f = this.fw[i]; f.t += dt;
      const p = f.pts.geometry.attributes.position;
      for (let k = 0; k < f.vel.length; k++) { const v = f.vel[k]; v.y -= 2.5 * dt; p.setXYZ(k, p.getX(k) + v.x * dt, p.getY(k) + v.y * dt, p.getZ(k) + v.z * dt); }
      p.needsUpdate = true; f.pts.material.opacity = Math.max(0, 1 - f.t / 1.6);
      if (f.t > 1.6) { this.g.scene.remove(f.pts); f.pts.geometry.dispose(); f.pts.material.dispose(); this.fw.splice(i, 1); }
    }
  }
  burst() {
    const n = 40, pos = new Float32Array(n * 3), vel = [];
    const cx = -6 + Math.random() * 12, cy = 8 + Math.random() * 3, cz = -6 - Math.random() * 4;
    for (let i = 0; i < n; i++) {
      pos.set([cx, cy, cz], i * 3);
      const a = Math.random() * Math.PI * 2, b = Math.acos(2 * Math.random() - 1), s = 3 + Math.random() * 2;
      vel.push({ x: Math.sin(b) * Math.cos(a) * s, y: Math.cos(b) * s, z: Math.sin(b) * Math.sin(a) * s });
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const col = ['#ff5a5a', '#ffd84a', '#5ad1ff', '#9cff6b', '#ff7ae6'][Math.floor(Math.random() * 5)];
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: col, size: 0.35, transparent: true, depthWrite: false }));
    this.g.scene.add(pts); this.fw.push({ pts, vel, t: 0 });
    if (this.g.sfx.pop) this.g.sfx.pop();
  }
  clear() { for (const f of this.fw) { this.g.scene.remove(f.pts); f.pts.geometry.dispose(); f.pts.material.dispose(); } this.fw.length = 0; }
}

// ---------------------------------------------------------------------
// 5) SKILL JURAGAN
// ---------------------------------------------------------------------
export const SKILLS = {
  cepat:   { name: 'Tangan Cepat', icon: '⚡', per: 'Mie matang 10% lebih cepat', max: 3 },
  ramah:   { name: 'Ramah', icon: '😊', per: 'Tip +10% & kesabaran +4%', max: 3 },
  hemat:   { name: 'Hemat', icon: '🪙', per: 'Modal bahan −5% & isi gas −15%', max: 3 },
  promosi: { name: 'Jago Promosi', icon: '📣', per: 'Pelanggan +5%', max: 3 },
};
/** XP yang dibutuhkan untuk naik dari level n ke n+1. */
export const xpNeed = (lvl) => 25 + lvl * 15;

export class Skills {
  constructor(game) { this.g = game; }
  get st() { const e = this.g.econ; return e.skills || (e.skills = { xp: 0, lvl: 1, pts: 0, cepat: 0, ramah: 0, hemat: 0, promosi: 0 }); }
  lv(id) { return this.st[id] || 0; }
  get boilSpeed() { return 1 + 0.1 * this.lv('cepat'); }
  get tipMult() { return 1 + 0.1 * this.lv('ramah'); }
  get patienceMult() { return 1 + 0.04 * this.lv('ramah'); }
  get costMult() { return 1 - 0.05 * this.lv('hemat'); }
  get gasMult() { return 1 - 0.15 * this.lv('hemat'); }
  get spawnMult() { return 1 + 0.05 * this.lv('promosi'); }
  /** Tambah XP; kembalikan true kalau naik level. */
  addXp(n) {
    const s = this.st; s.xp += n; let up = false;
    while (s.xp >= xpNeed(s.lvl)) { s.xp -= xpNeed(s.lvl); s.lvl += 1; s.pts += 1; up = true; }
    if (up) {
      this.g.ui.shout(`LEVEL ${s.lvl}! 🎓`, 'purple');
      this.g.ui.toast(`🎓 Juragan naik ke level ${s.lvl}! +1 poin skill (buka lewat jeda ❚❚ / menu)`, 'good');
      this.g.econ.bump('levelUps');
    }
    return up;
  }
  open(back) {
    const g = this.g;
    const render = () => {
      const s = this.st, need = xpNeed(s.lvl);
      const rows = Object.entries(SKILLS).map(([id, k]) => {
        const l = this.lv(id), can = s.pts > 0 && l < k.max;
        return `<div class="skRow"><span class="skIc">${k.icon}</span><div><b>${k.name}</b> <span class="pips">${'●'.repeat(l)}${'○'.repeat(k.max - l)}</span><small>${k.per} per level</small></div>
          <button type="button" class="skBtn ${can ? 'on' : ''}" data-sk="${id}" ${can ? '' : 'disabled'}>${l >= k.max ? 'MAX' : '+1'}</button></div>`;
      }).join('');
      g.ui.modal(`<h2>🎓 Skill Juragan</h2>
        <p class="lead">Level <b>${s.lvl}</b> · XP ${s.xp}/${need} · Poin: <b>${s.pts}</b></p>
        <div class="meter"><i style="width:${Math.min(100, s.xp / need * 100).toFixed(0)}%"></i></div>
        <p class="saved">XP dari tiap pelanggan yang dilayani (bonus kalau ⭐5).</p>
        <div class="skList">${rows}</div>`,
      [{ label: 'Tutup', cls: 'primary', back: true, onClick: () => { g.ui.closeModal(); back && back(); } }]);
      g.ui.el.modalCard.querySelectorAll('[data-sk]').forEach(b => b.addEventListener('click', () => {
        const id = b.dataset.sk, k = SKILLS[id];
        if (s.pts <= 0 || this.lv(id) >= k.max) return;
        s.pts -= 1; s[id] = this.lv(id) + 1;
        g.refreshBonuses(); g.econ.save(); g.sfx.unlock && g.sfx.unlock();
        render();
      }));
    };
    render();
  }
}
