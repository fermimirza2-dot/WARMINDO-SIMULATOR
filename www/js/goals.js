// =====================================================================
// goals.js — v0.37: satu jawaban untuk "sekarang harus ngapain?".
//   nextGoal(g)  → tujuan utama berikutnya (menu, jeda, laporan, layar Tujuan)
//   recommend(e) → maksimal 3 barang Toko yang paling berguna saat ini
// =====================================================================
import { SHOP, ENDING, BRANCHES } from './config.js';
import { nextBranch, needFor, daysLeftAtBranch, canExpand } from './branches.js';
import { rp } from './economy.js';

// urutan manfaat (dari simulasi ekonomi scripts/econ-sim.mjs)
const ORDER = ['burner2', 'koki', 'asisten', 'kornet', 'kipas', 'estehjumbo', 'bakso', 'burner3', 'panggangan', 'kopisusu', 'keju', 'pelayan', 'terpalsamping', 'tenda',
  'gerobak2', 'neon', 'tv', 'wajan', 'speaker', 'kipas2', 'gerobak3', 'genset', 'freezer', 'gerobak4', 'spanduk'];

export function recommend(e, n = 3) {
  const can = ORDER.map(id => SHOP.find(s => s.id === id)).filter(it => it && ['buy', 'poor'].includes(e.shopStatus(it)));
  // yang sudah terbeli uangnya didahulukan, urutan manfaat tetap dijaga
  return [...can.filter(it => it.price <= e.money), ...can.filter(it => it.price > e.money)].slice(0, n);
}
export const affordable = (e) => (recommend(e, 1)[0] || { price: Infinity }).price <= e.money;

export function nextGoal(g) {
  const e = g.econ, day = (n) => `${n} hari lagi`;
  if (e.ended) {
    const t = g.tur, c = t.city;
    if (t.ready) return { icon: '⭐', title: `Ambil Bintang ${c.name}`, sub: 'Semua target kota selesai!', k: 1, tab: 'tur', hot: true };
    if (c && !t.st.done) { const G = t.goals(), k = G.reduce((a, x) => a + x.k, 0) / G.length; return { icon: c.icon, title: `Raih ⭐ ${c.name}`, sub: `${G.filter(x => x.k >= 1).length} dari ${G.length} target selesai`, k, tab: 'tur' }; }
    const cost = t.cost();
    return { icon: '🗺️', title: 'Tur Nusantara: pilih kota berikutnya', sub: `Biaya pindah ${rp(cost)}`, k: Math.min(1, e.money / cost), tab: 'tur', hot: e.money >= cost };
  }
  const nx = nextBranch(e);
  // awal permainan: dua pembelian pertama lebih mudah dipahami daripada omzet jutaan
  if (!e.branch) for (const id of ['burner2', 'koki']) if (!e.owns(id)) {
    const it = SHOP.find(s => s.id === id);
    return { icon: it.icon, title: `Beli ${it.name}`, sub: e.money >= it.price ? 'Uangmu sudah cukup — buka Toko' : `Tabungan ${rp(Math.max(0, e.money))} / ${rp(it.price)}`, k: Math.max(0, Math.min(1, e.money / it.price)), shop: true, hot: e.money >= it.price };
  }
  if (nx) {
    const w = daysLeftAtBranch(e), need = needFor(e);
    return { icon: nx.icon, title: `Buka cabang ${nx.name}`, sub: canExpand(e) ? 'Syarat terpenuhi — buka sekarang di Toko' : e.branchOmzet >= need ? `Omzet cukup, tunggu ${day(w)}` : `Omzet ${rp(e.branchOmzet)} / ${rp(need)}`, k: Math.min(1, e.branchOmzet / need), shop: true, hot: canExpand(e) };
  }
  const w = Math.max(0, ENDING.minDays - (e.day - (e.branchSince || 1)));
  return { icon: '👑', title: 'Jadi Juragan Warmindo', sub: `Omzet ${rp(e.branchOmzet)} / ${rp(ENDING.omzet)}${w ? ` · minimal ${day(w)}` : ''}`, k: Math.min(1, e.branchOmzet / ENDING.omzet) };
}
/** Kartu tujuan yang bisa ditekan (data-goal). */
export function goalCard(g) {
  const x = nextGoal(g);
  return `<button type="button" class="goalCard ${x.hot ? 'hot' : ''}" data-goal><span class="gcIc">${x.icon}</span><span class="gcTx"><small>TUJUAN BERIKUTNYA</small><b>${x.title}</b><span class="meter"><i style="width:${(x.k * 100).toFixed(0)}%"></i></span><small>${x.sub}</small></span><span class="gcGo">›</span></button>`;
}
/** Langkah besar permainan untuk layar Tujuan. */
export function roadHTML(e) {
  const at = e.ended ? BRANCHES.length + 1 : e.branch;
  return `<div class="road">${[...BRANCHES.map(b => [b.icon, b.name]), ['👑', 'Juragan'], ['🗺️', 'Tur Nusantara']].map(([i, n], k) => `<div class="${k < at ? 'done' : k === at ? 'now' : ''}"><span>${k < at ? '✓' : i}</span><small>${n}</small></div>`).join('')}</div>`;
}
