// =====================================================================
// config.js — Semua angka "tuning" game dikumpulkan di sini.
// Ubah nilai di file ini untuk menyeimbangkan gameplay tanpa
// menyentuh logika di modul lain.
// =====================================================================

// ---------- Menu & harga (Rupiah) ----------
export const NOODLES = {
  goreng: { id: 'goreng', name: 'Mie Goreng', icon: '🍝', price: 8000, cost: 2500 },
  kuah:   { id: 'kuah',   name: 'Mie Kuah',   icon: '🍜', price: 8000, cost: 2500 },
};

export const TOPPINGS = {
  telur:  { id: 'telur',  name: 'Telor',  icon: '🍳', price: 4000, cost: 1500 },
  cabai:  { id: 'cabai',  name: 'Cabai',  icon: '🌶️', price: 1000, cost: 400 },
  sayur:  { id: 'sayur',  name: 'Sayur',  icon: '🥬', price: 2000, cost: 800 },
  // --- menu premium: locked = harus dibeli dulu di Toko ---
  kornet: { id: 'kornet', name: 'Kornet', icon: '🥫', price: 5000, cost: 2200, locked: true },
  keju:   { id: 'keju',   name: 'Keju',   icon: '🧀', price: 5000, cost: 2000, locked: true },
  bakso:  { id: 'bakso',  name: 'Bakso',  icon: '🍡', price: 6000, cost: 2500, locked: true },
  // permintaan khas mahasiswa: gratis, tapi harus diingat!
  kuahbanyak: { id: 'kuahbanyak', name: 'Kuah Banyak', icon: '💧', price: 0, cost: 0 },
};

// Nama warung — dipakai di spanduk & dicek pada bukti transfer QRIS
export const WARUNG_NAME = 'WARMINDO BAROKAH';

// ---------- Arketipe pelanggan ----------
// weight     : peluang muncul relatif
// patience   : pengali kesabaran
// tipMult    : pengali tip
// fromHour   : hanya muncul mulai jam ini (24 = 00.00)
export const ARCHETYPES = {
  reguler:   { id: 'reguler',   label: 'Pelanggan',          weight: 0.30, patience: 1.0, tipMult: 1.0 },
  mahasiswa: { id: 'mahasiswa', label: 'Mahasiswa Akhir Bulan', weight: 0.32, patience: 1.0, tipMult: 0.2, badge: '🎒' },
  ojol:      { id: 'ojol',      label: 'Abang Ojol',          weight: 0.26, patience: 1.5, tipMult: 1.4, badge: '🛵' },
  vlogger:   { id: 'vlogger',   label: 'Food Vlogger',        weight: 0.09, patience: 0.8, tipMult: 1.0, badge: '📷' },
  misterius: { id: 'misterius', label: 'Pelanggan Misterius', weight: 0.14, patience: 1.2, tipMult: 5.0, badge: '✨', fromHour: 24, max: 1 },
  // bos mingguan: tidak pernah muncul acak (weight 0), dipanggil critic.js
  kritikus:  { id: 'kritikus',  label: 'Kritikus Kuliner',     weight: 0, patience: 0.55, tipMult: 0, badge: '🧐' },
  // v0.19: hanya muncul di cabang tertentu (bobot dasar 0, diaktifkan BRANCH_MIX)
  penumpang: { id: 'penumpang', label: 'Penumpang Kereta Terakhir', weight: 0, branchWeight: 0.24, patience: 0.6, tipMult: 1.3, badge: '🚆' },
  karyawan:  { id: 'karyawan',  label: 'Karyawan Lembur',          weight: 0, branchWeight: 0.28, patience: 0.8, tipMult: 1.6, badge: '💼' },
  skripsi:   { id: 'skripsi',   label: 'Anak Skripsi / Mabar', weight: 0.16, patience: 1.3, tipMult: 0.3, badge: '💻', max: 2 },
  // v0.24: pelanggan langganan bercerita (dipanggil juragan.js, tidak muncul acak)
  langganan: { id: 'langganan', label: 'Langganan', weight: 0, patience: 1.4, tipMult: 1.5, badge: '⭐' },
};

// ---------- Anak skripsi / mabar (Wi-Fi) ----------
export const WIFI = {
  stayMult: 2.6,        // makan/nongkrong jauh lebih lama setelah dapat Wi-Fi
  fiveStarChance: 0.5,  // peluang review bintang 5 saat pulang
  fiveStarBoost: 0.35,  // rating naik drastis
  noWifiDrain: 1.6,     // tanpa Wi-Fi: cepat bete
};

// ---------- Nobar Timnas ----------
export const NOBAR = {
  everyDays: 5,          // tiap hari ke-5, 10, 15, ...
  fromHour: 21, toHour: 25,   // 21.00 – 01.00
  spawnMult: 2,
  goalEvery: [14, 24],   // detik antar gol (acak)
  goalTip: [1000, 3000], // bonus tip per pelanggan yang sedang makan
};

// ---------- Berita pagi & harga cabai ----------
export const NEWS = {
  cabaiUpChance: 0.3, cabaiUpMult: 4,      // "Harga Cabai Melonjak!"
  cabaiDownChance: 0.15, cabaiDownMult: 0.5,
};

// ---------- Event & gangguan ----------
export const EVENTS = {
  firstDelay: 45,          // detik nyata sebelum event pertama
  minGap: 35, maxGap: 65,  // jeda antar event
  viralDuration: 60,       // detik warung VIRAL setelah vlogger puas
  viralSpawnMult: 2,       // pelanggan datang 2x lebih cepat
  gasRefillCost: 19000,    // biaya isi ulang tabung 3 kg (nilai game)
  gasTurns: 3,             // jumlah tap memutar regulator (v0.35: 6 → 3)
  gasMaxPerNight: 2,       // v0.35: gas habis paling banyak 2× semalam
  pengamenTip: 2000,
  pengamenStay: 40,        // detik sebelum pengamen pergi sendiri
  comfortDrop: 0.05,       // kenyamanan turun per detik saat ada pengamen
  comfortRecover: 0.08,
  qrisChance: 0.12,        // v0.35: 20% → 12% pelanggan bayar QRIS (game berhenti tiap cek bukti)
  qrisFakeChance: 0.35,    // dari yang QRIS, sebagian palsu
};

