// =====================================================================
// jalur.js — v0.37: Jalur Juragan (musim 28 hari) + Misi Mingguan.
//
// GRATIS untuk semua pemain, tanpa jalur berbayar. Poin 🏅 datang dari
// misi harian, misi mingguan, absen, dan menutup malam. Kalender mengikuti
// tanggal HP; ganti musim = jalur mulai lagi, hadiah yang belum diambil
// di musim lama diberikan otomatis supaya tidak ada yang hangus.
// =====================================================================
import { JALUR, SKINS } from './config.js';
import { rp } from './economy.js';
import { track } from './analytics.js';
import { haptic } from './haptics.js';

const dayNo = () => { const d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000); };
export const weekNo = () => Math.floor((dayNo() + 3) / 7);            // minggu mulai hari Senin
export const seasonNo = () => Math.floor(weekNo() / JALUR.weeks);
export const daysLeftWeek = () => 7 - ((dayNo() + 3) % 7);
export const daysLeftSeason = () => (JALUR.weeks - 1 - (weekNo() % JALUR.weeks)) * 7 + daysLeftWeek();

const T = [
  { id: 'layani', icon: '👥', n: 100, text: (n) => `Layani ${n} pelanggan`, ev: 'serve', add: () => 1 },
  { id: 'bintang', icon: '⭐', n: 45, text: (n) => `Dapat ${n} sajian bintang 5`, ev: 'serve', add: (d) => (d.stars === 5 ? 1 : 0) },
  { id: 'aldente', icon: '🎯', n: 40, text: (n) => `Angkat mie Al Dente ${n}×`, ev: 'aldente', add: () => 1 },
  { id: 'tip', icon: '💸', n: 80000, money: true, text: (n) => `Kumpulkan tip ${rp(n)}`, ev: 'earn', add: (d) => d.tip || 0 },
  { id: 'malam', icon: '🌙', n: 6, text: (n) => `Selesaikan ${n} malam`, ev: 'night', add: () => 1 },
  { id: 'misi', icon: '📋', n: 12, text: (n) => `Klaim ${n} misi harian`, ev: 'quest', add: () => 1 },
  { id: 'kuah', icon: '🍜', n: 40, text: (n) => `Jual ${n} Mie Kuah`, ev: 'serve', add: (d) => (d.tray && d.tray.noodle && d.tray.noodle.type === 'kuah' ? 1 : 0) },
  { id: 'game', icon: '🎮', n: 6, text: (n) => `Main ${n} minigame siang`, ev: 'minigame', add: () => 1 },
];

export class Jalur {
  constructor(game) { this.g = game; }
  get st() {
    const e = this.g.econ, s = seasonNo(), w = weekNo();
    let j = e.jalur;
    if (!j) j = e.jalur = { season: s, pts: 0, got: 0, week: -1, list: [] };
    if (j.season !== s) {
      while (j.got < this.levelOf(j.pts)) { j.got += 1; this.give(j.got, true); }   // hadiah musim lama tidak hangus
      j.season = s; j.pts = 0; j.got = 0;
    }
    if (j.week !== w) {
      j.week = w;
      // 3 misi berbeda, sama untuk semua pemain di minggu itu
      j.list = [0, 3, 5].map(k => ({ id: T[(w + k) % T.length].id, p: 0, ok: false }));
    }
    return j;
  }
  levelOf(pts) { return Math.min(JALUR.tiers, Math.floor(pts / JALUR.perTier)); }
  get level() { return this.levelOf(this.st.pts); }
  tpl(id) { return T.find(t => t.id === id) || T[0]; }
  get claimable() { const j = this.st; return (this.level - j.got) + j.list.filter(m => !m.ok && m.p >= this.tpl(m.id).n).length; }

  add(n) {
    const j = this.st, a = this.level; j.pts += n;
    if (this.level > a) { this.g.sfx.good(); this.g.ui.toast(`🏅 Jalur Juragan naik ke tingkat ${this.level}! Ambil hadiahnya di menu Tujuan`, 'good'); }
  }
  onEvent(ev, d = {}) {
    const j = this.st;
    for (const m of j.list) {
      const t = this.tpl(m.id); if (m.ok || t.ev !== ev || m.p >= t.n) continue;
      m.p = Math.min(t.n, m.p + (t.add(d) || 0));
      if (m.p >= t.n) this.g.ui.toast(`📅 Misi mingguan selesai: ${t.text(t.n)}`, 'good');
    }
    if ((ev === 'night' || ev === 'minigame') && this.g.seasons) this.g.seasons.onEvent(ev, d);   // v0.38
    if (ev === 'quest') this.add(JALUR.ptsQuest);
    if (ev === 'night') this.add(JALUR.ptsNight);
    if (ev === 'login') this.add(JALUR.ptsLogin);
  }

