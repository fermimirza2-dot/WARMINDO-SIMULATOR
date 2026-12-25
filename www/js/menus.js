// =====================================================================
// menus.js — v0.37: menu yang gampang dipakai.
//   startMenu   : 1 tombol besar + tujuan berikutnya + 5 ubin
//   pauseMenu   : hanya hal yang dipakai saat main
//   settings    : SEMUA pengaturan & info di satu tempat
//   goalsScreen : Tujuan (utama · misi · jalur · tur)
//   shopHTML    : isi Toko per kategori + tab Saran
// =====================================================================
import { SHOP, GFX, SETORAN } from './config.js';
import { rp } from './economy.js';
import { haptic, hapticsEnabled, setHaptics } from './haptics.js';
import { autoRunOn, setAutoRun } from './explore.js';
import { markManual, LITE_AT_BOOT } from './gfxmode.js';
import { showRewardedAd, adLeft, needsAdPrivacy, openAdPrivacy } from './ads.js';
import { goalCard, nextGoal, roadHTML, recommend, affordable } from './goals.js';
import { canNotif, notifOn, setNotif, shouldOffer, declineOffer } from './notif.js';
import { setoranNow, takeSetoran, setoranRate, modalCost, buyModal } from './setoran.js';
import { QuestSystem } from './quests.js';
import { nextBranch, canExpand } from './branches.js';
import { CITIES } from './config.js';
import { uiIco } from './icons.js';
import { track } from './analytics.js';

const tile = (ic, text, n = 0) => `<span class="tIc">${ic}</span><span class="tTx">${text}</span>${n ? `<i class="bdg">${n}</i>` : ''}`;
const goalsDue = (g) => g.jalur.claimable + g.quests.claimable + (g.tur.ready ? 1 : 0) + (g.seasons.ready ? 1 : 0);
const card = (g) => g.ui.el.modalCard;
/** Tandai kartu modal sebagai layar lebar (dihapus lagi saat modal berikutnya digambar). */
const wide = (g, cls = 'wideCard') => { card(g).className = cls; };

/** Tombol yang sama di menu awal & jeda. `back` = kembali ke layar asal. */
function tiles(g, back, wrap = (f) => f) {
  const pts = g.skills.st.pts;
  return {
    toko: { label: tile(uiIco('ic_toko', '🛒'), 'Toko', affordable(g.econ) ? '!' : 0), cls: 'tile', onClick: wrap(() => g.openShop(back)) },
    tujuan: { label: tile(uiIco('ic_misi', '🎯'), 'Tujuan & Misi', goalsDue(g)), cls: 'tile', onClick: wrap(() => goalsScreen(g, back)) },
    koleksi: { label: tile('🎁', 'Koleksi', g.econ.tokens), cls: 'tile', onClick: wrap(() => g.gacha.open(back)) },
    skill: { label: tile('🎓', 'Skill', pts), cls: 'tile', onClick: wrap(() => g.skills.open(back)) },
    buku: { label: tile(uiIco('ic_buku', '📖'), 'Buku Resep'), cls: 'tile', onClick: wrap(() => g.openBook()) },
    atur: { label: tile('⚙️', 'Pengaturan'), cls: 'tile', onClick: wrap(() => settings(g, back)) },
  };
}

function bindGoal(g, back) {
  const b = card(g).querySelector('[data-goal]');
  if (b) b.addEventListener('click', () => { const x = nextGoal(g); g.sfx.unlock(); x.shop ? g.openShop(back) : goalsScreen(g, back, x.tab || 'utama'); });
}