export const DRINKS = {
  esteh: { id: 'esteh', name: 'Es Teh Manis', icon: '🧋', price: 4000, cost: 1000 },
  kopi:  { id: 'kopi',  name: 'Kopi Hitam',   icon: '☕', price: 4000, cost: 1200 },
  kopisusu:   { id: 'kopisusu',   name: 'Kopi Susu',     icon: '🥛', price: 6000, cost: 1800, locked: true },
  estehjumbo: { id: 'estehjumbo', name: 'Es Teh Jumbo', icon: '🥤', price: 6000, cost: 1500, locked: true },
  // hasil racik campuran (lihat recipes.js): tidak dijual sebelum resepnya terbuka
  josu: { id: 'josu', name: 'Josu', icon: '⚡', price: 9000, cost: 0, recipe: true },
  tehtarik: { id: 'tehtarik', name: 'Teh Tarik', icon: '🫖', price: 7000, cost: 0, recipe: true },      // v0.24
  begadang: { id: 'begadang', name: 'Kopi Begadang', icon: '🦉', price: 8000, cost: 0, recipe: true }, // v0.24
  aneh: { id: 'aneh', name: 'Minuman Coba-coba', icon: '🧪', price: 0, cost: 0, hidden: true },
};

// ---------- Toko upgrade ----------
// kind: 'burner' (naik level kompor), 'menu' (buka item), 'facility' (objek 3D baru)
export const SHOP = [
  { id: 'burner2', kind: 'burner', level: 2, name: 'Kompor 2 Tungku', icon: '🔥', price: 125000,  desc: 'Rebus 2 mie sekaligus.' },
  { id: 'burner3', kind: 'burner', level: 3, name: 'Kompor 3 Tungku', icon: '🔥', price: 225000, desc: 'Rebus 3 mie sekaligus.', requires: 'burner2' },
  { id: 'kornet', kind: 'menu', name: 'Topping Kornet', icon: '🥫', price: 40000, desc: 'Jual +Rp5.000 per porsi.' },
  { id: 'keju',   kind: 'menu', name: 'Topping Keju',   icon: '🧀', price: 60000, desc: 'Jual +Rp5.000. Disukai vlogger.' },
  { id: 'bakso',  kind: 'menu', name: 'Topping Bakso',  icon: '🍡', price: 110000, desc: 'Jual +Rp6.000 per porsi.' },
  { id: 'kopisusu',   kind: 'menu', name: 'Kopi Susu',    icon: '🥛', price: 50000, desc: 'Minuman Rp6.000.' },
  { id: 'estehjumbo', kind: 'menu', name: 'Es Teh Jumbo', icon: '🥤', price: 45000, desc: 'Minuman Rp6.000.' },
  { id: 'kipas',   kind: 'facility', name: 'Kipas Angin Berdiri', icon: '🌀', price: 100000,  desc: 'Kesabaran pelanggan +20%.' },
  { id: 'spanduk', kind: 'facility', name: 'Spanduk Kustom',      icon: '🪧', price: 50000,  desc: 'Ganti nama warung di spanduk.' },
  { id: 'tv',      kind: 'facility', name: 'TV Nobar Bola',       icon: '📺', price: 210000, desc: 'Pelanggan +50% mulai jam 21.00.' },
  { id: 'tenda',   kind: 'facility', name: 'Tenda Terpal & Meja Tambahan', icon: '⛺', price: 250000, desc: '+2 kursi pelanggan (teduh saat hujan).' },
  { id: 'terpalsamping', kind: 'facility', name: 'Terpal Samping', icon: '☔', price: 120000, desc: 'Meja utama terlindung hujan. Terpal turun otomatis saat hujan.' },
  { id: 'panggangan', kind: 'snack', name: 'Panggangan Roti Bakar', icon: '🍞', price: 55000, desc: 'Jual Roti Bakar Cokelat Rp10.000. Mini-game balik roti.' },
  { id: 'wajan',      kind: 'snack', name: 'Wajan Gorengan',        icon: '🍌', price: 100000, desc: 'Jual Pisang Goreng Rp7.000. Mini-game goreng & tiriskan.' },
  { id: 'genset',     kind: 'facility', name: 'Genset Mini', icon: '⚡', price: 125000, desc: 'Saat mati lampu, tarik tali genset & warung terang lagi.' },
  // v0.10: pegawai bisa direkrut sejak awal (biaya rekrut kecil, gaji harian dipotong saat tutup buku)
  { id: 'asisten', kind: 'staff', name: 'Abang Asisten', icon: '🧑‍🔧', price: 30000, wage: 15000, desc: 'Bersihkan meja & seduh + antar minuman. Gaji Rp15.000/hari.' },
  { id: 'koki',    kind: 'staff', name: 'Mbak Koki',     icon: '👩‍🍳', img: 'assets/ui/por_pelayan.png', price: 50000, wage: 30000, desc: 'Rebus mie + racik topping otomatis sesuai pesanan (85% Al Dente). Kamu tinggal tap balon & Sajikan. Gaji Rp30.000/hari.' },
  { id: 'pelayan', kind: 'staff', name: 'Mas Pelayan',   icon: '🧑‍💼', img: 'assets/ui/por_maspelayan.png', price: 140000, wage: 35000, requires: 'koki', desc: 'Antar masakan Koki (plus minumnya) langsung ke meja. Pesanan camilan & online tetap kamu. Gaji Rp35.000/hari.' },
  // ----- v0.19: Naik Kelas — upgrade bertingkat untuk hari ke-9 dst (tidak hilang saat buka cabang) -----
  { id: 'gerobak2', kind: 'level', name: 'Gerobak Stainless', icon: '✨', price: 260000, priceUp: 0.10, desc: 'Gerobak kinclong, pelanggan rela bayar lebih: harga jual +10%.' },
  { id: 'gerobak3', kind: 'level', name: 'Gerobak Kaca Premium', icon: '💎', price: 520000, priceUp: 0.20, requires: 'gerobak2', minBranch: 1, desc: 'Etalase kaca & lampu LED: harga jual +20% (total).' },
  { id: 'gerobak4', kind: 'level', name: 'Kios Warmindo Modern', icon: '🏬', price: 900000, priceUp: 0.35, requires: 'gerobak3', minBranch: 2, desc: 'Naik kelas jadi kios: harga jual +35% (total).' },
  { id: 'kipas2',  kind: 'level', name: 'Kipas Dinding Ganda', icon: '🌬️', price: 150000, requires: 'kipas', desc: 'Kesabaran pelanggan +35% (menggantikan +20%).' },
  { id: 'neon',    kind: 'level', name: 'Papan Nama Neon', icon: '💡', price: 180000, desc: 'Terlihat dari ujung jalan: pelanggan +15%.' },
  { id: 'speaker', kind: 'level', name: 'Speaker & Playlist Dangdut', icon: '🔊', price: 140000, desc: 'Suasana asyik: tip pelanggan +20%.' },
  { id: 'freezer', kind: 'level', name: 'Freezer Stok', icon: '🧊', price: 160000, minBranch: 1, desc: 'Sayur tidak layu lagi tiap malam.' },
];

