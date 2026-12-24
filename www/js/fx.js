// =====================================================================
// fx.js — v0.38: efek 2D di atas game (koin terbang, bintang, percikan,
// konfeti). Satu kanvas; hanya menggambar selama ada partikel, jadi
// tidak memakai baterai saat diam. Mode Hemat & "kurangi gerakan" = lebih sedikit.
// =====================================================================
const TAU = Math.PI * 2, MAX = 160;
const still = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Fx {
  constructor(game) {
    this.g = game; this.P = []; this.on = false;
    const c = this.cv = document.createElement('canvas'); c.id = 'fx'; c.setAttribute('aria-hidden', 'true');
    document.getElementById('app').appendChild(c); this.x = c.getContext('2d');
  }
  get k() { return still() ? 0 : this.g.gfx === 'rendah' ? 0.5 : 1; }
  add(p) { if (this.P.length < MAX) this.P.push({ t: 0, r: Math.random() * TAU, vr: (Math.random() - 0.5) * 8, ...p }); if (!this.on) this.start(); }
  start() {
    const d = Math.min(1.5, window.devicePixelRatio || 1), c = this.cv, w = c.clientWidth || innerWidth, h = c.clientHeight || innerHeight;
    if (c.width !== Math.round(w * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
    this.d = d; this.on = true; this.last = performance.now(); requestAnimationFrame((n) => this.step(n));
  }
  /** Koin terbang dari titik layar ke saldo; onHit(i) saat tiap koin tiba. */
  coins(x, y, n) {
    n = Math.round(n * this.k); const el = document.querySelector('.pill.money'); if (!n || !el) return;
    const b = el.getBoundingClientRect(), tx = b.left + 16, ty = b.top + b.height / 2;
    for (let i = 0; i < n; i++) this.add({ kind: 'coin', x, y, x0: x, y0: y, tx, ty, cx: (x + tx) / 2 + (Math.random() - 0.5) * 160, cy: Math.min(y, ty) - 20 + Math.random() * 90, life: 0.55 + i * 0.06, wait: i * 0.045, s: 8, hit: () => this.bump(el, i) });
  }
  bump(el, i) { el.classList.remove('bumped'); void el.offsetWidth; el.classList.add('bumped'); if (this.g.sfx.coin) this.g.sfx.coin(i); }
  burst(x, y, n = 12, cols = ['#ffd84a', '#ffffff', '#ff9a3d'], v = 170) {
    n = Math.round(n * this.k);
    for (let i = 0; i < n; i++) { const a = i / n * TAU + Math.random() * 0.4, s = v * (0.5 + Math.random() * 0.7); this.add({ kind: 'dot', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, g: 320, life: 0.5 + Math.random() * 0.3, s: 2.5 + Math.random() * 2.5, c: cols[i % cols.length] }); }
  }
  /** Bintang ulasan muncul satu per satu di atas pelanggan. */
  stars(x, y, n) {
    if (!this.k) return;
    for (let i = 0; i < 5; i++) this.add({ kind: 'star', x: x + (i - 2) * 21, y, y0: y, vr: 0, r: -Math.PI / 2, wait: i * 0.07, life: 1.15, s: 11, c: i < n ? '#ffd21f' : 'rgba(40,30,30,.45)' });
    if (n === 5) { this.add({ kind: 'ring', x, y, life: 0.5, wait: 0.35, s: 70, c: '#ffe37a' }); setTimeout(() => this.burst(x, y, 14), 350); }
  }
  confetti(n = 70) {
    n = Math.round(n * this.k); const w = innerWidth, C = ['#d62020', '#ffd21f', '#3ecf6e', '#4fc3f7', '#ff7ae6', '#ffffff'];
    for (let i = 0; i < n; i++) { const L = i % 2; this.add({ kind: 'conf', x: L ? -10 : w + 10, y: innerHeight * 0.55, vx: (L ? 1 : -1) * (140 + Math.random() * w * 0.75), vy: -260 - Math.random() * 330, g: 480, drag: 1.1, life: 1.9 + Math.random() * 0.8, s: 5 + Math.random() * 4, c: C[i % 6] }); }
  }
  step(now) {
    const dt = Math.min(0.04, (now - this.last) / 1000), x = this.x; this.last = now;
    x.setTransform(this.d, 0, 0, this.d, 0, 0); x.clearRect(0, 0, this.cv.width, this.cv.height);
    for (let i = this.P.length - 1; i >= 0; i--) {
      const p = this.P[i];
      if (p.wait > 0) { p.wait -= dt; continue; }
      p.t += dt; const k = p.t / p.life;
      if (k >= 1) { this.P.splice(i, 1); p.hit && p.hit(); continue; }
      p.r += p.vr * dt; this.draw(x, p, k, dt);
    }
    x.globalAlpha = 1;
    if (this.P.length) requestAnimationFrame((n) => this.step(n)); else { this.on = false; x.clearRect(0, 0, this.cv.width, this.cv.height); }
  }
  draw(x, p, k, dt) {
    if (p.kind === 'coin') {
      const e = k * k * (3 - 2 * k), q = 1 - e; p.x = q * q * p.x0 + 2 * q * e * p.cx + e * e * p.tx; p.y = q * q * p.y0 + 2 * q * e * p.cy + e * e * p.ty;
      const w = Math.abs(Math.cos(p.t * 12)) * 0.75 + 0.25; x.globalAlpha = 1;
      x.fillStyle = '#a86a00'; x.beginPath(); x.ellipse(p.x, p.y + 1.5, p.s * w, p.s, 0, 0, TAU); x.fill();
      x.fillStyle = '#ffd21f'; x.beginPath(); x.ellipse(p.x, p.y, p.s * w, p.s, 0, 0, TAU); x.fill();
      x.fillStyle = '#fff3a8'; x.beginPath(); x.ellipse(p.x, p.y, p.s * w * 0.55, p.s * 0.6, 0, 0, TAU); x.fill(); return;
    }
    if (p.vx !== undefined) { const f = p.drag ? Math.exp(-p.drag * dt) : 1; p.vx *= f; p.vy = p.vy * f + (p.g || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    x.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1; x.fillStyle = p.c;
    if (p.kind === 'dot') { x.beginPath(); x.arc(p.x, p.y, p.s * (1 - k * 0.6), 0, TAU); x.fill(); }
    else if (p.kind === 'conf') { x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillRect(-p.s / 2, -p.s / 2 * Math.cos(p.t * 9), p.s, p.s * Math.cos(p.t * 9) || 1); x.restore(); }
    else if (p.kind === 'ring') { x.globalAlpha = 1 - k; x.strokeStyle = p.c; x.lineWidth = 5 * (1 - k) + 1; x.beginPath(); x.arc(p.x, p.y, p.s * Math.sqrt(k), 0, TAU); x.stroke(); }
    else if (p.kind === 'star') {
      const s = p.s * (k < 0.16 ? k / 0.16 * 1.45 : k < 0.28 ? 1.45 - (k - 0.16) / 0.12 * 0.45 : 1), y = p.y0 - k * 16;
      x.beginPath(); for (let i = 0; i < 10; i++) { const a = p.r + i * Math.PI / 5, r = i % 2 ? s * 0.45 : s; x[i ? 'lineTo' : 'moveTo'](p.x + Math.cos(a) * r, y + Math.sin(a) * r); } x.closePath();
      x.lineJoin = 'round'; x.lineWidth = 4; x.strokeStyle = 'rgba(60,20,0,.85)'; x.stroke(); x.fill();
    }
  }
}
