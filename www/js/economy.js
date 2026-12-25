// =====================================================================
// economy.js — Saldo uang, rating, statistik harian, upgrade yang
// sudah dibeli, nama warung, dan SIMPAN/MUAT progres ke localStorage.
//
// Data yang disimpan (JSON):
//   { v, money, rating, day, owned: [...id upgrade], warungName, savedAt }
// Semua akses localStorage dibungkus try/catch: di beberapa WebView
// penyimpanan bisa tidak tersedia, dan game tetap jalan tanpa save.
// =====================================================================
import { ECONOMY, SHOP, PRESTIGE, STOCK, CITIES, TOUR, SETORAN } from './config.js';
import { mirror, forget } from './simpan.js';

const DEFAULT_NAME = 'WARMINDO BAROKAH';

export class Economy {
  constructor() {
    this.setDefaults();
    this.loaded = this.load();
  }

  setDefaults() {
    this.money = ECONOMY.startMoney;
    this.rating = ECONOMY.startRating;
    this.day = 1;
    this.owned = new Set();         // id upgrade yang sudah dibeli
    this.warungName = DEFAULT_NAME;
    this.recipes = new Set();       // resep rahasia yang sudah ditemukan
    this.achievements = new Set();  // gelar yang sudah didapat
    this.life = Economy.emptyLife(); // statistik seumur hidup (untuk gelar & kartu foto)
    // --- Tahap 7 ---
    this.branch = 0;                // 0 = warung pertama, 1..3 = cabang
    this.branchOmzet = 0;           // omzet di lokasi sekarang (syarat ekspansi)
    this.tutorialDone = false;
    this.quests = null;             // { day, list: [...] }
    // --- Tahap 8 ---
    this.tokens = 0;                 // Token Gacha
    this.collection = new Set();     // item koleksi nostalgia
    this.login = { last: null, count: 0 };  // absen harian
    this.plaques = [];               // plakat kritikus { day, branch }
    this.viralDays = 0;              // sisa hari buff "Warung Viral"
    this.skin = 'klasik';            // tema aktif
    this.skinsOwned = new Set(['klasik']);
    this.decor = new Set();          // dekorasi dari absen
    this.costMult = 1;               // diskon modal dari koleksi (diatur Game)
    // --- v0.9 ---
    this.stock = { ...STOCK.starter };  // stok bahan (porsi)
    this.bon = [];                   // buku bon: { name, amount, day }
    this.energy = 100;               // v0.12: tenaga karakter utama saat jelajah siang
    this.exploreTipSeen = false;
    // v0.24
    this.priceLevel = 0; this.featured = null; this.regulars = {}; this.rival = null; this.skills = null; this.hints = []; this.seasonsSeen = [];
    this.tour = null; this.jalur = null; this.setoranAt = 0; this.modal = 0;   // v0.37 · v0.39 modal cabang
    this.musim = null;   // v0.38
    this.resetDayStats();
  }

  /** Bonus permanen dari cabang: +30% harga jual per cabang yang dibuka. */
  get priceMult() { return (1 + this.branch * PRESTIGE.priceBonus) * (1 + this.levelPriceUp) * this.tourPrice; }
  /** v0.37: bonus harga dari total Bintang Kota × sifat harga kota yang sedang disinggahi. */
  get tourPrice() {
    const t = this.tour; if (!t) return 1;
    const c = t.city >= 0 && CITIES[t.city];
    return TOUR.bonusOf(t.stars.reduce((a, b) => a + b, 0)) * ((c && c.mod.price) || 1);
  }
  /** v0.19: bonus harga dari upgrade "Naik Kelas" gerobak (ambil yang tertinggi). */
  get levelPriceUp() { return SHOP.reduce((m, it) => (it.priceUp && this.owns(it.id) ? Math.max(m, it.priceUp) : m), 0); }