// ---------- Karyawan ----------
export const STAFF = {
  wage: 15000,        // (lama) gaji Abang Asisten — kini gaji ada di field `wage` item SHOP
  cookSkill: 0.85,    // peluang Koki mengangkat mie tepat di zona hijau
  cookPos: { x: 1.6, z: -1.0 },        // Koki berdiri di sebelah kompor
  waiterHome: { x: 2.4, z: 0.85 },     // posisi standby Pelayan
  waiterBrew: 1.6,    // detik Pelayan menyeduh minuman jika belum ada
  speed: 2.6,         // kecepatan jalan
  cleanTime: 1.4,     // detik membersihkan satu meja
  brewTime: 2.2,      // detik menyeduh minuman
  home: { x: -1.4, z: 0.85 },  // posisi standby (di sela gerobak & meja)
};

// ---------- Cuaca ----------
export const WEATHER = {
  types: {
    cerah:   { id: 'cerah',   label: 'Cerah',       icon: '🌙', weight: 0.5, drops: 0,    kuah: 0.45, drain: 1 },
    gerimis: { id: 'gerimis', label: 'Gerimis',     icon: '🌦️', weight: 0.3, drops: 450,  kuah: 0.75, drain: 1.5 },
    deras:   { id: 'deras',   label: 'Hujan Deras', icon: '⛈️', weight: 0.2, drops: 1600, kuah: 0.92, drain: 1.5 },
  },
  minDur: 45, maxDur: 85,  // detik nyata per kondisi cuaca
  wetLeave: 7,             // detik pelanggan bertahan kehujanan (deras) sebelum pergi
};

// ---------- Kebersihan ----------
export const CLEAN = {
  tapTime: 0.6,          // detik animasi bersih saat pemain tap
  dirtyDrain: 0.12,      // tiap meja kotor menambah laju kesal pelanggan 12%
};

// ---------- Kucing oren ----------
export const CAT = {
  buffDuration: 120,     // detik "Hoki"
  tipBonus: 1.15,        // tip +15%
};

export const FACILITY = {
  kipasPatience: 1.2,  // kipas: kesabaran x1,2
  kipas2Patience: 1.35, // v0.19 kipas dinding ganda
  neonSpawn: 1.15,
  speakerTip: 0.2,
  tvFromHour: 21,      // TV nobar: mulai jam 21.00
  tvSpawnMult: 1.5,
};

// ---------- Mini-game rebus mie ----------
// Posisi bar 0..1. Kuning = mentah, Hijau = pas (al dente), Merah = lembek.
export const BOIL = {
  duration: 3.3,      // detik untuk bar berjalan dari 0 ke 1 (v0.9.2: lebih cepat; dulu 5.0, awalnya 4.2)
  greenStart: 0.44,   // awal zona hijau (v0.8.1: zona lebih lebar)
  greenEnd: 0.76,     // akhir zona hijau
};

// Berapa kali tap "Aduk" untuk menyeduh minuman saset
export const STIR_TAPS = 1; // v0.35: 1 tap (dulu 2, awalnya 4) — kurangi tap per pesanan

// ---------- Waktu ----------
export const TIME = {
  startHour: 18,          // buka 18.00
  endHour: 27,            // tutup 03.00 (= 24 + 3)
  lastCustomerHour: 26.5, // tidak ada pelanggan baru setelah 02.30
  realSecondsPerShift: 420, // 1 shift (9 jam game) = 7 menit nyata (v0.8.1: dulu 4,5 menit)
};

// ---------- Pelanggan ----------
export const CUSTOMER = {
  walkSpeed: 2.4,        // unit dunia per detik
  basePatience: 62,      // detik menunggu setelah duduk (v0.8.1: dulu 42)
  queuePatience: 45,     // detik menunggu di antrean (v0.8.1: dulu 30)
  eatTime: 5.5,          // detik makan
  maxQueue: 3,
  rookieDays: 7,          // v0.35: hari 1–7 pelanggan lebih sabar
  rookiePatience: 1.2,
  autoCleanAfter: 10,     // v0.35: meja kotor dilap sendiri setelah 10 detik dibiarkan
  // Peluang muncul per detik, dikalikan kurva jam ramai di bawah
  baseSpawnPerSec: 0.062, // v0.8.1: dulu 0.11 (pelanggan lebih jarang, total per shift sedikit berkurang)
};

// Kurva keramaian: indeks = jam (18..26), nilai = pengali
export const RUSH_CURVE = {
  18: 0.6, 19: 1.0, 20: 1.4, 21: 1.5, 22: 1.2, 23: 1.0, 24: 1.3, 25: 0.9, 26: 0.5,
};

// ---------- Ekonomi ----------
export const ECONOMY = {
  startMoney: 50000,
  startRating: 3.0,
  ratingLerp: 0.12,     // seberapa cepat rating bergeser ke bintang terbaru
  saveKey: 'warmindo-sim-save-v1',
  autosaveEvery: 15,    // detik: simpan otomatis selama shift
};

// ---------- Tata letak dunia (koordinat Three.js, y = atas) ----------
export const LAYOUT = {
  seats: [ // kursi plastik di depan meja, pelanggan duduk menghadap gerobak
    { x: -2.25, z: 2.65 },
    { x: -0.75, z: 2.65 },
    { x:  0.75, z: 2.65 },
    { x:  2.25, z: 2.65 },
  ],
  extraSeats: [ // kursi tambahan di bawah tenda terpal (upgrade)
    { x: 3.75, z: 2.65 },
    { x: 5.25, z: 2.65 },
  ],
  queue: [ // titik antre di trotoar depan, dekat kerb
    { x: 2.6, z: 3.75 },
    { x: 3.5, z: 3.85 },
    { x: 4.4, z: 3.95 },
  ],
  spawnLeft:  { x: -13, z: 4.6 },
  spawnRight: { x:  13, z: 4.6 },
  sidewalkZ: 4.0,
  player: { x: 0.55, z: -1.0 },
};

// ---------- Performa (HP) ----------
// v0.17.1: fitur dibuka bertahap supaya pemain baru tidak kewalahan
export const UNLOCK = {
  events: 2,      // gas habis, pengamen, mati lampu
  online: 3,      // pesanan ojol online
  bon: 4,         // pelanggan ngutang
  qris: 5,        // v0.38: bukti QRIS (dulu sejak malam pertama)
  // razia: NIGHT.raziaFromDay
};
export const UNLOCK_NEWS = {
  2: '🆕 Mulai malam ini: <b>kejadian tak terduga</b> — gas habis, pengamen, mati lampu. Tetap tenang!',
  3: '🆕 Mulai malam ini: <b>📱 pesanan online</b> dari aplikasi ojol. Terima, masak, serahkan ke driver.',
  4: '🆕 Mulai malam ini: <b>📒 pelanggan ngutang</b>. Boleh dikasih bon, tapi tagih besok paginya!',
  5: '🆕 Mulai malam ini: <b>pembayaran QRIS</b>. Cocokkan nama, jumlah & waktunya — ada yang palsu!',
};