export function startMenu(g) {
  const e = g.econ, cont = e.loaded || e.day > 1, back = () => g.showStartMenu();
  const t = tiles(g, back, (f) => () => { g.sfx.unlock(); f(); });
  const buttons = [{ label: cont ? `▶ Lanjut Hari ke-${e.day}` : '▶ Mulai Main', cls: 'primary hero', onClick: () => { g.sfx.unlock(); g.ui.closeModal(); g.nextDay(); } },
    // pemain baru cukup melihat dua tombol; sisanya muncul setelah malam pertama
    ...(cont ? [t.toko, t.tujuan, t.koleksi, t.skill, t.buku, t.atur] : [t.atur])];
  const s = setoranNow(e);
  g.ui.modal(`
    <div class="logo hdLogo"><img src="assets/ui/logo.png" alt="Warmindo Simulator" onerror="this.parentNode.classList.remove('hdLogo');this.remove()"><span>WARMINDO</span><small>Simulator 2.5D</small></div>
    ${cont ? `<p class="statLine"><b>${e.warungName}</b><span>${uiIco('ic_uang')} ${rp(e.money)}</span><span>★ ${e.rating.toFixed(1)}</span><span>🎟️ ${e.tokens}</span></p>` : '<p class="lead">Jaga warmindo malam hari: masak cepat, layani tepat, kumpulkan rupiah!</p>'}
    ${s.money >= SETORAN.minShow ? `<div class="setoran"><span>📥</span><div><b>Setoran cabang ${rp(s.money)}</b><small>${s.full ? `Sudah penuh (${SETORAN.maxHours} jam)` : `Terkumpul ${s.hours.toFixed(1)} dari ${SETORAN.maxHours} jam`}</small></div>
      <button type="button" class="buyBtn" data-set="1">Ambil</button>${adLeft('setoran') ? '<button type="button" class="buyBtn ad" data-set="2">📺 2×</button>' : ''}</div>` : ''}
    ${shouldOffer(e) ? '<div class="setoran" id="tawarNotif"><span>🔔</span><div><b>Mau dikabari?</b><small>Saat setoran penuh atau event mau habis. Paling banyak 1× sehari.</small></div><button type="button" class="buyBtn" data-nt="1">Mau</button><button type="button" class="linkBtn" data-nt="0">Tidak</button></div>' : ''}
    ${cont ? goalCard(g) : ''}`, buttons);
  wide(g, 'startCard');
  bindGoal(g, back);
  if (window.__pulih) { g.ui.toast(`☁️ Progres hari ke-${window.__pulih} dipulihkan dari Cadangan Google`, 'good'); window.__pulih = 0; }
  card(g).querySelectorAll('[data-nt]').forEach(b => b.addEventListener('click', async () => {
    if (b.dataset.nt === '1') toggleNotif(g, true).then(() => startMenu(g)); else { declineOffer(); startMenu(g); }
  }));
  card(g).querySelectorAll('[data-set]').forEach(b => b.addEventListener('click', () => {
    const take = (m) => { const n = takeSetoran(e, m); if (!n) return; track('setoran_claim', { x: m }); if (m > 1) e.bump('ads'); g.sfx.unlock(); g.sfx.cash(); haptic('money'); g.ui.shout(`+${rp(n)}`); startMenu(g); };
    if (b.dataset.set === '1') take(1); else showRewardedAd(() => take(2), { reason: `Setoran cabang 2× (${rp(s.money * 2)})`, place: 'setoran' });
  }));
}

export function pauseMenu(g, prev, resume) {
  const again = () => { g.state = prev; g.pause(); };
  const t = tiles(g, again);
  // layar yang mengelola jeda sendiri harus tetap menganggap game berhenti
  g.ui.modal(`<h2>Istirahat dulu</h2><p class="statLine"><b>Hari ke-${g.econ.day} · ${prev === 'explore' ? 'siang' : g.clock.label}</b><span>${uiIco('ic_uang')} ${rp(g.econ.money)}</span><span>★ ${g.econ.rating.toFixed(1)}</span></p>${goalCard(g)}`, [
    { label: prev === 'explore' ? '▶ Lanjut jalan-jalan' : '▶ Lanjut jualan', cls: 'primary hero', back: true, onClick: resume },
    t.toko, t.tujuan, t.koleksi, t.skill,
    ...(prev === 'playing' ? [{ label: tile('🏷️', `Harga: ${g.pricing.cur.name}`), cls: 'tile', onClick: () => g.pricing.open(again) }] : []),
    t.atur,
    { label: tile('🏠', 'Ke menu utama'), cls: 'tile', onClick: () => { if (g.explore && g.explore.active) g.explore.end(); g.econ.save(); g.ui.closeModal(); g.kitchen.reset(); g.events.reset(); g.customers.clearAll(); g.showStartMenu(); } },
  ]);
  wide(g, 'startCard');
  bindGoal(g, again);
}

async function toggleNotif(g, on) {
  const ok = await setNotif(on);
  g.ui.toast(!on ? '🔕 Pengingat dimatikan' : ok ? '🔔 Pengingat menyala' : 'Izin notifikasi belum diberikan. Buka Setelan HP → Aplikasi → Warmindo → Notifikasi', on && !ok ? 'warn' : 'good');
  track('notif', { on: ok ? 1 : 0 });
}

