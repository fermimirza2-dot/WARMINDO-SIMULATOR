// =====================================================================
// achievements.js — Gelar kocak. Syarat dicek dari statistik seumur
// hidup (econ.life) yang ikut tersimpan di localStorage.
// =====================================================================

export const ACHIEVEMENTS = [
  { id: 'pemula',    icon: '🍜', title: 'Buka Lapak Perdana',  desc: 'Layani pelanggan pertama.',             test: (l) => l.served >= 1 },
  { id: 'rajamicin', icon: '👑', title: 'Raja Micin',          desc: 'Sajikan 50 porsi mie.',                 test: (l) => l.served >= 50 },
  { id: 'aldente',   icon: '🎯', title: 'Al Dente Sejati',     desc: '10 sajian sempurna dalam satu malam.',  test: (l, e) => e.stats.perfect >= 10 },
  { id: 'pawang',    icon: '🎸', title: 'Pawang Pengamen',     desc: 'Sawer 3 pengamen.',                     test: (l) => l.sawer >= 3 },
  { id: 'antiqris',  icon: '🕵️', title: 'Anti QRIS Palsu',     desc: 'Bongkar 3 bukti transfer palsu.',       test: (l) => l.scamCaught >= 3 },
  { id: 'montir',    icon: '⛽', title: 'Montir Tabung Melon',  desc: 'Nyalakan lagi kompor 3 kali.',          test: (l) => l.gasFixed >= 3 },
  { id: 'fyp',       icon: '📱', title: 'Masuk FYP',           desc: 'Bikin warung viral.',                   test: (l) => l.viral >= 1 },
  { id: 'babukucing',icon: '🐱', title: 'Babu Kucing Oren',    desc: 'Kasih makan si Oren 5 kali.',           test: (l) => l.catFed >= 5 },
  { id: 'skripsi',   icon: '🎓', title: 'Penyelamat Skripsi',  desc: 'Bagi password Wi-Fi 5 kali.',           test: (l) => l.wifi >= 5 },
  { id: 'komentator',icon: '⚽', title: 'Komentator Dadakan',  desc: 'Saksikan 5 gol saat Nobar Timnas.',     test: (l) => l.goals >= 5 },
  { id: 'kokirahasia',icon: '📖', title: 'Koki Rahasia',       desc: 'Temukan 3 resep rahasia.',              test: (l, e) => e.recipes.size >= 3 },
  { id: 'masterresep',icon: '🧑‍🍳', title: 'Master Resep Warmindo', desc: 'Temukan semua resep rahasia.',     test: (l, e) => e.recipes.size >= 5 },
  { id: 'pawanghujan',icon: '☔', title: 'Pawang Hujan Gagal', desc: '5 pelanggan kabur kehujanan.',          test: (l) => l.wet >= 5 },
  { id: 'cabai',     icon: '🌶️', title: 'Tahan Banting Harga Cabai', desc: 'Tetap untung di hari harga cabai melonjak.', test: (l) => l.cabaiProfit >= 1 },
  { id: 'rajinmisi', icon: '🎯', title: 'Anak Rajin Misi',    desc: 'Klaim 10 hadiah misi harian.',          test: (l) => l.quests >= 10 },
  { id: 'juragan',   icon: '🏪', title: 'Juragan Cabang',     desc: 'Buka cabang pertama.',                  test: (l, e) => e.branch >= 1 },
  { id: 'konglo',    icon: '🏢', title: 'Konglomerat Warmindo', desc: 'Buka semua cabang sampai Kawasan Perkantoran.', test: (l, e) => e.branch >= 3 },
  { id: 'kolektor',  icon: '📸', title: 'Kolektor Nostalgia',  desc: 'Lengkapi album 12 item.',               test: (l, e) => e.collection.size >= 12 },
  { id: 'plakat',    icon: '🏆', title: 'Lolos Sensor Kritikus', desc: 'Raih plakat dari Kritikus Kuliner.',   test: (l, e) => e.plaques.length >= 1 },
  // --- v0.9 ---
  { id: 'rajaojol',  icon: '🛵', title: 'Mitra Ojol Bintang 5', desc: 'Kirim 15 pesanan online.',             test: (l) => (l.online || 0) >= 15 },
  { id: 'tukangroti',icon: '🍞', title: 'Tukang Gorengan Hits', desc: 'Jual 20 camilan.',                     test: (l) => (l.snacks || 0) >= 20 },
  { id: 'jagonawar', icon: '🤝', title: 'Jago Nawar Emak-emak', desc: 'Menang tawar harga terbaik 3 kali.',   test: (l) => (l.haggleWin || 0) >= 3 },
  { id: 'lolosrazia',icon: '👮', title: 'Lapak Tertib',         desc: 'Lolos 3 razia trotoar.',               test: (l) => (l.raziaOk || 0) >= 3 },
  { id: 'bukubon',   icon: '📒', title: 'Juragan Baik Hati',    desc: '5 bon dibayar lunas.',                 test: (l) => (l.bonPaid || 0) >= 5 },
  { id: 'absen7',    icon: '📅', title: 'Juragan Rajin Absen', desc: 'Absen 7 hari.',                          test: (l, e) => e.login && e.login.count >= 7 },
  { id: 'sultan',    icon: '💰', title: 'Sultan Warmindo',     desc: 'Saldo tembus Rp1.000.000.',             test: (l, e) => e.money >= 1000000 },
  // --- v0.24 ---
  { id: 'sahabat',   icon: '🤝', title: 'Sahabat Warga',       desc: 'Tamatkan cerita 1 pelanggan langganan.', test: (l) => (l.regularCh || 0) >= 5 },
  { id: 'rajalaris', icon: '🏪', title: 'Raja Laris',          desc: 'Kalahkan Warung Mas Bro.',              test: (l) => (l.rivalWin || 0) >= 1 },
  { id: 'senior',    icon: '🎓', title: 'Juragan Senior',      desc: 'Capai level juragan 8.',                test: (l, e) => e.skills && e.skills.lvl >= 8 },
  // --- v0.37 ---
  { id: 'tur1',      icon: '🗺️', title: 'Perantau Kuliner',    desc: 'Raih 1 Bintang Kota di Tur Nusantara.', test: (l, e) => !!e.tour && e.tour.stars.some(s => s > 0) },
  { id: 'tur6',      icon: '🇮🇩', title: 'Warmindo Nusantara',  desc: 'Raih bintang di semua 6 kota.',         test: (l, e) => !!e.tour && e.tour.stars.every(s => s > 0) },
  { id: 'jalur10',   icon: '🏅', title: 'Pejuang Musim',       desc: 'Capai tingkat 10 Jalur Juragan.',       test: (l) => (l.jalurMax || 0) >= 10 },
];

/** Cek semua gelar; kembalikan daftar yang BARU terbuka. */
export function checkAchievements(econ) {
  const fresh = [];
  for (const a of ACHIEVEMENTS) {
    if (econ.achievements.has(a.id)) continue;
    if (a.test(econ.life, econ)) { econ.achievements.add(a.id); fresh.push(a); }
  }
  if (fresh.length) econ.save();
  return fresh;
}