// v0.16: kualitas grafis (dipilih di menu Jeda; disimpan di localStorage 'warmindo-gfx')
export const GFX = {
  rendah: { label: 'Hemat', pr: 1,    shadow: 1024, soft: false, fps: 30 },   // v0.36: model ringan + 30 fps stabil (hemat baterai)
  sedang: { label: 'Sedang', pr: 1.5,  shadow: 1024, soft: true },
  tinggi: { label: 'Tinggi (HD)', pr: 2.25, shadow: 2048, soft: true },
};

export const PERF = {
  maxPixelRatio: 2,      // batas devicePixelRatio renderer
  minPixelRatio: 1,      // batas bawah saat kualitas diturunkan otomatis
  maxFps: 60,            // layar 90/120 Hz tetap dirender ~60 fps (hemat baterai)
  slowFrameMs: 24,       // rata-rata frame > 24 ms (≈ <42 fps) → turunkan kualitas
  sampleFrames: 90,      // jumlah frame untuk menghitung rata-rata
};

// ---------- Tahap 7: Cabang (prestige) ----------
// Lokasi 0 = warung pertama. Tiap ekspansi pindah ke cabang berikutnya.
export const BRANCHES = [
  { id: 0, name: 'Warung Pertama',      icon: '🏠', sky: '#0b1222', hemiSky: '#7f93cc', hemiGround: '#3a2c20', moon: '#9fb2ff', lamp: '#ffae5c' },
  { id: 1, name: 'Pinggir Kampus',      icon: '🎓', sky: '#0b1a16', hemiSky: '#8fd1b4', hemiGround: '#2c3a24', moon: '#a8ffe0', lamp: '#ffd27a' },
  { id: 2, name: 'Depan Stasiun',       icon: '🚉', sky: '#180d24', hemiSky: '#b994e6', hemiGround: '#3a1f3a', moon: '#e0a8ff', lamp: '#ff7ad9' },
  { id: 3, name: 'Kawasan Perkantoran', icon: '🏢', sky: '#06131d', hemiSky: '#86cdee', hemiGround: '#1c2c3a', moon: '#bfefff', lamp: '#9fe3ff' },
];
export const PRESTIGE = {
  omzetNeeded: 3200000,  // v0.18: omzet cabang pertama (dulu 2,5 jt — hasil simulasi ekonomi: terlalu cepat)
  needGrow: 0.8,
  minDays: 7,
  assistAfter: 10,       // v0.20: setelah 10 hari di satu lokasi, syarat omzet turun 2%/hari (maks 20%)            // v0.20: minimal hari beroperasi di satu lokasi sebelum ekspansi         // v0.19: tiap cabang berikutnya butuh +80% omzet (3,2 jt → 5,8 jt → 8,3 jt)
  priceBonus: 0.3,       // +30% harga jual semua menu per cabang yang dibuka (permanen)
};

// ---------- Tahap 7: Misi harian ----------
/** Omzet yang dibutuhkan untuk membuka cabang ke-(branch+1). */
export const omzetFor = (branch) => Math.round(PRESTIGE.omzetNeeded * (1 + PRESTIGE.needGrow * branch) / 100000) * 100000;

// ---------- v0.19: event mingguan & ciri khas pelanggan tiap cabang ----------
export const WEEKLY = {
  every: 7, firstDay: 6,
  themes: [
    { id: 'malmingguan', icon: '💑', name: 'Malam Minggu', desc: 'Muda-mudi nongkrong: pelanggan +35%.', spawn: 1.35, weights: { mahasiswa: 1.4 } },
    { id: 'gajian', icon: '💸', name: 'Tanggal Gajian', desc: 'Dompet lagi tebal: tip +30%.', tip: 1.3, spawn: 1.1 },
    { id: 'pasarmalam', icon: '🎡', name: 'Pasar Malam', desc: 'Keramaian dari lapangan: pelanggan +20%, vlogger berdatangan.', spawn: 1.2, weights: { vlogger: 2.5 } },
    { id: 'festival', icon: '🎪', name: 'Festival Kuliner', desc: 'Harga jual +15% semalam. Jaga kualitas!', price: 1.15, spawn: 1.1 },
  ],
};
// pengali bobot arketipe per cabang (0 = Warung Pertama … 3 = Perkantoran)
export const BRANCH_MIX = {
  1: { mahasiswa: 1.5, skripsi: 1.6 },
  2: { ojol: 1.4, penumpang: 1 },
  3: { karyawan: 1, vlogger: 1.3, mahasiswa: 0.6 },
};

// v0.19: tujuan akhir — omzet di cabang terakhir; lalu Mode Juragan (tantangan harian)
export const ENDING = { omzet: 6000000, minDays: 5, tokens: 20, challengeBase: 50000, challengeStep: 15000 };

export const QUESTS_PER_DAY = 3;
// v0.38: misi 3 malam pertama dipilih khusus (mudah → menantang) supaya upgrade pertama cepat terbeli
export const STARTER_QUESTS = {
  1: [['layani', 6, 25000], ['sempurna', 3, 15000], ['goreng', 3, 8000]],
  2: [['sempurna', 6, 20000], ['esteh', 4, 12000], ['bersih', 3, 10000]],
  3: [['layani', 18, 30000], ['aldente', 6, 18000], ['tip', 10000, 12000]],
};
export const NIGHT_SPEED = { 1: 1.6, 2: 1.25 };   // malam awal lebih singkat (±4,5 & 5,5 menit)
// v0.38: beruntun sajian ≥4★ oleh pemain → tip tambahan
export const COMBO = { from: 3, tip: 0.015, max: 8 };

// ---------- Tahap 7: Iklan berhadiah ----------
export const ADS = {
  // v0.40: unit AdMob "Warmindo Reward" (Fermi Mirza Studio). Selama testing: true, SDK tetap menayangkan iklan contoh Google.
  rewardedAdUnitId: 'ca-app-pub-1201574923407303/9399942204',
  testing: true,           // RILIS PRODUKSI: set false. Selama uji internal/tertutup biarkan true supaya penguji tidak mengklik iklan asli
  simulateSeconds: 3,      // durasi iklan simulasi (sebelum SDK AdMob terpasang)
  emergencyCash: 25000,    // "Suntikan Modal Darurat"
  emergencyBelow: 10000,   // tombol muncul jika saldo di bawah ini
  emergencyPerDay: 2,
  // v0.37: jatah per hari (tanggal HP). Semua iklan pilihan pemain, tidak pernah muncul sendiri.
  caps: { total: 12, laporan: 6, darurat: 4, setoran: 3, token: 2, misi: 2 },
};