/** Semua pengaturan & info. Saklar langsung berlaku, tidak perlu disimpan. */
export function settings(g, back) {
  const again = () => settings(g, back), cont = g.econ.loaded || g.econ.day > 1;
  const sw = (id, ic, name, on, sub = '') => `<button type="button" class="setRow" data-sw="${id}" role="switch" aria-checked="${on}"><span>${ic}</span><b>${name}${sub ? `<small>${sub}</small>` : ''}</b><i class="sw2 ${on ? 'on' : ''}"></i></button>`;
  const go = (id, ic, name, cls = '') => `<button type="button" class="setRow ${cls}" data-go="${id}"><span>${ic}</span><b>${name}</b><em>›</em></button>`;
  g.ui.modal(`<h2>⚙️ Pengaturan</h2><div class="setGrid">
    ${sw('musik', '🎵', 'Musik', g.sfx.musicOn)}${sw('suara', '🔊', 'Suara', g.sfx.enabled)}
    ${sw('getar', '📳', 'Getar', hapticsEnabled())}${sw('lari', '🏃', 'Lari otomatis', autoRunOn(), 'Jalan terus sebentar untuk lari')}
    ${canNotif() ? sw('kabar', '🔔', 'Pengingat', notifOn(), 'Paling banyak 1× sehari, tidak malam hari') : ''}
    <div class="setRow gfx"><span>🎨</span><b>Grafis<small>Hemat = paling ringan & irit baterai</small></b><div class="seg">${Object.entries(GFX).map(([k, v]) => `<button type="button" data-gfx="${k}" class="${g.gfx === k ? 'on' : ''}">${v.label}</button>`).join('')}</div></div>
    ${go('cara', '❓', 'Cara main')}${go('statistik', '📊', 'Statistik')}${go('cadangan', '💾', 'Cadangan Progres')}${go('lapor', '🐞', 'Laporkan Masalah')}
    ${go('privasi', '📜', 'Kebijakan Privasi')}${needsAdPrivacy() ? go('iklan', '📺', 'Pilihan privasi iklan') : ''}${go('kredit', '🙏', 'Kredit & Lisensi')}
    ${cont && g.state === 'menu' ? go('hapus', '🗑️', 'Mulai dari awal', 'danger') : ''}</div>`,
  [{ label: 'Kembali', cls: 'primary', back: true, onClick: () => { g.ui.closeModal(); back && back(); } }]);
  wide(g);
  const SW = { musik: () => g.sfx.setMusic(!g.sfx.musicOn), suara: () => g.sfx.setEnabled(!g.sfx.enabled), getar: () => { setHaptics(!hapticsEnabled()); haptic('press'); }, lari: () => setAutoRun(!autoRunOn()) };
  const GO = { cara: () => howTo(g, again), statistik: () => g.showStats(again), cadangan: () => g.showBackup(again), lapor: () => g.showBugReport(again), privasi: () => g.showPrivacy(again), iklan: () => openAdPrivacy(), kredit: () => g.showCredits(again), hapus: () => g.confirmWipe() };
  const c = card(g), y = c.scrollTop;
  c.querySelectorAll('[data-sw]').forEach(b => b.addEventListener('click', async () => {
    if (b.dataset.sw === 'kabar') { g.sfx.tap(); b.disabled = true; await toggleNotif(g, !notifOn()); again(); return; }
    SW[b.dataset.sw](); g.sfx.tap(); again(); c.scrollTop = y; }));
  c.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => GO[b.dataset.go]()));
  c.querySelectorAll('[data-gfx]').forEach(b => b.addEventListener('click', () => {
    markManual(); g.applyGfx(b.dataset.gfx); again();
    if ((g.gfx === 'rendah') !== LITE_AT_BOOT) g.ui.toast('🎨 Berlaku penuh setelah game dibuka lagi', 'good');
  }));
}

export function howTo(g, back) {
  const S = [['ic_kuah', 'Pilih pelanggan', 'Tekan balon pesanan di atas kepalanya.'], ['ic_kompor', 'Rebus', 'Tekan Kompor, angkat mie saat jarum di zona hijau.'], ['ic_racik', 'Racik', 'Tambah topping sesuai pesanan.'],
    ['ic_esteh', 'Seduh minum', 'Pilih saset yang diminta.'], ['ic_saji', 'Sajikan', 'Tepat & cepat = bintang 5 dan tip.'], ['ic_toko', 'Belanja', 'Pagi: isi stok di grosir. Malam: beli upgrade & rekrut pegawai.']];
  g.ui.modal(`<h2>❓ Cara Main</h2><div class="howGrid">${S.map(([i, a, b], n) => `<div>${uiIco(i)}<b>${n + 1}. ${a}</b><small>${b}</small></div>`).join('')}</div>
    <p class="hint2">Waspada gas habis, QRIS palsu, dan hujan deras. Bikin 📷 vlogger puas supaya warungmu <b>VIRAL</b>, dan elus 🐱 si Oren biar hoki.</p>`,
  [{ label: 'Kembali', cls: 'primary', back: true, onClick: () => { g.ui.closeModal(); back && back(); } }]);
  wide(g);
}

