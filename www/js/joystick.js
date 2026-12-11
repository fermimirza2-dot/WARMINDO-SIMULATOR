// =====================================================================
// joystick.js — Joystick virtual untuk jempol kiri (v0.12).
// Muncul di tempat jari pertama kali menyentuh area kiri bawah layar,
// keluaran vektor { x, y } dalam rentang -1..1 (y positif = ke atas layar).
// Juga mendukung tombol panah / WASD untuk uji di PC.
// =====================================================================
export class Joystick {
  constructor(zone, base, knob) {
    this.zone = zone; this.base = base; this.knob = knob;
    this.x = 0; this.y = 0;
    this.id = null;
    this.radius = 40;   // v0.12.1: tak terlihat; geser di mana saja di layar
    this.keys = new Set();
    this.enabled = false;

    zone.addEventListener('pointerdown', (e) => {
      if (!this.enabled || this.id !== null) return;
      e.preventDefault();
      this.id = e.pointerId;
      zone.setPointerCapture(e.pointerId);
      const r = zone.getBoundingClientRect();
      this.cx = e.clientX - r.left; this.cy = e.clientY - r.top;
      this.base.style.left = this.cx + 'px'; this.base.style.top = this.cy + 'px';
      this.base.classList.add('on');
      this.move(e);
    });
    zone.addEventListener('pointermove', (e) => { if (e.pointerId === this.id) this.move(e); });
    const end = (e) => {
      if (e.pointerId !== this.id) return;
      this.id = null; this.x = 0; this.y = 0;
      this.knob.style.transform = 'translate(-50%,-50%)';
      this.base.classList.remove('on');
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
    window.addEventListener('keydown', (e) => { if (this.enabled) this.keys.add(e.key.toLowerCase()); });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
  }

  move(e) {
    const r = this.zone.getBoundingClientRect();
    let dx = e.clientX - r.left - this.cx, dy = e.clientY - r.top - this.cy;
    const d = Math.hypot(dx, dy);
    if (d > this.radius) {
      // seret titik awal mengikuti jari (kontrol geser mengambang, v0.12.1)
      this.cx += dx * (1 - this.radius / d); this.cy += dy * (1 - this.radius / d);
      dx *= this.radius / d; dy *= this.radius / d;
    }
    if (!this.used && d > 12) { this.used = true; this.zone.classList.add('used'); }
    this.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    // zona mati kecil supaya karakter tidak gemetar
    const k = Math.max(0, (Math.min(d, this.radius) - 6) / (this.radius - 6));
    const n = d > 0 ? 1 / d : 0;
    this.x = dx * n * k; this.y = -dy * n * k;
  }

  /** Vektor input saat ini (joystick sentuh atau keyboard). */
  read() {
    if (this.id !== null) return { x: this.x, y: this.y };
    const K = this.keys;
    let x = (K.has('d') || K.has('arrowright') ? 1 : 0) - (K.has('a') || K.has('arrowleft') ? 1 : 0);
    let y = (K.has('w') || K.has('arrowup') ? 1 : 0) - (K.has('s') || K.has('arrowdown') ? 1 : 0);
    const d = Math.hypot(x, y) || 1;
    return { x: x / d, y: y / d };
  }

  setEnabled(on) {
    this.enabled = on;
    this.zone.hidden = !on;
    if (!on) { this.id = null; this.x = this.y = 0; this.base.classList.remove('on'); }
  }
}