  static emptyLife() {
    return { served: 0, perfect: 0, sawer: 0, scamCaught: 0, gasFixed: 0, viral: 0, catFed: 0, wifi: 0,
      goals: 0, wet: 0, cleaned: 0, fiveStar: 0, cabaiProfit: 0, bestNet: 0, earned: 0, quests: 0, ads: 0, gacha: 0,
      online: 0, snacks: 0, grosir: 0, haggleWin: 0, bonPaid: 0, raziaOk: 0, genset: 0 };
  }

  /** Tambah statistik seumur hidup. */
  bump(key, n = 1) { this.life[key] = (this.life[key] || 0) + n; }

  resetDayStats() {
    this.stats = { revenue: 0, tips: 0, cost: 0, served: 0, perfect: 0, lost: 0, gas: 0, sawer: 0, scam: 0, scamCaught: 0, viral: 0, wage: 0, wet: 0, cleaned: 0,
      questReward: 0, adBonus: 0, emergency: 0,
      grosir: 0, denda: 0, lilin: 0, online: 0, onlineLost: 0, snacks: 0, bonNew: 0, bonPaid: 0 };
    this.ratingStart = this.rating;
  }

  // ---------------- Uang ----------------
  /** Bayar bahan baku saat memasak/menyeduh. */
  spend(amount) {
    amount = Math.round(amount * this.costMult);   // bonus koleksi: modal lebih murah
    this.money -= amount;
    this.stats.cost += amount;
  }

  /** Pengeluaran di luar bahan baku: 'gas' (isi ulang tabung), 'sawer' (pengamen). */
  spendOther(kind, amount) {
    this.money -= amount;
    this.stats[kind] = (this.stats[kind] || 0) + amount;
  }

  /** Terima pembayaran pelanggan. */
  earn(amount, tip = 0) {
    this.money += amount + tip;
    this.stats.revenue += amount;
    this.stats.tips += tip;
    this.branchOmzet += amount + tip;   // menuju syarat buka cabang
  }

  /** Geser rating menuju bintang yang diberikan pelanggan (1..5). */
  addReview(stars) {
    // v0.35: ulasan ≥3★ tidak menurunkan rating (dulu pemain santai merosot 0,5/malam walau layanannya cukup)
    if (stars >= 3 && stars < this.rating) return;
    this.rating += (stars - this.rating) * ECONOMY.ratingLerp;
    this.rating = Math.max(1, Math.min(5, this.rating));
  }

  // ---------------- Upgrade ----------------
  owns(id) { return this.owned.has(id); }

  /** Jumlah tungku kompor (1..3). */
  get burners() { return this.owns('burner3') ? 3 : this.owns('burner2') ? 2 : 1; }

  /** Id menu premium yang sudah dibuka. */
  get unlockedMenu() { return SHOP.filter(s => s.kind === 'menu' && this.owns(s.id)).map(s => s.id); }

  /** Status item toko: 'owned' | 'locked' (butuh item lain) | 'poor' | 'buy' */
  shopStatus(item) {
    if (this.owns(item.id)) return 'owned';
    if (item.requires && !this.owns(item.requires)) return 'locked';
    if (item.minBranch && this.branch < item.minBranch) return 'branch';
    if (this.money < item.price) return 'poor';
    return 'buy';
  }

  buy(item) {
    if (!item || typeof item.price !== 'number' || this.shopStatus(item) !== 'buy') return false;
    this.money -= item.price;
    this.owned.add(item.id);
    this.save();
    return true;
  }

  /** Berhentikan karyawan (upgrade 'staff'). */
  fire(id) {
    this.owned.delete(id);
    this.save();
  }