/** Layar Tujuan. */
export function goalsScreen(g, back, tab = null) {
  const e = g.econ, night = g.state === 'paused' && !g.jedaSiang;
  tab = tab || (g.seasons.ready ? 'event' : g.tur.ready ? 'tur' : g.jalur.claimable ? 'jalur' : g.quests.claimable ? 'misi' : 'utama');
  const again = (t = tab) => goalsScreen(g, back, t);
  const T = [['utama', '🏆 Utama', 0], ['misi', '🎯 Misi', g.quests.claimable], ['jalur', '🏅 Jalur', g.jalur.claimable], ['tur', '🗺️ Tur', g.tur.ready ? 1 : 0], ...(g.seasons.event ? [['event', `${g.seasons.event.icon} Event`, g.seasons.ready ? 1 : 0]] : [])];
  const daily = () => {
    const L = g.quests.list, open = L.some(q => !q.claimed && q.progress < q.target);
    return `<h4 class="secH">🎯 Misi harian <em>hadiah uang + 1 🎟️ + poin 🏅</em></h4>${L.length ? L.map((q, i) => `<div class="tgRow ${q.claimed ? 'ok' : ''}"><span>${q.icon} ${q.text}</span>${q.progress >= q.target && !q.claimed ? `<button type="button" class="buyBtn sm" data-q="${i}">Klaim ${rp(q.reward)}</button>` : `<b>${q.claimed ? '✓' : QuestSystem.progressText(q)}</b>`}<div class="meter"><i style="width:${Math.min(100, q.progress / q.target * 100).toFixed(0)}%"></i></div></div>`).join('')
      : '<p class="hint2">Misi muncul saat warung buka.</p>'}${open && adLeft('misi') ? '<button type="button" class="linkBtn" data-ganti>📺 Tukar 1 misi yang susah</button>' : ''}`;
  };
  const body = tab === 'utama' ? `${roadHTML(e)}${goalCard(g)}<div class="twoCol"><div class="goalBox"><h4>📈 Perjalananmu</h4><small>Hari ke-${e.day} · ${e.life.served || 0} pelanggan · ${e.achievements.size} gelar · ${e.recipes.size} resep</small></div>
      ${e.branch ? `<div class="goalBox"><h4>📥 Setoran cabang</h4><small>${rp(setoranNow(e).money)} terkumpul dari ${rp(setoranRate(e) * SETORAN.maxHours)}. Ambil di menu utama.</small>${modalCost(e) ? `<button type="button" class="buyBtn wide" data-modal ${e.money < modalCost(e) ? 'disabled' : ''}>💼 Tambah modal ${rp(modalCost(e))} → setoran +${SETORAN.upMult * 100}% (tk ${e.modal || 0}/${SETORAN.upMax})</button>` : `<small>💼 Modal cabang sudah maksimal</small>`}</div>` : '<div class="goalBox"><h4>📥 Setoran cabang</h4><small>Buka cabang pertama supaya warung tetap menghasilkan saat game ditutup.</small></div>'}</div>`
    : tab === 'misi' ? `<div class="twoCol"><div>${daily()}</div><div>${g.jalur.weeklyHTML()}</div></div>`
    : tab === 'jalur' ? g.jalur.html() : tab === 'event' && g.seasons.event ? g.seasons.html() : g.tur.html();
  g.ui.modal(`<h2>🎯 Tujuan & Misi</h2><div class="tabs">${T.map(([k, n, c]) => `<button type="button" class="tab ${tab === k ? 'on' : ''}" data-tab="${k}">${n}${c ? `<i class="bdg">${c}</i>` : ''}</button>`).join('')}</div>${body}`,
    [{ label: 'Kembali', cls: 'primary', back: true, onClick: () => { g.ui.closeModal(); back && back(); } }]);
  wide(g);
  const c = card(g), on = (sel, f) => c.querySelectorAll(sel).forEach(b => b.addEventListener('click', () => f(b)));
  on('[data-tab]', b => again(b.dataset.tab));
  on('[data-goal]', () => { const x = nextGoal(g); x.shop ? g.openShop(() => again('utama')) : again(x.tab || 'utama'); });
  on('[data-modal]', () => { if (buyModal(e)) { g.sfx.cash(); haptic('money'); g.ui.toast(`💼 Modal cabang tingkat ${e.modal}. Setoran penuh sekarang ${rp(setoranRate(e) * SETORAN.maxHours)}`, 'good'); track('modal', { lv: e.modal }); } again(); });
  on('[data-q]', b => { g.ui.onClaim(+b.dataset.q); again(); });
  on('[data-ganti]', () => showRewardedAd(() => { const q = g.quests.reroll(); e.bump('ads'); if (q) g.ui.toast(`🎯 Misi baru: ${q.text}`, 'good'); again('misi'); }, { reason: 'Tukar 1 misi harian', place: 'misi' }));
  on('[data-jalur]', () => { const r = g.jalur.claimAll(); g.ui.toast(`🎁 ${r.slice(0, 4).join(' · ')}${r.length > 4 ? ` +${r.length - 4} lagi` : ''}`, 'good'); again(); });
  on('[data-musim]', () => { if (g.seasons.claim()) { g.sfx.fanfare(); g.fx.confetti(90); } again(); });
  on('[data-star]', () => { const m = g.tur.claim(); if (m) g.ui.toast(`⭐ Bintang kota! +${rp(m)} & 10 🎟️ · harga jual naik permanen`, 'good'); again('tur'); });
  on('[data-city]', b => {
    if (night) return g.ui.toast('Tutup warung dulu, baru bisa pindah kota', 'warn');
    const k = CITIES[+b.dataset.city];
    g.ui.modal(`<h2>${k.icon} Pindah ke ${k.name}?</h2><p class="lead">${k.desc}</p><div class="newsItem good">Upgrade, pegawai, resep, dan skill tetap ikut.</div><div class="newsItem">Biaya pindah <b>${rp(g.tur.cost())}</b> dari saldo ${rp(e.money)}.</div>`, [
      { label: `Berangkat ke ${k.name}!`, cls: 'primary', onClick: () => { if (g.tur.go(+b.dataset.city)) { g.sfx.viral(); haptic('achieve'); g.ui.shout(`${k.icon} ${k.name.toUpperCase()}!`); } again('tur'); } },
      { label: 'Batal', back: true, onClick: () => again('tur') }]);
  });
}

