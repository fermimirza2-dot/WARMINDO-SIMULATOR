// =====================================================================
// tur.js — v0.37: Tur Nusantara (isi permainan setelah tamat).
//
// Setelah gelar 👑 Juragan Warmindo, pemain membawa warung keliling 6 kota.
// Tiap kota punya sifat pelanggan sendiri, 1 menu khas, dan 3 target.
// Semua target selesai → ⭐ Bintang Kota (harga jual naik permanen).
// Enam kota tuntas → putaran berikutnya dengan target lebih tinggi (tanpa batas).
// =====================================================================
import { CITIES, TOUR } from './config.js';
import { rp } from './economy.js';
import { RECIPES, matchNoodleRecipe } from './recipes.js';
import { setKhas, setDiscovered } from './orders.js';
import { track } from './analytics.js';
import { haptic } from './haptics.js';

export const freshTour = () => ({ city: -1, stars: CITIES.map(() => 0), khas: 0, five: 0, done: false });
export const totalStars = (t) => (t ? t.stars.reduce((a, b) => a + b, 0) : 0);

export class Tur {
  constructor(game) { this.g = game; }
  get st() { const e = this.g.econ; return e.tour || (e.tour = freshTour()); }
  get open() { return !!this.g.econ.ended; }
  get city() { return this.open && this.st.city >= 0 ? CITIES[this.st.city] : null; }
  get round() { return Math.min(...this.st.stars); }
  get mods() { return (this.city && this.city.mod) || {}; }
  /** Kota bisa dituju bila bintangnya belum melampaui putaran sekarang. */
  canPick(i) { return this.st.stars[i] === this.round && i !== this.st.city; }
  cost() { return Math.round(TOUR.cost * (1 + TOUR.costGrow * totalStars(this.st)) / 50000) * 50000; }

  /** Tiga target kota aktif. */
  goals() {
    const s = this.st, e = this.g.econ, c = this.city; if (!c) return [];
    const n = totalStars(s), r = s.stars[s.city];
    const omzet = Math.round(TOUR.omzet * (1 + TOUR.omzetGrow * n) / 100000) * 100000;
    return [
      { icon: '💰', text: 'Omzet di kota ini', cur: e.branchOmzet, max: omzet, money: true },
      { icon: '🍜', text: `Sajikan ${RECIPES.find(x => x.id === c.recipe).name}`, cur: s.khas, max: TOUR.khas + r * 4 },
      { icon: '⭐', text: 'Sajian bintang 5', cur: s.five, max: Math.max(TOUR.fiveMin + r * 5, TOUR.five + r * 10 - TOUR.relief * Math.max(0, e.day - e.branchSince - TOUR.reliefAfter)) },
    ].map(x => ({ ...x, cur: Math.min(x.cur, x.max), k: Math.min(1, x.cur / x.max) }));
  }
  get ready() { return !!this.city && !this.st.done && this.goals().every(x => x.k >= 1); }

  /** Pasang menu khas & bonus kota (dipanggil dari refreshBonuses). */
  apply() { setKhas(this.city && !this.st.done ? this.city.recipe : null); }

  onEvent(ev, d) {
    if (ev !== 'serve' || !this.city || this.st.done) return;
    const was = this.ready, r = d.tray && matchNoodleRecipe(d.tray);
    if (r && r.id === this.city.recipe) this.st.khas += 1;
    if (d.stars === 5) this.st.five += 1;
    if (!was && this.ready) this.g.ui.toast(`🗺️ Semua target ${this.city.name} selesai! Ambil bintangnya di menu Tujuan`, 'good');
  }

  go(i) {
    const e = this.g.econ, s = this.st, cost = this.cost();
    if (!this.open || !this.canPick(i) || (this.city && !s.done) || e.money < cost) return false;
    e.money -= cost; s.city = i; s.khas = 0; s.five = 0; s.done = false;
    e.branchOmzet = 0; e.branchSince = e.day;
    e.recipes.add(CITIES[i].recipe); setDiscovered([...e.recipes]);
    e.save(); track('tour_open', { city: CITIES[i].id, stars: totalStars(s) });
    this.g.refreshBonuses(); this.g.applyUpgrades();
    return true;
  }

  claim() {
    if (!this.ready) return 0;
    const e = this.g.econ, s = this.st, money = Math.round(this.goals()[0].max * TOUR.prize / 10000) * 10000;
    s.stars[s.city] += 1; s.done = true;
    e.money += money; e.tokens += TOUR.tokens; e.save();
    track('tour_star', { city: this.city.id, stars: totalStars(s), day: e.day });
    this.g.refreshBonuses(); this.g.sfx.fanfare(); haptic('achieve'); this.g.fx.confetti(110);
    this.g.ui.shout(`⭐ ${this.city.name.toUpperCase()}!`); this.g.checkAch();
    return money;
  }

  /** Isi tab "Tur" di layar Tujuan. */
  html() {
    if (!this.open) return `<div class="lockBox"><span>🗺️</span><b>Tur Nusantara</b><p>Bawa warungmu keliling ${CITIES.length} kota dengan menu khas dan sifat pelanggan berbeda. Terbuka setelah kamu jadi 👑 Juragan Warmindo.</p></div>`;
    const s = this.st, c = this.city, e = this.g.econ, cost = this.cost(), n = totalStars(s);
    let top = '';
    if (c && !s.done) {
      const rc = RECIPES.find(x => x.id === c.recipe);
      top = `<div class="goalBox"><h4>${c.icon} ${c.name} · menu khas: ${rc.name} ${rp(rc.price)}</h4><small>${c.desc}</small>
        ${this.goals().map(x => `<div class="tgRow"><span>${x.icon} ${x.text}</span><b>${x.money ? `${rp(x.cur)} / ${rp(x.max)}` : `${x.cur}/${x.max}`}</b><div class="meter"><i style="width:${(x.k * 100).toFixed(0)}%"></i></div></div>`).join('')}
        <button type="button" class="buyBtn wide" data-star ${this.ready ? '' : 'disabled'}>${this.ready ? `⭐ Ambil Bintang ${c.name}` : 'Selesaikan 3 target untuk dapat ⭐'}</button></div>`;
    } else top = `<p class="hint2">Pilih kota berikutnya. Biaya pindah ${rp(cost)} · saldo ${rp(e.money)}. Tiap ⭐ menaikkan harga jual permanen.</p>`;
    const cards = CITIES.map((k, i) => {
      const here = i === s.city && !s.done, pick = (!c || s.done) && this.canPick(i);
      return `<div class="cityCard ${here ? 'here' : ''}" style="--c:${k.lamp}"><span class="cIc">${k.icon}</span><div><b>${k.name}</b><small>${k.tag}</small><em>${s.stars[i] ? '⭐'.repeat(Math.min(5, s.stars[i])) + (s.stars[i] > 5 ? `×${s.stars[i]}` : '') : 'Belum ada bintang'}</em></div>
        ${here ? '<span class="own">Di sini</span>' : pick ? `<button type="button" class="buyBtn" data-city="${i}" ${e.money < cost ? 'disabled' : ''}>Buka</button>` : `<span class="lock">${s.stars[i] > this.round ? '✓' : '🔒'}</span>`}</div>`;
    }).join('');
    return `${top}<div class="cityGrid">${cards}</div><p class="hint2">Total ⭐ ${n} · bonus harga +${Math.round((TOUR.bonusOf(n) - 1) * 100)}%${this.round ? ` · putaran ${this.round + 1}` : ''}</p>`;
  }
}
