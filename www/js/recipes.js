// =====================================================================
// recipes.js — Buku Resep Rahasia & harga pasar harian.
//
// Resep rahasia = kombinasi bahan tertentu. Begitu pemain meraciknya
// di nampan (atau mencampur saset yang tepat), resep TERBUKA permanen:
// pelanggan mulai memesannya dengan harga jual tinggi.
//
// Pasar: berita pagi bisa membuat modal cabai naik/turun untuk hari itu.
// =====================================================================
import { TOPPINGS, NEWS } from './config.js';

/**
 * noodle: 'goreng' | 'kuah' | null (bebas)
 * toppings: harus persis sama (tanpa topping lain)
 * mix: untuk resep minuman, dua saset yang dicampur
 */
export const RECIPES = [
  { id: 'internet', name: 'Mie Internet', icon: '📶', img: 'assets/ui/food_internet.png', noodle: null, toppings: ['telur', 'kornet'], price: 18000,
    hint: 'Mie apa saja, telor, dan daging kaleng. Sinyalnya kuat!' },
  { id: 'nyemek', name: 'Mie Nyemek Pedas', icon: '🥵', img: 'assets/ui/food_nyemek.png', noodle: 'kuah', toppings: ['telur', 'cabai', 'sayur'], price: 16000,
    hint: 'Kuah setengah, telor, sayur, dan yang bikin keringetan.' },
  { id: 'kejulumer', name: 'Mie Keju Lumer', icon: '🫠', img: 'assets/ui/food_kejulumer.png', noodle: 'goreng', toppings: ['telur', 'keju'], price: 18000,
    hint: 'Mie goreng, telor, dan sesuatu yang kuning & meleleh.' },
  { id: 'mercon', name: 'Mie Bakso Mercon', icon: '🧨', img: 'assets/ui/food_mercon.png', noodle: 'kuah', toppings: ['bakso', 'cabai'], price: 19000,
    hint: 'Kuah, bulat-bulat daging, dan ledakan pedas.' },
  { id: 'josu', name: 'Josu', icon: '⚡', img: 'assets/ui/food_josu.png', drink: 'josu', mix: ['energi', 'skm'], price: 9000,
    hint: 'Campur 2 saset: yang bikin melek + yang manis kental.' },
  // --- v0.24: resep rahasia baru (bocorannya bisa didapat dari pelanggan langganan) ---
  { id: 'setan', name: 'Mie Setan Level 5', icon: '😈', img: 'assets/ui/food_setan.png', noodle: 'goreng', toppings: ['cabai', 'sayur'], price: 13000,
    hint: 'Mie goreng, hijau-hijauan, dan api neraka. Tanpa telor!' },
  { id: 'sultan', name: 'Mie Sultan', icon: '💎', img: 'assets/ui/food_sultan.png', noodle: null, toppings: ['telur', 'keju', 'bakso'], price: 26000,
    hint: 'Telor, yang lumer, dan yang bulat. Tiga-tiganya mahal.' },
  { id: 'geprek', name: 'Mie Kornet Geprek', icon: '🔨', img: 'assets/ui/food_geprek.png', noodle: 'goreng', toppings: ['kornet', 'cabai'], price: 17000,
    hint: 'Goreng, daging kaleng, dan pedas yang digeprek.' },
  { id: 'tehtarik', name: 'Teh Tarik', icon: '🫖', img: 'assets/ui/food_tehtarik.png', drink: 'tehtarik', mix: ['teh', 'skm'], price: 7000,
    hint: 'Campur 2 saset: daun yang dicelup + manis kental.' },
  { id: 'begadang', name: 'Kopi Begadang', icon: '🦉', img: 'assets/ui/food_begadang.png', drink: 'begadang', mix: ['kopi', 'energi'], price: 8000,
    hint: 'Campur 2 saset: hitam pahit + yang bikin melek. Buat yang lembur.' },
  // --- v0.37: menu khas kota Tur Nusantara (terbuka otomatis saat warung pindah ke kota itu) ---
  { id: 'kocok', city: 'Bandung', name: 'Mie Kocok Bandung', icon: '🍜', img: 'assets/ui/ic_kuah.png', noodle: 'kuah', toppings: ['bakso', 'sayur'], price: 22000, hint: 'Menu khas Bandung.' },
  { id: 'lethek', city: 'Yogyakarta', name: 'Mie Lethek Jogja', icon: '🍝', img: 'assets/ui/ic_goreng.png', noodle: 'goreng', toppings: ['telur', 'sayur'], price: 20000, hint: 'Menu khas Yogyakarta.' },
  { id: 'suroboyo', city: 'Surabaya', name: 'Mie Goreng Suroboyo', icon: '🍝', img: 'assets/ui/ic_goreng.png', noodle: 'goreng', toppings: ['telur', 'bakso'], price: 23000, hint: 'Menu khas Surabaya.' },
  { id: 'gomak', city: 'Medan', name: 'Mie Gomak Medan', icon: '🍜', img: 'assets/ui/food_nyemek.png', noodle: 'kuah', toppings: ['cabai', 'kornet'], price: 23000, hint: 'Menu khas Medan.' },
  { id: 'titi', city: 'Makassar', name: 'Mie Titi Makassar', icon: '🍝', img: 'assets/ui/ic_goreng.png', noodle: 'goreng', toppings: ['bakso', 'sayur'], price: 24000, hint: 'Menu khas Makassar.' },
  { id: 'plecing', city: 'Denpasar', name: 'Mie Plecing Bali', icon: '🍝', img: 'assets/ui/food_setan.png', noodle: 'goreng', toppings: ['telur', 'sayur', 'cabai'], price: 24000, hint: 'Menu khas Denpasar.' },
];

