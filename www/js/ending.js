// =====================================================================
// ending.js — v0.19: tujuan akhir "👑 Juragan Warmindo" + Mode Juragan.
//
// Setelah cabang terakhir dibuka, pemain mengejar omzet ENDING.omzet di
// sana. Tercapai → layar tamat (statistik perjalanan) lalu Mode Juragan:
// tiap malam ada 1 Tantangan Harian; berhasil beruntun = hadiah naik.
// =====================================================================
import { ENDING, BRANCHES } from './config.js';
import { rp } from './economy.js';
import { haptic } from './haptics.js';

const lastBranch = () => BRANCHES.length - 1;

/** Omzet tujuan akhir sudah tercapai (dan belum tamat)? */
export function endingReady(e) { return !e.ended && e.branch >= lastBranch() && e.branchOmzet >= ENDING.omzet && (e.day - (e.branchSince || 1)) >= ENDING.minDays; }

/** Bar progres menuju tamat (untuk laporan harian & toko). */
export function endingBarHTML(e) {
  if (e.ended || e.branch < lastBranch()) return '';
  const k = Math.min(1, e.branchOmzet / ENDING.omzet);
  const wait = Math.max(0, ENDING.minDays - (e.day - (e.branchSince || 1)));
  return `<div class="omzetBar"><span>Menuju 👑 Juragan Warmindo: ${rp(e.branchOmzet)} / ${rp(ENDING.omzet)}${wait ? ` · minimal ${wait} hari lagi` : ''}</span><div class="meter"><i style="width:${(k * 100).toFixed(1)}%"></i></div></div>`;
}

/** Layar tamat. */
export function showEnding(g, done) {
  const e = g.econ, L = e.life;
  e.ended = true; e.endDay = e.day - 1; e.tokens += ENDING.tokens; e.streak = 0;
  e.save();
  g.sfx.viral(); haptic('achieve'); g.ui.shout('👑 JURAGAN!');
  g.ui.modal(`<div class="ending">
      <div class="endCrown">👑</div>
      <h2>Juragan Warmindo!</h2>
      <p class="lead">Dari satu gerobak di depan kos, <b>${e.warungName}</b> kini punya ${BRANCHES.length} cabang. Mie-mu jadi langganan mahasiswa, ojol, penumpang kereta, sampai karyawan kantoran.</p>
      <div class="endStats">
        <div><b>${e.endDay}</b><small>hari</small></div>
        <div><b>${L.served || 0}</b><small>pelanggan</small></div>
        <div><b>${rp(L.earned || 0)}</b><small>pendapatan</small></div>
        <div><b>${(e.plaques || []).length}</b><small>plakat kritikus</small></div>
        <div><b>${e.achievements.size}</b><small>gelar</small></div>
        <div><b>${e.recipes.size}</b><small>resep rahasia</small></div>
      </div>
      <p class="hint2">Hadiah: 🎟️ ${ENDING.tokens} token gacha. Warung tetap buka — ada <b>Tantangan Harian</b> tiap malam, dan 🗺️ <b>Tur Nusantara</b> terbuka: bawa warungmu ke 6 kota!</p>
    </div>`, [
    { label: '🔥 Lanjut ke Mode Juragan', cls: 'primary', onClick: () => { g.ui.closeModal(); done && done(); } },
  ]);
}

// ---------------- Tantangan Harian (Mode Juragan) ----------------
const TEMPLATES = [
  { id: 'layani',   icon: '👥', text: (n) => `Layani minimal ${n} pelanggan`, n: (k) => 30 + Math.min(20, k * 2), ok: (s, n) => s.served >= n },
  { id: 'sempurna', icon: '⭐', text: (n) => `Sajikan ${n} hidangan sempurna`, n: (k) => 12 + Math.min(12, k), ok: (s, n) => s.perfect >= n },
  { id: 'kabur',    icon: '😤', text: () => 'Tidak ada pelanggan yang kabur', n: () => 0, ok: (s) => s.lost === 0 },
  { id: 'untung',   icon: '💰', text: (n) => `Untung bersih minimal ${rp(n)}`, n: (k) => 600000 + Math.min(600000, k * 60000), ok: (s, n, net) => net >= n },
  { id: 'online',   icon: '📦', text: (n) => `Selesaikan ${n} pesanan online`, n: (k) => 3 + Math.min(4, Math.floor(k / 2)), ok: (s, n) => (s.online || 0) >= n },
];

/** Tantangan untuk hari ini (deterministik per hari, tingkat sesuai streak). */
export function challengeFor(e, day = e.day) {
  if (!e.ended) return null;
  const t = TEMPLATES[(day * 7 + 3) % TEMPLATES.length], k = e.streak || 0;
  const n = t.n(k);
  return { t, n, text: t.text(n), reward: ENDING.challengeBase + k * ENDING.challengeStep };
}

export function challengeNewsHTML(e) {
  const c = challengeFor(e);
  if (!c) return '';
  return `<div class="newsItem hot">${c.t.icon} <b>Tantangan malam ini:</b> ${c.text}. Hadiah ${rp(c.reward)} + 🎟️1${e.streak ? ` · 🔥 beruntun ${e.streak}` : ''}</div>`;
}

/** Nilai tantangan di akhir malam → baris HTML untuk laporan harian. */
export function evaluateChallenge(e, s, net, day) {
  const c = challengeFor(e, day);
  if (!c) return '';
  const ok = c.t.ok(s, c.n, net);
  if (ok) {
    e.money += c.reward; e.tokens += 1; e.streak = (e.streak || 0) + 1;
    e.bestStreak = Math.max(e.bestStreak || 0, e.streak);
  } else e.streak = 0;
  e.save();
  return `<div class="challenge ${ok ? 'ok' : 'fail'}">${c.t.icon} ${c.text} — ${ok ? `<b>BERHASIL!</b> +${rp(c.reward)} 🎟️1 · 🔥 ${e.streak}` : '<b>gagal</b>, beruntun kembali 0'}</div>`;
}