// ---------------- Toko ----------------
const TABS = [['saran', '⭐ Saran'], ['dapur', '🔥 Dapur', ['burner', 'snack']], ['menu', '📋 Menu', ['menu']], ['warung', '🏮 Warung', ['level', 'facility']], ['pegawai', '👩‍🍳 Pegawai', ['staff']], ['tema', '🎨 Tema']];
export function shopHTML(g, tab, itemCard, nameBox) {
  const e = g.econ, can = (k) => SHOP.filter(it => k.includes(it.kind) && e.shopStatus(it) === 'buy').length;
  const rank = { buy: 0, poor: 1, locked: 2, branch: 3, owned: 4 };
  const list = (k) => SHOP.filter(it => k.includes(it.kind)).sort((a, b) => rank[e.shopStatus(a)] - rank[e.shopStatus(b)]).map(itemCard).join('');
  const T = TABS.find(t => t[0] === tab) || TABS[0], rec = recommend(e);
  const body = T[0] === 'saran'
    ? `${canExpand(e) ? g.expansionHTML() : ''}${rec.length ? `<h4>Paling berguna sekarang</h4><div class="shopGrid">${rec.map(itemCard).join('')}</div>` : '<p class="hint2">Semua upgrade sudah terpasang. Hebat!</p>'}${canExpand(e) ? '' : nextBranch(e) ? g.expansionHTML() : goalCard(g)}`
    : T[0] === 'tema' ? `${nameBox}<div class="shopGrid">${g.skinsHTML()}</div>` : `<div class="shopGrid">${list(T[2])}</div>`;
  return `<h2>🛒 Toko Upgrade</h2><p class="statLine"><span>Saldo</span><b>${rp(e.money)}</b></p>
    <div class="tabs">${TABS.map(([k, n, kinds]) => { const c = kinds ? can(kinds) : 0; return `<button type="button" class="tab ${k === T[0] ? 'on' : ''}" data-tab="${k}">${n}${c ? `<i class="bdg">${c}</i>` : ''}</button>`; }).join('')}</div><div class="shop">${body}</div>`;
}
