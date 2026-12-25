// =====================================================================
// musim.js — v0.38: event musiman mengikuti tanggal HP.
//   • Dekorasi 3D di sekitar warung (1–2 draw call)
//   • 3 misi event; selesai semua → tema gerobak khusus event + token
//   • Efek permainan (ramai jam tertentu, tip, minuman laris)
// Tanggal hari besar Islam & Imlek adalah perkiraan kalender; sesuaikan
// tabel DATES bila penetapan pemerintah berbeda.
// =====================================================================
import * as THREE from 'three';
import { mergeGeometries } from './vendor/addons/utils/BufferGeometryUtils.js';
import { rp } from './economy.js';
import { SKINS } from './config.js';
import { track } from './analytics.js';

const DATES = {
  imlek:   [['2027-01-28', '2027-02-07'], ['2028-01-19', '2028-01-27']],
  ramadan: [['2027-02-08', '2027-03-09'], ['2028-01-28', '2028-02-26'], ['2029-01-16', '2029-02-14'], ['2030-01-05', '2030-02-04']],
  lebaran: [['2027-03-10', '2027-03-21'], ['2028-02-27', '2028-03-09'], ['2029-02-15', '2029-02-26'], ['2030-02-05', '2030-02-16']],
};
const serve = (d) => 1, five = (d) => (d.stars === 5 ? 1 : 0), kuah = (d) => (d.tray && d.tray.noodle && d.tray.noodle.type === 'kuah' ? 1 : 0), minum = (d) => (d.tray && d.tray.drink ? 1 : 0);
export const SEASONS = {
  tahunbaru: { name: 'Malam Tahun Baru', icon: '🎆', desc: 'Kembang api tengah malam! Pelanggan ramai lewat jam 23.00, tip +20%.', tip: 1.2, late: 1.6, bonusToken: 1,
    skin: 'kembang', cols: ['#ffd84a', '#8f7bff', '#ff7ae6', '#e8e8f4'], sign: (y) => ['SELAMAT', `TAHUN BARU ${y}`], bg: '#3a2a78',
    tasks: [['serve', serve, 80, 'Layani 80 pelanggan'], ['serve', five, 40, 'Dapat 40 sajian bintang 5'], ['serve', minum, 45, 'Sajikan 45 minuman']] },
  imlek: { name: 'Imlek', icon: '🏮', desc: 'Lampion di mana-mana. Pelanggan +10% dan tip +20%.', spawn: 1.1, tip: 1.2, bonusToken: 1,
    skin: 'imlek', cols: ['#e0281e', '#ffcf3a', '#c81e18'], sign: () => ['GONG XI', 'FA CAI'], bg: '#b3140e',
    tasks: [['serve', serve, 70, 'Layani 70 pelanggan'], ['serve', kuah, 30, 'Sajikan 30 Mie Kuah'], ['earn', (d) => d.tip || 0, 60000, 'Kumpulkan tip Rp60.000', 1]] },
  ramadan: { name: 'Bulan Ramadan', icon: '🌙', desc: 'Buka puasa (18–19) & sahur (01–03) rame banget. Es teh laris!', early: 1.7, sahur: 1.8, drink: 'esteh', bonusToken: 1,
    skin: 'ramadan', cols: ['#2f9a5a', '#ffd84a', '#f4f1dc'], sign: () => ['MARHABAN YA', 'RAMADAN'], bg: '#14603a',
    tasks: [['serve', serve, 160, 'Layani 160 pelanggan'], ['serve', minum, 90, 'Sajikan 90 minuman'], ['night', serve, 8, 'Buka warung 8 malam']] },
  lebaran: { name: 'Lebaran', icon: '🕌', desc: 'Warga mudik mampir. Pelanggan +20%, tip +25%.', spawn: 1.2, tip: 1.25, bonusToken: 2,
    skin: 'lebaran', cols: ['#7cc242', '#ffd84a', '#2f9a5a'], sign: () => ['MOHON MAAF', 'LAHIR & BATIN'], bg: '#2c7a3a',
    tasks: [['serve', serve, 80, 'Layani 80 pelanggan'], ['serve', five, 40, 'Dapat 40 sajian bintang 5'], ['earn', (d) => d.tip || 0, 80000, 'Kumpulkan tip Rp80.000', 1]] },
  agustusan: { name: 'Semarak 17-an', icon: '🇮🇩', desc: 'Warga habis lomba, lapar semua. Pelanggan +15%, tip +15%.', spawn: 1.15, tip: 1.15, bonusToken: 1,
    skin: 'merdeka', cols: ['#e01b1b', '#ffffff'], sign: (y) => ['DIRGAHAYU', `RI KE-${y - 1945}`], bg: '#c81414',
    tasks: [['serve', serve, 80, 'Layani 80 pelanggan'], ['serve', five, 45, 'Dapat 45 sajian bintang 5'], ['minigame', serve, 8, 'Main 8 minigame siang']] },
  hujan: { name: 'Musim Hujan', icon: '🌧️', desc: 'Sering hujan: mie kuah & kopi lebih laku. Pasang terpal!', rain: 1.6, kuah: 0.65 },
};