  reward(t) {
    const e = this.g.econ;
    if (t === JALUR.tiers) return { skin: JALUR.skin, tokens: 15 };
    if (t % 5 === 0) return { tokens: 6 };
    if (t % 2 === 0) return { tokens: 2 };
    return { money: Math.round(JALUR.money * (1 + t * 0.12) * (1 + e.branch * 0.6) / 5000) * 5000 };
  }
  label(t) {
    const r = this.reward(t);
    if (r.skin) return this.g.econ.skinsOwned.has(r.skin) ? `${r.tokens} 🎟️` : `${SKINS[r.skin].icon} Tema ${SKINS[r.skin].name}`;
    return r.tokens ? `${r.tokens} 🎟️` : rp(r.money);
  }
  give(t) {
    const e = this.g.econ, r = this.reward(t);
    if (r.skin && !e.skinsOwned.has(r.skin)) e.skinsOwned.add(r.skin);
    else if (r.tokens) e.tokens += r.tokens;
    if (r.money) e.money += r.money;
  }
  /** Ambil semua hadiah yang siap. */
  claimAll() {
    const j = this.st, out = [];
    for (const m of j.list) if (!m.ok && m.p >= this.tpl(m.id).n) { m.ok = true; this.add(JALUR.ptsWeek); this.g.econ.tokens += 3; out.push('3 🎟️'); }
    while (j.got < this.level) { const t = j.got + 1; out.push(this.label(t)); this.give(t); j.got = t; }
    if (out.length) { this.g.econ.bump('jalurMax', Math.max(0, j.got - (this.g.econ.life.jalurMax || 0))); this.g.econ.save(); track('jalur_claim', { tier: j.got, n: out.length }); this.g.sfx.cash(); haptic('money'); this.g.fx.confetti(30); this.g.checkAch(); }
    return out;
  }

  html() {
    const j = this.st, lv = this.level, inTier = lv >= JALUR.tiers ? JALUR.perTier : j.pts % JALUR.perTier, n = this.claimable;
    const from = Math.max(1, Math.min(JALUR.tiers - 5, j.got + 1));
    const near = Array.from({ length: 6 }, (_, i) => from + i);
    if (!near.includes(JALUR.tiers)) near[5] = JALUR.tiers;
    return `<div class="goalBox"><h4>🏅 Jalur Juragan · tingkat ${lv}/${JALUR.tiers}</h4><small>Gratis untuk semua · musim berakhir ${daysLeftSeason()} hari lagi</small>
      <div class="meter lg"><i style="width:${(inTier / JALUR.perTier * 100).toFixed(0)}%"></i></div><small>${lv >= JALUR.tiers ? 'Semua tingkat selesai 🎉' : `${inTier}/${JALUR.perTier} poin ke tingkat ${lv + 1}`}</small>
      <div class="tierRow">${near.map(t => `<div class="tier ${t <= j.got ? 'got' : t <= lv ? 'ready' : ''}"><small>${t}</small><b>${t <= j.got ? '✓' : this.label(t)}</b></div>`).join('')}</div>
      <button type="button" class="buyBtn wide" data-jalur ${n ? '' : 'disabled'}>${n ? `🎁 Ambil ${n} hadiah` : 'Main terus untuk naik tingkat'}</button></div>`;
  }
  weeklyHTML() {
    return `<h4 class="secH">📅 Misi mingguan <em>${daysLeftWeek()} hari lagi · +${JALUR.ptsWeek} poin & 3 🎟️</em></h4>` + this.st.list.map(m => {
      const t = this.tpl(m.id), f = (v) => (t.money ? rp(v) : v);
      return `<div class="tgRow ${m.ok ? 'ok' : ''}"><span>${t.icon} ${t.text(t.n)}</span><b>${m.ok ? '✓' : `${f(m.p)}/${f(t.n)}`}</b><div class="meter"><i style="width:${(m.p / t.n * 100).toFixed(0)}%"></i></div></div>`;
    }).join('');
  }
}