// ---------- v0.37: Tur Nusantara (setelah tamat) ----------
// mod: spawn/patience/tip = tambahan (0.1 = +10%), price = pengali harga, rain = pengali peluang gerimis, mix = pengali jenis pelanggan
export const CITIES = [
  { id: 'bandung', name: 'Bandung', icon: '⛰️', tag: 'Dingin & sering gerimis', recipe: 'kocok', desc: 'Udara dingin: mie kuah laris, hujan lebih sering, pelanggan betah menunggu.',
    sky: '#0c1826', hemiSky: '#9db8d8', hemiGround: '#26323a', moon: '#c8dcff', lamp: '#ffc98a', mod: { patience: 0.1, rain: 1.6, mix: { skripsi: 1.3 } } },
  { id: 'jogja', name: 'Yogyakarta', icon: '🎭', tag: 'Kota pelajar, harga miring', recipe: 'lethek', desc: 'Ramai sekali, tapi harga jual turun 12%. Mahasiswa mendominasi.',
    sky: '#1a1408', hemiSky: '#d8bd8c', hemiGround: '#3a2c18', moon: '#ffe6b0', lamp: '#ffb44a', mod: { spawn: 0.25, price: 0.88, mix: { mahasiswa: 1.7, skripsi: 1.3 } } },
  { id: 'surabaya', name: 'Surabaya', icon: '🦈', tag: 'Panas & serba cepat', recipe: 'suroboyo', desc: 'Pelanggan ramai tapi tidak sabaran. Abang ojol datang terus.',
    sky: '#1d0f12', hemiSky: '#e0a48c', hemiGround: '#3a2020', moon: '#ffc4a8', lamp: '#ff9a5a', mod: { spawn: 0.15, patience: -0.15, tip: 0.1, mix: { ojol: 1.6 } } },
  { id: 'medan', name: 'Medan', icon: '🌋', tag: 'Tegas tapi royal', recipe: 'gomak', desc: 'Tip jauh lebih besar kalau puas, tapi kesabaran pelanggan tipis.',
    sky: '#170c1e', hemiSky: '#b79ae0', hemiGround: '#33233a', moon: '#e2c0ff', lamp: '#ff8f6a', mod: { tip: 0.4, patience: -0.2, mix: { karyawan: 1.3 } } },
  { id: 'makassar', name: 'Makassar', icon: '⛵', tag: 'Malam di tepi pantai', recipe: 'titi', desc: 'Orang pesisir berani bayar lebih: harga jual naik 10%, tapi pelanggan lebih sedikit.',
    sky: '#07171c', hemiSky: '#8cd4d0', hemiGround: '#1c3236', moon: '#b8fff4', lamp: '#ffd98a', mod: { price: 1.1, spawn: -0.08 } },
  { id: 'denpasar', name: 'Denpasar', icon: '🌺', tag: 'Vlogger & wisatawan', recipe: 'plecing', desc: 'Food vlogger di mana-mana. Layani sempurna supaya viral dan banjir tip.',
    sky: '#1c0d1a', hemiSky: '#f0a8c8', hemiGround: '#38222c', moon: '#ffd0e8', lamp: '#ffb0a0', mod: { tip: 0.2, mix: { vlogger: 2.2, mahasiswa: 0.6 } } },
];
export const TOUR = {
  cost: 4000000, costGrow: 0.35,        // biaya pindah kota = tempat uang akhir permainan dipakai
  omzet: 8000000, omzetGrow: 0.2,       // target omzet kota ke-n
  khas: 16, five: 45, reliefAfter: 7, relief: 3, fiveMin: 15,   // v0.39: lewat 7 hari di satu kota, target bintang 5 turun 3/hari (pemain santai tidak mentok)
  tokens: 10, prize: 0.12,
  bonusOf: (n) => 1 + 0.08 * Math.min(6, n) + 0.04 * Math.max(0, n - 6),   // bonus harga dari total bintang
};
// ---------- v0.37: Jalur Juragan (gratis, 28 hari) ----------
export const JALUR = { weeks: 4, tiers: 20, perTier: 80, ptsQuest: 10, ptsNight: 10, ptsLogin: 20, ptsWeek: 80, money: 15000, skin: 'batik' };
// ---------- v0.37: setoran cabang saat game ditutup ----------
// v0.39: "Modal Cabang" = tempat menaruh uang berlebih; tiap tingkat menambah setoran (hasil simulasi: uang menumpuk ratusan juta)
export const SETORAN = { perBranch: 6000, perStar: 5000, maxHours: 8, minShow: 5000, upMult: 0.3, upMax: 12, upBase: 1500000, upGrow: 1.35 };
export const upCost = (lv) => Math.round(SETORAN.upBase * Math.pow(SETORAN.upGrow, lv) / 100000) * 100000;

// ---------- Tahap 7: Tutorial ----------
export const TUTORIAL = {
  boilSlow: 0.55,          // jarum rebus lebih lambat saat tutorial
};

// =====================================================================
// TAHAP 8 — Meta-game & retensi
// =====================================================================

// ---------- Absen harian 30 hari ----------
// Tiap hari ke-7 (7, 14, 21, 28): dekorasi spesial. Hari ke-30: Tema Sultan Emas.
export const DECOR = {
  lampuhias: { id: 'lampuhias', name: 'Lampu Hias Kelap-kelip', icon: '✨' },
  tanaman:   { id: 'tanaman',   name: 'Pot Lidah Mertua',       icon: '🪴' },
  radio:     { id: 'radio',     name: 'Radio Jadul',            icon: '📻' },
  umbul:     { id: 'umbul',     name: 'Umbul-umbul Merah Putih', icon: '🎌' },
};
export const LOGIN_REWARDS = Array.from({ length: 30 }, (_, i) => {
  const d = i + 1;
  if (d === 30) return { day: d, skin: 'sultan', label: 'Tema Sultan Emas' };
  if (d % 7 === 0) return { day: d, decor: ['lampuhias', 'tanaman', 'radio', 'umbul'][d / 7 - 1] };
  const money = 5000 + Math.floor(i / 7) * 5000 + (d % 7) * 1000;
  return { day: d, money, tokens: d % 7 === 3 || d % 7 === 6 ? 2 : 1 };
});