/** Musim untuk tanggal d (Date). */
export function seasonAt(d) {
  const m = d.getMonth() + 1, day = d.getDate(), iso = `${d.getFullYear()}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  if ((m === 12 && day >= 20) || (m === 1 && day <= 3)) return 'tahunbaru';
  for (const k of ['ramadan', 'lebaran', 'imlek']) if (DATES[k].some(([a, b]) => iso >= a && iso <= b)) return k;
  if (m === 8 && day >= 8 && day <= 21) return 'agustusan';
  if (m >= 11 || m <= 2) return 'hujan';
  return null;
}
/** v0.39: hari terakhir event yang sedang berjalan (Date, akhir hari); null bila tak ada. */
export function seasonEnd(id, d) {
  const x = new Date(d); x.setHours(23, 59, 0, 0);
  for (let i = 0; i < 60; i++) { const n = new Date(x); n.setDate(n.getDate() + 1); if (seasonAt(n) !== id) return seasonAt(x) === id ? x : null; x.setDate(x.getDate() + 1); }
  return null;
}
/** Tahun yang dirayakan (akhir Desember → tahun depan). */
const yearOf = (id, d = new Date()) => d.getFullYear() + (id === 'tahunbaru' && d.getMonth() === 11 ? 1 : 0);

export class Seasons {
  constructor(game) { this.g = game; this.fwT = 0; this.fw = []; }
  /** id musim yang aktif hari ini (pakai tanggal HP). Tes: window.__season. */
  get id() { return window.__season !== undefined ? window.__season || null : seasonAt(new Date()); }
  get cur() { return this.id ? SEASONS[this.id] : null; }
  /** Event yang punya misi & dekorasi (bukan sekadar cuaca). */
  get event() { const s = this.cur; return s && s.tasks ? s : null; }
  spawnMult(hour) {
    const s = this.cur; if (!s) return 1;
    let k = s.spawn || 1;
    if (s.late && hour >= 23) k *= s.late;
    if (s.early && hour < 19) k *= s.early;
    if (s.sahur && hour >= 25) k *= s.sahur;
    return k;
  }
  get tipMult() { const s = this.cur; return s && s.tip || 1; }
  get rainMult() { const s = this.cur; return s && s.rain || 1; }
  get kuahBias() { const s = this.cur; return s && s.kuah || null; }
  newsLine() {
    const s = this.cur; if (!s) return '';
    return `<div class="newsItem hot">${s.icon} <b>${s.name}</b> — ${s.desc}</div>`;
  }

  // ---------------- Misi event ----------------
  get st() {
    const e = this.g.econ, key = this.id + yearOf(this.id);
    if (!e.musim || e.musim.key !== key) e.musim = { key, p: [0, 0, 0], got: false };
    return e.musim;
  }
  onEvent(ev, d = {}) {
    const s = this.event; if (!s || this.st.got) return;
    const was = this.ready;
    s.tasks.forEach(([e, f, n], i) => { if (e === ev) this.st.p[i] = Math.min(n, (this.st.p[i] || 0) + f(d)); });
    if (!was && this.ready) this.g.ui.toast(`${s.icon} Misi ${s.name} selesai! Ambil tema khususnya di menu Tujuan`, 'good');
  }
  get ready() { const s = this.event; return !!s && !this.st.got && s.tasks.every((t, i) => this.st.p[i] >= t[2]); }
  claim() {
    if (!this.ready) return false;
    const s = this.event, e = this.g.econ, had = e.skinsOwned.has(s.skin);
    this.st.got = true; e.skinsOwned.add(s.skin); e.tokens += had ? 20 : 8; e.save(); track('event_done', { id: this.id });
    this.g.ui.toast(had ? '+20 🎟️ (tema sudah dimiliki)' : `Tema ${SKINS[s.skin].name} terbuka + 8 🎟️. Pasang di Toko → Tema`, 'good');
    return true;
  }
  html() {
    const s = this.event, st = this.st;
    return `<div class="goalBox"><h4>${s.icon} ${s.name}</h4><small>${s.desc}</small>
      ${s.tasks.map((t, i) => `<div class="tgRow ${st.p[i] >= t[2] ? 'ok' : ''}"><span>${t[3]}</span><b>${st.p[i] >= t[2] ? '✓' : t[4] ? `${rp(st.p[i])} / ${rp(t[2])}` : `${st.p[i]}/${t[2]}`}</b><div class="meter"><i style="width:${(st.p[i] / t[2] * 100).toFixed(0)}%"></i></div></div>`).join('')}
      <button type="button" class="buyBtn wide" data-musim ${this.ready ? '' : 'disabled'}>${st.got ? '✓ Hadiah sudah diambil' : `🎁 Tema ${SKINS[s.skin].name} + 8 🎟️`}</button></div>`;
  }

  /** Bonus token sekali per musim per tahun. */
  claimBonus() {
    this.decorate();
    const s = this.cur, e = this.g.econ; if (!s || !s.bonusToken) return;
    const key = this.id + yearOf(this.id);
    e.seasonsSeen = e.seasonsSeen || [];
    if (e.seasonsSeen.includes(key)) return;
    e.seasonsSeen = [...e.seasonsSeen, key].slice(-12);
    e.tokens += s.bonusToken;
    if (e.tutorialDone) this.g.ui.toast(`${s.icon} Bonus ${s.name}: +${s.bonusToken} token!`, 'good');
  }

  // ---------------- Dekorasi ----------------
  decorate() {
    const id = this.event ? this.id : null;
    if (this.decoId === id) return;
    this.decoId = id;
    if (this.deco) { this.g.scene.remove(this.deco); this.deco.traverse(o => { o.geometry && o.geometry.dispose(); if (o.material) { o.material.map && o.material.map.dispose(); o.material.dispose(); } }); this.deco = null; }
    if (!id) return;
    const s = SEASONS[id], solid = [], glow = [];
    const put = (list, geo, col, x, y, z, rx = 0, ry = 0, rz = 0) => {
      if (geo.index) geo = geo.toNonIndexed();
      geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
      const c = new THREE.Color(col), n = geo.attributes.position.count, a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
      geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); geo.deleteAttribute('uv'); list.push(geo);
    };
    const lines = [[[-2.15, 3.4, 0.85], [-5.3, 3.75, 1.25]], [[2.15, 3.4, 0.85], [5.2, 3.75, 1.35]], [[-2.15, 3.36, 0.88], [2.15, 3.36, 0.88]]];
    for (const p of [lines[0][1], lines[1][1]]) {
      put(solid, new THREE.CylinderGeometry(0.05, 0.06, p[1] + 0.35, 8), id === 'agustusan' ? '#f0f0f0' : '#8a5a30', p[0], (p[1] + 0.35) / 2, p[2]);
      put(solid, new THREE.CylinderGeometry(0.24, 0.28, 0.2, 10), '#6a6f74', p[0], 0.1, p[2]);
      put(glow, new THREE.SphereGeometry(0.13, 10, 8), s.cols[1], p[0], p[1] + 0.45, p[2]);
    }
    lines.forEach(([a, b], li) => {
      const n = li === 2 ? 11 : 9, sag = li === 2 ? 0.1 : 0.42;
      for (let i = 0; i <= n; i++) {
        const k = i / n, x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k - Math.sin(k * Math.PI) * sag, z = a[2] + (b[2] - a[2]) * k, c = s.cols[i % s.cols.length];
        if (i < n) { const k2 = (i + 1) / n, x2 = a[0] + (b[0] - a[0]) * k2, y2 = a[1] + (b[1] - a[1]) * k2 - Math.sin(k2 * Math.PI) * sag; put(solid, new THREE.BoxGeometry(Math.hypot(x2 - x, y2 - y), 0.025, 0.025), '#4a4038', (x + x2) / 2, (y + y2) / 2, z, 0, 0, Math.atan2(y2 - y, x2 - x)); }
        if (!i || i === n) continue;
        if (id === 'imlek') { put(glow, new THREE.SphereGeometry(0.17, 10, 8), i % 3 ? '#ff4a30' : '#ffb52e', x, y - 0.24, z); put(solid, new THREE.CylinderGeometry(0.07, 0.07, 0.05, 8), '#ffcf3a', x, y - 0.07, z); put(solid, new THREE.BoxGeometry(0.03, 0.16, 0.03), '#ffcf3a', x, y - 0.48, z); }
        else if (id === 'lebaran' && i % 2) { put(solid, new THREE.BoxGeometry(0.2, 0.2, 0.07), i % 4 === 1 ? '#8fd050' : '#6db038', x, y - 0.2, z, 0, 0, Math.PI / 4); put(solid, new THREE.BoxGeometry(0.03, 0.18, 0.03), '#e6d86a', x, y - 0.42, z); }
        else if (id === 'ramadan' && i % 2) { put(solid, new THREE.ConeGeometry(0.12, 0.1, 6), '#c9962a', x, y - 0.08, z); put(glow, new THREE.CylinderGeometry(0.09, 0.11, 0.2, 6), '#ffd06a', x, y - 0.23, z); put(solid, new THREE.CylinderGeometry(0.12, 0.09, 0.05, 6), '#c9962a', x, y - 0.35, z); }
        else if (id === 'tahunbaru' && i % 2) put(glow, new THREE.SphereGeometry(0.075, 8, 6), c, x, y - 0.08, z);
        else put(solid, new THREE.ConeGeometry(0.15, 0.32, 3).scale(1, 1, 0.15), c, x, y - 0.17, z, Math.PI, 0, 0);
      }
    });
    if (id === 'agustusan') for (const [x, z] of [[-5.3, 1.25], [5.2, 1.35]]) { put(solid, new THREE.BoxGeometry(0.95, 0.32, 0.03), '#e01b1b', x + 0.5, 3.75, z); put(solid, new THREE.BoxGeometry(0.95, 0.32, 0.03), '#ffffff', x + 0.5, 3.43, z); }
    if (id === 'tahunbaru') for (const [x, z] of [[-5.3, 1.25], [5.2, 1.35]]) for (let i = 0; i < 5; i++) { const a = i * 1.26; put(solid, new THREE.SphereGeometry(0.2, 10, 8), ['#ff7ae6', '#ffd84a', '#8f7bff', '#5ad1ff', '#ffffff'][i], x + Math.cos(a) * 0.24, 2.5 + Math.sin(a * 2) * 0.16 + i * 0.05, z + Math.sin(a) * 0.24); }
    const G = this.deco = new THREE.Group(); G.name = 'dekorMusim';
    const M = (list, mat) => { const m = new THREE.Mesh(mergeGeometries(list), mat); m.userData.dynamic = true; G.add(m); };
    M(solid, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); M(glow, new THREE.MeshBasicMaterial({ vertexColors: true }));
    // papan ucapan
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 208; const x = cv.getContext('2d'), T = s.sign(yearOf(id));
    x.fillStyle = s.bg; x.fillRect(0, 0, 512, 208); x.strokeStyle = '#ffd84a'; x.lineWidth = 10; x.strokeRect(12, 12, 488, 184);
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.font = "800 62px 'Baloo 2',sans-serif"; x.fillText(T[0], 256, 72, 450); x.fillStyle = '#ffe37a'; x.fillText(T[1], 256, 142, 450);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.69), new THREE.MeshBasicMaterial({ map: tx, side: THREE.DoubleSide })); sg.position.set(3.75, 2.62, 1.12); sg.userData.dynamic = true; G.add(sg);
    this.g.scene.add(G);
  }

  /** Kembang api tahun baru: jam 23.30–01.00 di langit. */
  update(dt) {
    if (this.id !== 'tahunbaru' || this.g.state !== 'playing') return;
    const h = this.g.clock.hour;
    if (h < 23.5 || h > 25) return;
    this.fwT -= dt;
    if (this.fwT <= 0) { this.fwT = 0.7 + Math.random() * 1.2; this.burst(); }
    for (let i = this.fw.length - 1; i >= 0; i--) {
      const f = this.fw[i]; f.t += dt;
      const p = f.pts.geometry.attributes.position;
      for (let k = 0; k < f.vel.length; k++) { const v = f.vel[k]; v.y -= 2.5 * dt; p.setXYZ(k, p.getX(k) + v.x * dt, p.getY(k) + v.y * dt, p.getZ(k) + v.z * dt); }
      p.needsUpdate = true; f.pts.material.opacity = Math.max(0, 1 - f.t / 1.6);
      if (f.t > 1.6) { this.g.scene.remove(f.pts); f.pts.geometry.dispose(); f.pts.material.dispose(); this.fw.splice(i, 1); }
    }
  }
  burst() {
    const n = 40, pos = new Float32Array(n * 3), vel = [];
    const cx = -6 + Math.random() * 12, cy = 8 + Math.random() * 3, cz = -6 - Math.random() * 4;
    for (let i = 0; i < n; i++) {
      pos.set([cx, cy, cz], i * 3);
      const a = Math.random() * Math.PI * 2, b = Math.acos(2 * Math.random() - 1), s = 3 + Math.random() * 2;
      vel.push({ x: Math.sin(b) * Math.cos(a) * s, y: Math.cos(b) * s, z: Math.sin(b) * Math.sin(a) * s });
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const col = ['#ff5a5a', '#ffd84a', '#5ad1ff', '#9cff6b', '#ff7ae6'][Math.floor(Math.random() * 5)];
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: col, size: 0.35, transparent: true, depthWrite: false }));
    this.g.scene.add(pts); this.fw.push({ pts, vel, t: 0 });
    if (this.g.sfx.pop) this.g.sfx.pop();
  }
  clear() { for (const f of this.fw) { this.g.scene.remove(f.pts); f.pts.geometry.dispose(); f.pts.material.dispose(); } this.fw.length = 0; }
}