/** Saset yang bisa dicampur di menu "Racik Campuran". */
export const SACHETS = {
  energi: { id: 'energi', name: 'Minuman Energi', icon: '🔋', cost: 2500 },
  skm:    { id: 'skm',    name: 'Susu Kental Manis', icon: '🥫', cost: 1500 },
  kopi:   { id: 'kopi',   name: 'Kopi Saset', icon: '☕', cost: 1200 },
  teh:    { id: 'teh',    name: 'Teh Celup', icon: '🍵', cost: 800 },
};

/** Hasil campuran 2 saset: id minuman. */
export function mixResult(a, b) {
  const pair = [a, b].sort().join('+');
  if (pair === 'energi+skm') return 'josu';
  if (pair === 'kopi+skm') return 'kopisusu';
  if (pair === 'skm+teh') return 'tehtarik';     // v0.24
  if (pair === 'energi+kopi') return 'begadang'; // v0.24
  return 'aneh';
}

/** Cek apakah isi nampan cocok dengan resep mie rahasia. */
export function matchNoodleRecipe(tray) {
  if (!tray.noodle) return null;
  const have = [...tray.toppings].sort().join(',');
  return RECIPES.find(r => !r.drink &&
    (r.noodle === null || r.noodle === tray.noodle.type) &&
    [...r.toppings].sort().join(',') === have) || null;
}

/** Resep yang semua bahannya sudah tersedia (topping premium mungkin terkunci). */
export function recipeAvailable(r, isAvail) {
  if (r.drink) return true;
  return r.toppings.every(t => isAvail(TOPPINGS[t]));
}

// ---------------------------------------------------------------------
// Pasar harian
// ---------------------------------------------------------------------
export const market = {
  cabaiMult: 1,
  headline: null,

  /** Gulir berita pagi untuk hari baru. */
  roll() {
    const r = Math.random();
    if (r < NEWS.cabaiUpChance) {
      this.cabaiMult = NEWS.cabaiUpMult;
      this.headline = { kind: 'up', title: 'Harga Cabai Melonjak!', body: `Pedagang pasar: stok cabai rawit menipis. Modal topping cabai hari ini naik ${NEWS.cabaiUpMult}× lipat. Pikir-pikir dulu sebelum nambah cabai…` };
    } else if (r < NEWS.cabaiUpChance + NEWS.cabaiDownChance) {
      this.cabaiMult = NEWS.cabaiDownMult;
      this.headline = { kind: 'down', title: 'Panen Raya, Harga Cabai Anjlok', body: 'Petani panen besar. Modal topping cabai hari ini cuma setengah harga!' };
    } else {
      this.cabaiMult = 1;
      const fluff = [
        ['Warga Kompak Ronda Malam', 'Pos ronda ramai, bapak-bapak siap mampir ngopi.'],
        ['Tanggal Tua Melanda', 'Mahasiswa mulai berhemat. Mie polos jadi andalan.'],
        ['Ojol Ramai Orderan', 'Abang ojol butuh kopi buat begadang malam ini.'],
        ['Konten Kuliner Lagi Tren', 'Food vlogger berburu warung pinggir jalan yang autentik.'],
      ];
      const [t, b] = fluff[Math.floor(Math.random() * fluff.length)];
      this.headline = { kind: 'normal', title: t, body: b + ' Harga cabai stabil.' };
    }
  },

  /** Modal topping setelah efek pasar. */
  toppingCost(id) {
    const base = TOPPINGS[id].cost;
    return id === 'cabai' ? Math.round(base * this.cabaiMult / 100) * 100 : base;
  },
};
