// =====================================================================
// branches.js — End-game: Ekspansi Cabang (sistem prestige).
//
// Syarat: omzet (penjualan + tip) di lokasi sekarang ≥ PRESTIGE.omzetNeeded (naik tiap cabang, lihat omzetFor).
// Efek buka cabang:
//   • pindah lokasi: Pinggir Kampus → Depan Stasiun → Kawasan Perkantoran
//     (warna langit, cahaya, dan lampu jalan berubah)
//   • RESET: saldo kembali ke modal awal & kompor kembali 1 tungku
//   • BONUS PERMANEN: +30% harga jual semua menu (bertumpuk tiap cabang)
//   • lencana cabang di HUD
// =====================================================================
import { BRANCHES, PRESTIGE, ECONOMY, omzetFor, CITIES } from './config.js';
import { track } from './analytics.js';

export const MAX_BRANCH = BRANCHES.length - 1;

/** Lokasi warung sekarang: cabang, atau kota Tur Nusantara (v0.37). */
export function branchInfo(econ) {
  if (econ.ended && econ.tour && econ.tour.city >= 0) return CITIES[econ.tour.city];
  return BRANCHES[Math.min(econ.branch, MAX_BRANCH)];
}
export function nextBranch(econ) { return econ.branch < MAX_BRANCH ? BRANCHES[econ.branch + 1] : null; }

/** Progres omzet menuju cabang berikutnya (0..1). */
/**
 * v0.20: omzet yang dibutuhkan untuk cabang berikutnya. Kalau pemain sudah lama tertahan di satu lokasi
 * (lebih dari PRESTIGE.assistAfter hari), syaratnya turun pelan-pelan (2%/hari, maks 20%) — bantuan untuk pemain santai.
 */
export function needFor(econ) {
  const late = Math.max(0, daysAtBranch(econ) - (PRESTIGE.assistAfter || 99));
  return Math.round(omzetFor(econ.branch) * (1 - Math.min(0.2, late * 0.02)) / 50000) * 50000;
}
export function prestigeProgress(econ) { return Math.min(1, econ.branchOmzet / needFor(econ)); }
/** v0.20: lokasi harus beroperasi minimal PRESTIGE.minDays hari sebelum buka cabang berikutnya (meredam pemain super cepat). */
export function daysAtBranch(econ) { return Math.max(0, econ.day - (econ.branchSince || 1)); }
export function daysLeftAtBranch(econ) { return Math.max(0, (PRESTIGE.minDays || 0) - daysAtBranch(econ)); }
export function canExpand(econ) { return !!nextBranch(econ) && econ.branchOmzet >= needFor(econ) && daysLeftAtBranch(econ) === 0; }

/** Jalankan ekspansi (dipanggil setelah pemain konfirmasi). */
export function expand(econ) {
  if (!canExpand(econ)) return false;
  econ.branch += 1;
  econ.branchOmzet = 0;
  econ.branchSince = econ.day;
  track('branch_open', { branch: econ.branch, day: econ.day });
  econ.money = ECONOMY.startMoney;     // reset uang
  econ.owned.delete('burner2');        // reset level kompor
  econ.owned.delete('burner3');
  econ.save();
  return true;
}

/** Terapkan suasana malam cabang ke dunia 3D. */
export function applyBranchTheme(game) {
  const b = branchInfo(game.econ), w = game.world;
  if (!game.scene.background || !game.scene.background.isColor) game.scene.background = game._nightBg;   // v0.13: langit siang memakai tekstur
  game.scene.background.set(b.sky);
  w.hemi.color.set(b.hemiSky);
  w.hemi.groundColor.set(b.hemiGround);
  w.moon.color.set(b.moon);
  w.lampLight.color.set(b.lamp);
  w.lampGlow.material.color.set(b.lamp);
  game.weather && game.weather.apply(true);   // kabut & redup hujan mengikuti warna langit baru
}