// ---------- Gacha & album koleksi nostalgia ----------
// bonus: tip | patience | price | cost | spawn | green (zona Al Dente lebih lebar) | cat (detik hoki)
export const GACHA = { cost: 1, dupRefund: { biasa: 5000, langka: 12000, legendaris: 30000 } };
export const COLLECTION = [
  { id: 'rengginang', name: 'Kaleng Biskuit Isi Rengginang', icon: '🥫', rarity: 'biasa',      bonus: 'tip',      value: 0.05, desc: '+5% tip' },
  { id: 'belimbing',  name: 'Gelas Belimbing',               icon: '🥛', rarity: 'biasa',      bonus: 'patience', value: 0.05, desc: '+5% kesabaran pelanggan' },
  { id: 'kipas',      name: 'Kipas Angin Legendaris',        icon: '🌀', rarity: 'langka',     bonus: 'patience', value: 0.08, desc: '+8% kesabaran pelanggan' },
  { id: 'orengemoy',  name: 'Kucing Oren Gemoy',             icon: '🐈', img: 'assets/ui/por_kucing.png', rarity: 'langka',     bonus: 'cat',      value: 30,   desc: '+30 detik buff Hoki' },
  { id: 'termos',     name: 'Termos Hijau Jadul',            icon: '🧉', rarity: 'biasa',      bonus: 'tip',      value: 0.05, desc: '+5% tip' },
  { id: 'radio',      name: 'Radio Transistor',              icon: '📻', rarity: 'biasa',      bonus: 'spawn',    value: 0.05, desc: '+5% pelanggan datang' },
  { id: 'tikar',      name: 'Tikar Pandan',                  icon: '🧺', rarity: 'biasa',      bonus: 'patience', value: 0.05, desc: '+5% kesabaran pelanggan' },
  { id: 'bakiak',     name: 'Bakiak Kayu',                   icon: '🩴', rarity: 'langka',     bonus: 'price',    value: 0.04, desc: '+4% harga jual' },
  { id: 'celengan',   name: 'Celengan Ayam Tanah Liat',      icon: '🐓', rarity: 'biasa',      bonus: 'tip',      value: 0.05, desc: '+5% tip' },
  { id: 'teko',       name: 'Teko Blirik',                   icon: '🫖', rarity: 'langka',     bonus: 'cost',     value: 0.06, desc: '−6% modal bahan' },
  { id: 'taplak',     name: 'Taplak Kotak-kotak',            icon: '🟥', rarity: 'langka',     bonus: 'green',    value: 0.04, desc: 'Zona Al Dente +4% lebih lebar' },
  { id: 'tvtabung',   name: 'TV Tabung 14 Inci',             icon: '📺', rarity: 'legendaris', bonus: 'spawn',    value: 0.12, desc: '+12% pelanggan datang' },
];
export const RARITY_WEIGHT = { biasa: 10, langka: 5, legendaris: 2 };

// ---------- Bos mingguan: Kritikus Kuliner ----------
export const CRITIC = {
  everyDays: 7,          // hari 7, 14, 21, ...
  arriveHour: 19.5,      // datang sekitar 19.30
  courses: 2,            // 2 hidangan beruntun, wajib Al Dente & sesuai pesanan
  failRating: 0.35,      // rating turun jika gagal ("review pedas")
  winPay: 2.5,           // bayaran = harga × 2,5 jika berhasil
  viralDays: 2,          // hadiah: buff "Warung Viral" 2 hari penuh
  viralSpawnMult: 1.6,
};

// ---------- Tema warung (kosmetik) ----------
export const SKINS = {
  klasik: { id: 'klasik', name: 'Klasik', desc: 'Gerobak tosca, tenda biru, bohlam kuning hangat.', price: 0, icon: '🏮',
    body: '#178a8f', bodyDark: '#0f6266', trim: '#ffd21f', roof: '#c62828', pole: '#cfd3d6', tarp: '#1e6fd9',
    bulb: '#ffc46b', bulbMesh: '#fff3c4', bulbIntensity: 16, banner: 'klasik', swatch: ['#178a8f', '#c62828', '#ffd21f'] },
  cyber: { id: 'cyber', name: 'Cyberpunk Tongkrongan', desc: 'Gerobak hitam, lampu neon magenta & cyan.', price: 150000, icon: '🌃',
    body: '#16161d', bodyDark: '#0a0a10', trim: '#00f0ff', roof: '#1f1030', pole: '#ff2fd6', tarp: '#5b1a8f',
    bulb: '#ff3fd8', bulbMesh: '#ff9cf0', bulbIntensity: 18, banner: 'cyber', neon: true, swatch: ['#16161d', '#ff2fd6', '#00f0ff'] },
  sultan: { id: 'sultan', name: 'Sultan Emas', desc: 'Gerobak emas, lampu terang benderang.', price: 300000, icon: '👑',
    body: '#c9a227', bodyDark: '#8a6d12', trim: '#fff1a8', roof: '#7a1020', pole: '#ffd75e', tarp: '#b8860b',
    bulb: '#fff2d0', bulbMesh: '#ffffff', bulbIntensity: 28, banner: 'sultan', swatch: ['#c9a227', '#7a1020', '#fff1a8'] },
  // v0.37: hadiah tingkat 20 Jalur Juragan (tidak dijual). Memakai gerobak HD yang diwarnai ulang.
  batik: { id: 'batik', name: 'Batik Sogan', desc: 'Gerobak cokelat sogan, lampu kuning tembaga.', price: 0, reward: 'Hadiah tingkat 20 Jalur Juragan', icon: '🟤', hdTint: '#c08a5a',
    body: '#7a4a26', bodyDark: '#4a2a14', trim: '#e8c07a', roof: '#5a3018', pole: '#d8b48a', tarp: '#6a3c1c',
    bulb: '#ffb45a', bulbMesh: '#ffe0a8', bulbIntensity: 20, banner: 'klasik', swatch: ['#7a4a26', '#e8c07a', '#4a2a14'] },
  // v0.38: tema hadiah event musiman (tidak dijual)
  kembang: { id: 'kembang', name: 'Kembang Api', desc: 'Gerobak ungu malam, lampu keemasan.', price: 0, reward: 'Hadiah event Tahun Baru', icon: '🎆', hdTint: '#b9a4ff',
    body: '#7a4a26', bodyDark: '#4a2a14', trim: '#e8c07a', roof: '#5a3018', pole: '#d8b48a', tarp: '#6a3c1c',
    bulb: '#ffe08a', bulbMesh: '#ffe0a8', bulbIntensity: 20, banner: 'klasik', swatch: ['#6a55c8', '#ffd84a', '#ff7ae6'] },
  imlek: { id: 'imlek', name: 'Lampion Merah', desc: 'Merah menyala dengan lampu lampion.', price: 0, reward: 'Hadiah event Imlek', icon: '🏮', hdTint: '#ff7a62',
    body: '#7a4a26', bodyDark: '#4a2a14', trim: '#e8c07a', roof: '#5a3018', pole: '#d8b48a', tarp: '#6a3c1c',
    bulb: '#ff9a4a', bulbMesh: '#ffe0a8', bulbIntensity: 20, banner: 'klasik', swatch: ['#c81e18', '#ffcf3a', '#8a0f0a'] },
  ramadan: { id: 'ramadan', name: 'Malam Ramadan', desc: 'Hijau teduh, lampu lentera hangat.', price: 0, reward: 'Hadiah event Ramadan', icon: '🌙', hdTint: '#a8d8a8',
    body: '#7a4a26', bodyDark: '#4a2a14', trim: '#e8c07a', roof: '#5a3018', pole: '#d8b48a', tarp: '#6a3c1c',
    bulb: '#ffd06a', bulbMesh: '#ffe0a8', bulbIntensity: 20, banner: 'klasik', swatch: ['#14603a', '#ffd84a', '#f4f1dc'] },
  lebaran: { id: 'lebaran', name: 'Ketupat Lebaran', desc: 'Hijau ketupat muda, lampu terang.', price: 0, reward: 'Hadiah event Lebaran', icon: '🕌', hdTint: '#d2f0a0',
    body: '#7a4a26', bodyDark: '#4a2a14', trim: '#e8c07a', roof: '#5a3018', pole: '#d8b48a', tarp: '#6a3c1c',
    bulb: '#fff0b8', bulbMesh: '#ffe0a8', bulbIntensity: 20, banner: 'klasik', swatch: ['#7cc242', '#ffd84a', '#2f9a5a'] },
  merdeka: { id: 'merdeka', name: 'Merah Putih', desc: 'Merah putih semarak 17-an.', price: 0, reward: 'Hadiah event 17 Agustus', icon: '🇮🇩', hdTint: '#ffb0a8',
    body: '#7a4a26', bodyDark: '#4a2a14', trim: '#e8c07a', roof: '#5a3018', pole: '#d8b48a', tarp: '#6a3c1c',
    bulb: '#fff4e8', bulbMesh: '#ffe0a8', bulbIntensity: 20, banner: 'klasik', swatch: ['#e01b1b', '#ffffff', '#b01010'] },
};

