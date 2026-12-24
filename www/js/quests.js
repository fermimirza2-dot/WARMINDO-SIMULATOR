// =====================================================================
// quests.js — Misi Harian: 3 misi acak setiap hari baru.
// Progres dilacak lewat track(event, data) yang dipanggil Game.
// Data misi ikut tersimpan (econ.quests) supaya tidak hilang saat
// aplikasi ditutup di hari yang sama.
// =====================================================================
import { QUESTS_PER_DAY, STARTER_QUESTS } from './config.js';
import { rp } from './economy.js';

const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const r500 = (v) => Math.round(v / 500) * 500;

/**
 * Template misi. event = nama event dari track(); match(data) → jumlah yang ditambahkan.
 */
const TEMPLATES = [
  { id: 'layani',  icon: '👥', make: () => rnd(14, 22), text: (n) => `Layani ${n} pelanggan`, hard: 0.35,
    event: 'serve', match: () => 1 },
  { id: 'kuah',    icon: '🍜', make: () => rnd(4, 7),   text: (n) => `Jual ${n} Mie Kuah`,
    event: 'serve', match: (d) => (d.tray.noodle && d.tray.noodle.type === 'kuah' ? 1 : 0) },
  { id: 'goreng',  icon: '🍝', make: () => rnd(4, 7),   text: (n) => `Jual ${n} Mie Goreng`,
    event: 'serve', match: (d) => (d.tray.noodle && d.tray.noodle.type === 'goreng' ? 1 : 0) },
  { id: 'aldente', icon: '🎯', make: () => rnd(3, 6),   text: (n) => `Dapatkan ${n}× Al Dente`,
    event: 'aldente', match: () => 1 },
  { id: 'vip',     icon: '📷', make: () => rnd(1, 2),   text: (n) => `Layani ${n} pelanggan VIP / Vlogger`,
    event: 'serve', match: (d) => (['vlogger', 'misterius'].includes(d.c.type) ? 1 : 0) },
  { id: 'sempurna',icon: '⭐', make: () => rnd(3, 5),   text: (n) => `Dapat ${n} sajian bintang 5`,
    event: 'serve', match: (d) => (d.stars === 5 ? 1 : 0) },
  { id: 'esteh',   icon: '🧋', make: () => rnd(3, 5),   text: (n) => `Jual ${n} Es Teh`,
    event: 'serve', match: (d) => (d.tray.drink === 'esteh' || d.tray.drink === 'estehjumbo' ? 1 : 0) },
  { id: 'bersih',  icon: '🧽', make: () => rnd(3, 6),   text: (n) => `Bersihkan ${n} meja`,
    event: 'clean', match: () => 1 },
  { id: 'tip',     icon: '💸', make: () => r500(rnd(5000, 10000)), text: (n) => `Kumpulkan tip ${rp(n)}`, money: true,
    event: 'earn', match: (d) => d.tip },
  { id: 'omzet',   icon: '💰', make: () => r500(rnd(50000, 100000)), text: (n) => `Omzet ${rp(n)} malam ini`, money: true,
    event: 'earn', match: (d) => d.amount + d.tip },
  { id: 'wifi',    icon: '📶', make: () => rnd(1, 2),   text: (n) => `Kasih Wi-Fi ke ${n} anak skripsi`,
    event: 'wifi', match: () => 1 },
];

function make(t, fix) {
  if (fix) return { tid: t.id, icon: t.icon, text: t.text(fix[1]), target: fix[1], progress: 0, reward: fix[2], claimed: false, money: !!t.money };
  const target = t.make();
  // hadiah sebanding tingkat kesulitan
  const reward = t.money ? r500(target * 0.35 + 3000) : r500(3000 + target * rnd(1500, 2500) * (t.hard || 1));
  return { tid: t.id, icon: t.icon, text: t.text(target), target, progress: 0, reward, claimed: false, money: !!t.money };
}

export class QuestSystem {
  constructor(econ) {
    this.econ = econ;
    this.onChange = null;   // dipanggil saat progres/klaim berubah (UI)
    this.onDone = null;     // dipanggil saat satu misi selesai
  }

  get list() { return (this.econ.quests && this.econ.quests.list) || []; }
  get claimable() { return this.list.filter(q => q.progress >= q.target && !q.claimed).length; }

  /** Hari baru: buat 3 misi acak (tidak dobel). Misi hari yang sama dipertahankan. */
  ensureForDay(day) {
    if (this.econ.quests && this.econ.quests.day === day) return;
    const pool = [...TEMPLATES].sort(() => Math.random() - 0.5);
    const fix = STARTER_QUESTS[day];
    const list = fix ? fix.map(f => make(TEMPLATES.find(t => t.id === f[0]), f)) : pool.slice(0, QUESTS_PER_DAY).map(t => make(t));
    this.econ.quests = { day, list };
    this.econ.save();
    this.onChange && this.onChange();
  }

  /** Catat kejadian gameplay. */
  track(event, data = {}) {
    if (this.tap) this.tap(event, data);   // v0.37: Tur, Jalur & misi mingguan ikut mendengar
    let changed = false;
    for (const q of this.list) {
      if (q.claimed || q.progress >= q.target) continue;
      const t = TEMPLATES.find(x => x.id === q.tid);
      if (!t || t.event !== event) continue;
      const add = t.match(data) || 0;
      if (!add) continue;
      q.progress = Math.min(q.target, q.progress + add);
      changed = true;
      if (q.progress >= q.target) this.onDone && this.onDone(q);
    }
    if (changed) this.onChange && this.onChange();
  }

  /** v0.37: tukar satu misi yang belum selesai dengan misi lain (hadiah iklan). */
  reroll() {
    const i = this.list.findIndex(q => !q.claimed && q.progress < q.target);
    if (i < 0) return false;
    const used = new Set(this.list.map(q => q.tid));
    const pool = TEMPLATES.filter(t => !used.has(t.id));
    this.list[i] = make(pool[Math.floor(Math.random() * pool.length)]);
    this.econ.save(); this.onChange && this.onChange();
    return this.list[i];
  }

  /** Klaim hadiah misi ke-i. */
  claim(i) {
    const q = this.list[i];
    if (!q || q.claimed || q.progress < q.target) return 0;
    q.claimed = true;
    this.econ.money += q.reward;
    this.econ.tokens += 1;            // +1 Token Gacha tiap misi diklaim
    this.econ.stats.questReward = (this.econ.stats.questReward || 0) + q.reward;
    this.econ.save();
    this.onChange && this.onChange();
    return q.reward;
  }

  /** Teks progres, mis. "3/5" atau "Rp4.500/Rp8.000". */
  static progressText(q) { return q.money ? `${rp(q.progress)} / ${rp(q.target)}` : `${q.progress}/${q.target}`; }
}