  setWarungName(name) {
    const clean = String(name || '').toUpperCase().replace(/[^A-Z0-9 .&'-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 18);
    this.warungName = clean || DEFAULT_NAME;
    this.save();
  }

  // ---------------- Simpan / muat ----------------
  /** Dipakai di akhir shift: hari bertambah lalu langsung disimpan. */
  closeDay() {
    // v0.18: riwayat harian lokal (tidak dikirim ke mana pun) untuk layar Statistik
    const st = this.stats || {};
    const exp = (st.cost || 0) + (st.wage || 0) + (st.gas || 0) + (st.sawer || 0) + (st.grosir || 0) + (st.denda || 0) + (st.lilin || 0);
    this.history = [...(this.history || []), { d: this.day, rev: (st.revenue || 0) + (st.tips || 0), exp, served: st.served || 0,
      lost: st.lost || 0, r: Math.round(this.rating * 100) / 100 }].slice(-14);
    this.day += 1;
    this.save();
  }

  save() {
    try {
      const raw = JSON.stringify({
        v: 6, money: this.money, rating: this.rating, day: this.day,
        owned: [...this.owned], warungName: this.warungName, savedAt: Date.now(),
        recipes: [...this.recipes], achievements: [...this.achievements], life: this.life,
        branch: this.branch, branchOmzet: this.branchOmzet, tutorialDone: this.tutorialDone, quests: this.quests,
        tokens: this.tokens, collection: [...this.collection], login: this.login, plaques: this.plaques, viralDays: this.viralDays,
        skin: this.skin, skinsOwned: [...this.skinsOwned], decor: [...this.decor],
        // v0.24
        priceLevel: this.priceLevel || 0, featured: this.featured || null, regulars: this.regulars || {}, rival: this.rival || null,
        skills: this.skills || null, hints: this.hints || [], seasonsSeen: this.seasonsSeen || [],
        stock: this.stock, bon: this.bon, exploreTipSeen: this.exploreTipSeen, history: this.history || [], tipsSeen: this.tipsSeen || [], branchSince: this.branchSince || 1, ended: !!this.ended, endDay: this.endDay || 0, streak: this.streak || 0, bestStreak: this.bestStreak || 0,
        tour: this.tour || null, jalur: this.jalur || null, setoranAt: this.setoranAt || 0, modal: this.modal || 0,   // v0.37 · v0.39
        musim: this.musim || null,   // v0.38
      });
      localStorage.setItem(ECONOMY.saveKey, raw); mirror(raw);   // v0.39: salinan untuk Cadangan Google
      return true;
    } catch (e) { return false; /* penyimpanan tidak tersedia */ }
  }

  /** @returns {boolean} true jika ada data tersimpan yang berhasil dimuat */
  load() {
    try {
      const raw = localStorage.getItem(ECONOMY.saveKey);
      if (!raw) return false;
      const d = JSON.parse(raw);
      if (typeof d.money === 'number' && isFinite(d.money)) this.money = d.money;
      if (typeof d.rating === 'number') this.rating = d.rating;
      if (typeof d.day === 'number') this.day = d.day;
      if (Array.isArray(d.owned)) this.owned = new Set(d.owned.filter(id => SHOP.some(s => s.id === id)));
      if (typeof d.warungName === 'string' && d.warungName) this.warungName = d.warungName;
      if (Array.isArray(d.recipes)) this.recipes = new Set(d.recipes);
      if (Array.isArray(d.achievements)) this.achievements = new Set(d.achievements);
      if (d.life && typeof d.life === 'object') this.life = { ...Economy.emptyLife(), ...d.life };
      if (typeof d.branch === 'number') this.branch = d.branch;
      if (typeof d.branchOmzet === 'number') this.branchOmzet = d.branchOmzet;
      // save lama (sebelum Tahap 7) dianggap sudah lewat tutorial
      this.tutorialDone = d.tutorialDone === true || (d.tutorialDone === undefined && this.day > 1);
      if (d.quests && Array.isArray(d.quests.list)) this.quests = d.quests;
      if (typeof d.tokens === 'number') this.tokens = d.tokens;
      if (Array.isArray(d.collection)) this.collection = new Set(d.collection);
      if (d.login && typeof d.login === 'object') this.login = { last: d.login.last || null, count: d.login.count || 0 };
      if (Array.isArray(d.plaques)) this.plaques = d.plaques;
      if (typeof d.viralDays === 'number') this.viralDays = d.viralDays;
      if (Array.isArray(d.skinsOwned)) this.skinsOwned = new Set(['klasik', ...d.skinsOwned]);
      if (typeof d.skin === 'string' && this.skinsOwned.has(d.skin)) this.skin = d.skin;
      if (Array.isArray(d.decor)) this.decor = new Set(d.decor);
      if (d.stock && typeof d.stock === 'object') {
        this.stock = {};
        for (const [k, v] of Object.entries(d.stock)) if (STOCK.items[k] && typeof v === 'number' && isFinite(v)) this.stock[k] = Math.max(0, Math.floor(v));
      } else {
        // save lama (sebelum v0.9): beri stok awal + stok bahan premium yang sudah dibeli
        this.stock = { ...STOCK.starter };
        for (const [k, it] of Object.entries(STOCK.items)) if (it.needs && this.owned.has(it.needs)) this.stock[k] = it.pack;
      }
      this.exploreTipSeen = !!d.exploreTipSeen;
      this.branchSince = d.branchSince || Math.max(1, (d.day || 1) - 7);   // pemain lama: anggap sudah 7 hari di lokasi ini
      this.tipsSeen = Array.isArray(d.tipsSeen) ? d.tipsSeen.filter(s => typeof s === 'string').slice(0, 50) : [];
      this.ended = !!d.ended; this.endDay = d.endDay || 0; this.streak = d.streak || 0; this.bestStreak = d.bestStreak || 0;
      this.history = Array.isArray(d.history) ? d.history.filter(h => h && typeof h.d === 'number').slice(-14) : [];
      // v0.24
      this.priceLevel = [-2, -1, 0, 1, 2].includes(d.priceLevel) ? d.priceLevel : 0;
      this.featured = typeof d.featured === 'string' ? d.featured : null;
      if (d.regulars && typeof d.regulars === 'object') this.regulars = d.regulars;
      if (d.rival && typeof d.rival === 'object') this.rival = d.rival;
      if (d.skills && typeof d.skills === 'object' && typeof d.skills.xp === 'number') this.skills = d.skills;
      if (Array.isArray(d.hints)) this.hints = d.hints.filter(x => typeof x === 'string');
      if (Array.isArray(d.seasonsSeen)) this.seasonsSeen = d.seasonsSeen.filter(x => typeof x === 'string');
      // v0.37
      if (d.tour && Array.isArray(d.tour.stars)) this.tour = { city: -1, khas: 0, five: 0, done: false, ...d.tour, stars: CITIES.map((_, i) => Math.max(0, Math.floor(+d.tour.stars[i] || 0))) };
      if (this.tour && !(this.tour.city >= -1 && this.tour.city < CITIES.length)) this.tour.city = -1;
      if (d.jalur && typeof d.jalur.pts === 'number' && Array.isArray(d.jalur.list)) this.jalur = d.jalur;
      if (d.musim && Array.isArray(d.musim.p)) this.musim = d.musim;   // v0.38
      this.modal = Math.max(0, Math.min(SETORAN.upMax, Math.floor(+d.modal || 0)));
      this.setoranAt = typeof d.setoranAt === 'number' ? d.setoranAt : 0;
      if (Array.isArray(d.bon)) this.bon = d.bon.filter(b => b && typeof b.amount === 'number').slice(0, 20);
      this.ratingStart = this.rating;
      return true;
    } catch (e) { return false; }
  }

  wipe() {
    try { localStorage.removeItem(ECONOMY.saveKey); } catch (e) { /* abaikan */ }
    forget();
    this.setDefaults();
  }
}

/** Format Rupiah: 15000 -> "Rp15.000" */
export function rp(n) {
  const neg = n < 0;
  const s = Math.round(Math.abs(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (neg ? '-' : '') + 'Rp' + s;
}