// =====================================================================
// v0.9 — Variasi gameplay
// =====================================================================

// ---------- Camilan (alat dibeli di Toko, bahan dari stok grosir) ----------
// cook: 'flip' = panggang dua sisi (tap BALIK lalu ANGKAT di zona emas)
//       'fry'  = celup ke minyak, angkat saat keemasan, lalu tiriskan
export const SNACKS = {
  rotibakar: { id: 'rotibakar', name: 'Roti Bakar Cokelat', icon: '🍞', price: 10000, cost: 3000, stock: 'roti',   tool: 'panggangan', cook: 'flip' },
  pisgor:    { id: 'pisgor',    name: 'Pisang Goreng',      icon: '🍌', price: 7000,  cost: 2000, stock: 'pisang', tool: 'wajan',      cook: 'fry' },
};
export const SNACK_COOK = {
  sideTime: 2.5,              // detik satu sisi roti dari mentah ke gosong
  fryTime: 3.2,               // detik pisang dari pucat ke gosong
  zone: [0.5, 0.8],           // zona keemasan
  drainTaps: 3,               // tap TIRISKAN
  orderChance: 0.28,          // peluang pesanan menyertakan camilan (jika alat dimiliki)
};

// ---------- Stok bahan & Belanja Grosir ----------
// unit = harga grosir per porsi (lebih murah dari eceran), pack = isi 1 pak
export const STOCK = {
  items: {
    goreng: { name: 'Mie Goreng',  icon: '🍝', unit: 2000, pack: 10 },
    kuah:   { name: 'Mie Kuah',    icon: '🍜', unit: 2000, pack: 10 },
    telur:  { name: 'Telor',       icon: '🥚', unit: 1200, pack: 10 },
    sayur:  { name: 'Sayur',       icon: '🥬', unit: 600,  pack: 8, spoil: 0.5 },   // layu: separuh terbuang tiap malam
    saset:  { name: 'Saset Minum', icon: '🧃', unit: 800,  pack: 12 },
    kornet: { name: 'Kornet',      icon: '🥫', unit: 1800, pack: 6, needs: 'kornet' },
    keju:   { name: 'Keju',        icon: '🧀', unit: 1600, pack: 6, needs: 'keju' },
    bakso:  { name: 'Bakso',       icon: '🍡', unit: 2000, pack: 6, needs: 'bakso' },
    roti:   { name: 'Roti Tawar',  icon: '🍞', unit: 2400, pack: 6, needs: 'panggangan' },
    pisang: { name: 'Pisang',      icon: '🍌', unit: 1500, pack: 6, needs: 'wajan' },
  },
  starter: { goreng: 15, kuah: 15, telur: 12, sayur: 8, saset: 15 },  // stok awal pemain baru
  priceSwing: [0.85, 1.25],   // harga grosir harian naik-turun
  eceranMult: 1.6,            // stok habis → beli eceran di warung sebelah (lebih mahal)
  lowWarn: 2,                 // peringatan stok menipis
  haggle: { speed: 1.25, zones: [[0.42, 0.58, 0.2], [0.3, 0.7, 0.1]], failUp: 0.05 },
};

// ---------- Pesanan Ojol Online ----------
export const ONLINE = {
  firstDelay: 25,             // detik sebelum pesanan online pertama
  gap: [40, 80],              // jeda antar pesanan
  ringTime: 15,               // detik notifikasi sebelum hilang
  deadline: 80,               // detik untuk menyiapkan setelah diterima
  packCost: 1000,             // styrofoam + plastik
  fee: 0.1,                   // potongan aplikasi 10%
  fastTip: [1000, 3000],      // tip driver jika cepat (sisa waktu > 50%)
  rushHours: [19, 23],        // pesanan lebih sering di jam makan malam
};

// ---------- Kejadian malam baru ----------
export const NIGHT = {
  bonChance: { mahasiswa: 0.3, other: 0.05 },   // peluang pelanggan minta ngutang
  bonRepay: 0.6,              // peluang bon dibayar tiap pagi
  bonRunAway: 0.1,            // peluang bon raib tiap pagi
  bonMaxDays: 5,
  bonThanks: 0.1,             // bayar bon + 10% terima kasih
  bonRefusePay: 0.6,          // ditolak: bayar receh 60%
  blackoutDrain: 1.7,         // pelanggan cepat kesal saat gelap
  blackoutTime: 55,           // PLN menyala lagi sendiri
  candleCost: 2000, candleDrain: 1.2, candleTime: 25,
  gensetPulls: 4,
  raziaWarn: 22,              // detik untuk merapikan lapak
  raziaFine: 25000,
  raziaQuiet: 12,             // detik tak ada pelanggan baru saat petugas lewat
  raziaFromDay: 5,
};

// =====================================================================
// v0.12 — Jelajah kota siang hari (karakter utama bebas bergerak)
// Koordinat dunia: warung di x≈0; jalan raya z≈8; trotoar z≈4.
// =====================================================================
export const DAY = {
  startHour: 6, endHour: 17.5,   // siang 06.00 → 17.30, lalu pilih buka warung / libur
  realSeconds: 360,              // 11,5 jam game = 6 menit nyata
  walkSpeed: 3.6, rideSpeed: 8.0, runSpeed: 6.2, runAfter: 1.1,   // v0.20.2: lari setelah 1,1 dtk jalan terus
  bounds: { x0: -50, x1: 50, z0: -4.4, z1: 11.4 },
  energyMax: 100,
  napHours: 2, napEnergy: 40,    // tidur siang
};

export const TOWN = {
  warung: { x: 0.6, z: 3.2, name: 'Warung', icon: '🏪' },
  ojek:   { x: -16, z: 1.2, name: 'Pangkalan Ojek', icon: '🛵' },
  pasar:  { x: -34, z: 0.5, gate: { x: -34, z: 3.3 }, name: 'Pasar Tradisional', icon: '🧺' },
  kos:    { x: 20, z: -3.0, door: { x: 19.0, z: 0.7 }, name: 'Rumah Kos', icon: '🏠' },
  taman:  { x: 36, z: 0.5, x0: 29.5, x1: 42.5, z0: -4.2, z1: 5.0, name: 'Taman Warga', icon: '⚽' },
  // lapak pasar: jenis dagangan → stok yang dijual + pengali harga (lebih murah dari grosir pesan-antar)
  lapak: [
    { id: 'sembako', x: -38.2, z: -2.4, rot: 0, name: 'Lapak Sembako Bu Tini', items: ['goreng', 'kuah', 'saset'], mult: 0.9 },
    { id: 'telur',   x: -34.0, z: -2.4, rot: 0, name: 'Lapak Telur Pak Darto', items: ['telur'], mult: 0.88 },
    { id: 'sayur',   x: -29.8, z: -2.4, rot: 0, name: 'Lapak Sayur Mbok Yem', items: ['sayur'], mult: 0.85 },
    { id: 'daging',  x: -40.4, z: 1.2, rot: Math.PI / 2, name: 'Lapak Daging & Kaleng Koh Liong', items: ['kornet', 'bakso', 'keju'], mult: 0.9 },
    { id: 'roti',    x: -27.6, z: 1.2, rot: -Math.PI / 2, name: 'Lapak Roti & Buah Teh Euis', items: ['roti', 'pisang'], mult: 0.9 },
  ],
  grosirDelivery: 1.12,          // grosir pesan-antar dari layar koran: ongkir +12%
};

export const ACTIVITY = {
  ojek: { energy: 15, timeLimit: 45, base: 5000, perUnit: 320, fastTip: 3000, gameHours: 1.0 },
  penalti: { energy: 10, shots: 3, prizePerGoal: 5000, buffWin: 0.1, gameHours: 0.5 },
  brosur: { energy: 10, cost: 2000, time: 40, people: 5, buffEach: 0.03, gameHours: 0.75 },
  maxTownBuff: 0.3,              // maks bonus pelanggan malam ini dari promosi
  // ----- v0.14/15: minigame di tiap lokasi (sekali per hari, kecuali bakso) -----
  senam:    { beats: 20, perfect: 1.55, good: 0.8, travel: [2.6, 1.7], gap: [0.85, 0.55], window: 0.2, perfectWindow: 0.075, fever: 8, doubleChance: 0.12 },   // v0.20.1: tempo nyaman, naik hanya kalau pemain lancar
  rapikan:  { time: 25, items: 10, energy: 8, buff: 0.03 },              // kamar: seret barang ke tempatnya
  ayam:     { time: 25, flee: 3.15, cash: 15000, telur: 3, energy: 6 },  // pasar: tangkap ayam lepas (3D)
  telur:    { time: 25, energy: 6, perEgg: 400, maxEgg: 12 },            // pasar: tangkap telur (keranjang)
  cuci:     { time: 25, spots: 8, maxPay: 12000, energy: 8 },            // pangkalan ojek: semprot→sabun→lap (v0.34: 20rb → 12rb, terlalu besar dibanding minigame lain)
  nenek:    { cash: 10000, rating: 0.03, buff: 0.05, from: 7, to: 16 },  // depan warung: bantu nyebrang (3D)
  tinju:    { time: 45, energy: 10, prize: 10000, buff: 0.05, oppHp: 100, punch: 9, hitDmg: 16, blockDmg: 4, openTime: 1.1, windup: [0.85, 0.5], guard: [0.9, 1.8] },   // v0.21: sasana taman
  sewa:     { price: 6000, minutes: 90 },
  // v0.27: pasar — bantu Mbok Yem menimbang pas; nongkrong di pangkalan / pos kamling
  timbang:  { time: 45, energy: 6, perPerfect: 2500, perGood: 1000, diskon: 0.1, buff: 0.03 },
  nongkrong: { tick: 2.6, hours: 0.2, energy: 3, maxGain: 30, buff: 0.03 },   // v0.21: sewa motor di pangkalan (detik nyata = menit/1)
  mancing:  { time: 60, energy: 8, biteWindow: 0.75, green: [0.35, 0.78], buff: 0.04 },   // v0.22: empang dekat pangkalan ojek
  mangga:   { time: 35, energy: 6, hold: 0.45, start: 9, ripenRate: 0.1, ripenAfter: [2], rotAfter: 14, sting: 3, nest: { x: 0.8, y: 0.17 }, price: 1000, energy_gain: 6 },   // v0.22: pohon mangga halaman kos   // v0.21: sewa motor di pangkalan (detik nyata = menit/1)
  layangan: { time: 40, need: 3, energy: 8, prize: 8000, buff: 0.06 },   // v0.34: hadiah 5rb → 8rb   // taman: sambar tali lawan
  bakso:    { price: 12000, energy: 22 },                                // gerobak bakso keliling
  minum:    { energy: 5 },                                               // dispenser kamar
};
// v0.14: kamar kos (interior, jauh dari peta kota)
// v0.19.3: kota dipecah jadi beberapa peta (area). Berjalan ke ujung area → pindah (teleport) ke area sebelah.
// spawn: titik datang lewat 🗺️ Peta. Urutan = urutan di jalan (kiri → kanan).
export const ZONES = [
  { id: 'pasar',  icon: '🧺', name: 'Pasar Tradisional', x0: -46, x1: -25, spawn: { x: -34, z: 3.6 } },
  { id: 'ojek',   icon: '🛵', name: 'Pangkalan Ojek',    x0: -25, x1: -7,  spawn: { x: -14.5, z: 3.6 } },
  { id: 'warung', icon: '🏪', name: 'Area Warung',       x0: -7,  x1: 11,  spawn: { x: 1.8, z: 3.9 } },
  { id: 'kos',    icon: '🏠', name: 'Rumah Kos',         x0: 11,  x1: 28,  spawn: { x: 19, z: 1.6 } },
  { id: 'taman',  icon: '⚽', name: 'Taman Warga',       x0: 28,  x1: 46,  spawn: { x: 34, z: 1.5 } },
];

export const ROOM = { x: 0, z: -70, w: 7, d: 5.5 };

/** v0.27: tempat duduk nongkrong. lift = tinggi dudukan (bale pos kamling). */
export const SIT_SPOTS = {
  pangkalan: { name: 'Pangkalan Ojek', icon: '🛵', x: -16.3, z: 0.55, yaw: 0, lift: 0, standX: -16.3, standZ: 1.35 },
  kamling: { name: 'Pos Kamling', icon: '🛖', x: -12.0, z: -3.0, yaw: 0, lift: 0.42, standX: -12.0, standZ: -1.8 },
};

