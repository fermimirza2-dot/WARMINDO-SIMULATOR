// =====================================================================
// cat.js — Kucing oren maskot warung (2D billboard sprite).
// Jalan-jalan di sekitar gerobak, duduk, tidur. Tap untuk dielus &
// diberi makan → buff "Hoki +15% Tip" selama 2 menit.
// =====================================================================
import * as THREE from 'three';
import { emoteTexture, shadowTexture } from './textures.js';

const W = 128, H = 96;
// titik jalan-jalan (semuanya terlihat jelas dari kamera)
const SPOTS = [
  { x: 1.5, z: 0.85 }, { x: -1.0, z: 0.95 }, { x: 0.6, z: 3.55 },
  { x: -1.6, z: 3.5 }, { x: 2.6, z: 3.45 }, { x: 2.2, z: 0.9 },
];

export class Cat {
  constructor(scene) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = W; this.canvas.height = H;
    this.ctx = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;

    this.group = new THREE.Group();
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, transparent: true, alphaTest: 0.15 }));
    this.sprite.center.set(0.5, 0);
    this.sprite.scale.set(0.95, 0.95 * H / W, 1);
    this.group.add(this.sprite);

    const sh = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.3),
      new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = 0.02;
    this.group.add(sh);

    this.emote = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false }));
    this.emote.scale.set(0.42, 0.42, 1); this.emote.position.y = 0.95; this.emote.visible = false;
    this.emote.renderOrder = 10;
    this.group.add(this.emote);

    // mangkuk ikan (muncul saat diberi makan)
    this.dish = new THREE.Group();
    this.dish.add(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.06, 10), new THREE.MeshLambertMaterial({ color: '#e53935' })));
    const fish = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), new THREE.MeshLambertMaterial({ color: '#b0bec5' }));
    fish.scale.set(1.6, 0.5, 0.8); fish.position.y = 0.05; this.dish.add(fish);
    this.dish.visible = false;
    scene.add(this.dish);

    const p = SPOTS[0];
    this.group.position.set(p.x, 0, p.z);
    scene.add(this.group);

    this.state = 'sit';     // walk | sit | sleep | eat | happy
    this.timer = 3;
    this.target = null;
    this.face = 1;          // 1 = hadap kanan, -1 = kiri
    this.t = 0;
    this.key = '';
    this.draw(0);
  }

  /** Dipanggil saat di-tap. @returns {'fed'|'petted'} */
  pet(buffActive) {
    this.emote.material.map = emoteTexture('heart'); this.emote.material.needsUpdate = true;
    this.emote.visible = true; this.emoteT = 2.2;
    this.target = null;
    if (!buffActive) {
      this.state = 'eat'; this.timer = 5;
      this.dish.position.set(this.group.position.x + 0.35 * this.face, 0.03, this.group.position.z + 0.05);
      this.dish.visible = true;
      return 'fed';
    }
    this.state = 'happy'; this.timer = 1.8;
    return 'petted';
  }

  update(dt) {
    this.t += dt;
    if (this.emoteT > 0) { this.emoteT -= dt; this.emote.position.y = 0.95 + Math.sin(this.t * 4) * 0.04; if (this.emoteT <= 0) this.emote.visible = false; }

    this.timer -= dt;
    if (this.state === 'walk' && this.target) {
      const p = this.group.position, dx = this.target.x - p.x, dz = this.target.z - p.z, d = Math.hypot(dx, dz);
      const step = 0.9 * dt;
      // arah hadap di layar: kamera melihat dari depan-kanan, jadi +x dunia ≈ kanan layar
      this.face = (dx * 0.85 - dz * 0.53) >= 0 ? 1 : -1;
      if (d <= step) { p.x = this.target.x; p.z = this.target.z; this.target = null; this.state = Math.random() < 0.4 ? 'sleep' : 'sit'; this.timer = this.state === 'sleep' ? 10 + Math.random() * 8 : 4 + Math.random() * 5; }
      else { p.x += dx / d * step; p.z += dz / d * step; }
    } else if (this.timer <= 0) {
      if (this.state === 'eat') this.dish.visible = false;
      // pilih tempat baru
      let next;
      do { next = SPOTS[Math.floor(Math.random() * SPOTS.length)]; }
      while (Math.hypot(next.x - this.group.position.x, next.z - this.group.position.z) < 0.3);
      this.target = next; this.state = 'walk';
    }

    let frame = 0;
    if (this.state === 'walk') frame = Math.floor(this.t * 8) % 2;
    else if (this.state === 'eat' || this.state === 'happy') frame = Math.floor(this.t * 4) % 2;
    else frame = Math.floor(this.t * 1.2) % 2;
    const key = `${this.state}|${frame}|${this.face}`;
    if (key !== this.key) { this.key = key; this.draw(frame); }
  }

  // -------------------------------------------------------------------
  // Menggambar kucing oren belang (menghadap kanan, dibalik jika kiri)
  // -------------------------------------------------------------------
  draw(frame) {
    const g = this.ctx;
    g.clearRect(0, 0, W, H);
    g.save();
    if (this.face < 0) { g.translate(W, 0); g.scale(-1, 1); }
    g.lineJoin = 'round'; g.lineCap = 'round';
    const OUT = '#4a2208', ORANGE = '#f28c28', LIGHT = '#ffd39a';
    g.strokeStyle = OUT; g.lineWidth = 3;
    const sleeping = this.state === 'sleep';
    const sitting = this.state === 'sit' || sleeping;

    // ekor (mengibas)
    const sw = Math.sin(this.t * (sleeping ? 1 : 4)) * 10;
    g.strokeStyle = OUT; g.lineWidth = 11;
    g.beginPath(); g.moveTo(28, 70); g.quadraticCurveTo(8, 60 + sw, 14 + sw * 0.5, 34); g.stroke();
    g.strokeStyle = ORANGE; g.lineWidth = 6;
    g.beginPath(); g.moveTo(28, 70); g.quadraticCurveTo(8, 60 + sw, 14 + sw * 0.5, 34); g.stroke();
    g.strokeStyle = OUT; g.lineWidth = 3;

    // badan
    g.fillStyle = ORANGE;
    g.beginPath();
    if (sleeping) g.ellipse(62, 74, 38, 18, 0, 0, Math.PI * 2);
    else if (sitting) g.ellipse(56, 66, 26, 25, 0, 0, Math.PI * 2);
    else g.ellipse(60, 64, 36, 18, 0, 0, Math.PI * 2);
    g.fill(); g.stroke();
    // belang
    g.strokeStyle = '#c4621a'; g.lineWidth = 4;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(44 + i * 12, sleeping ? 60 : 50); g.lineTo(48 + i * 12, sleeping ? 68 : 60); g.stroke(); }
    g.strokeStyle = OUT; g.lineWidth = 3;

    // kaki
    if (!sleeping) {
      g.fillStyle = ORANGE;
      const legs = sitting ? [[44, 82], [64, 82]] : [[36, 74], [50, 74], [72, 74], [84, 74]];
      legs.forEach(([x, y], i) => {
        const lift = this.state === 'walk' && (i + frame) % 2 ? 4 : 0;
        g.beginPath(); g.roundRect ? g.roundRect(x - 5, y - lift, 10, 16, 4) : g.rect(x - 5, y - lift, 10, 16); g.fill(); g.stroke();
      });
    }

    // kepala
    const hx = sleeping ? 92 : sitting ? 70 : 92, hy = sleeping ? 70 : sitting ? 36 : 44;
    g.fillStyle = ORANGE;
    // telinga
    [[-14, -1], [14, 1]].forEach(([ox]) => {
      g.beginPath(); g.moveTo(hx + ox - 9, hy - 10); g.lineTo(hx + ox * 1.1, hy - 30); g.lineTo(hx + ox + 9, hy - 10); g.closePath(); g.fill(); g.stroke();
    });
    g.beginPath(); g.ellipse(hx, hy, 22, 19, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = LIGHT; g.beginPath(); g.ellipse(hx + 2, hy + 8, 11, 8, 0, 0, Math.PI * 2); g.fill();
    // mata
    g.fillStyle = OUT; g.strokeStyle = OUT; g.lineWidth = 2.5;
    if (sleeping || this.state === 'happy' || this.state === 'eat') {
      g.beginPath(); g.arc(hx - 8, hy - 2, 4, Math.PI * 0.1, Math.PI * 0.9); g.stroke();
      g.beginPath(); g.arc(hx + 9, hy - 2, 4, Math.PI * 0.1, Math.PI * 0.9); g.stroke();
    } else {
      g.fillStyle = '#7cc243';
      g.beginPath(); g.ellipse(hx - 8, hy - 3, 4, 5, 0, 0, 7); g.ellipse(hx + 9, hy - 3, 4, 5, 0, 0, 7); g.fill();
      g.fillStyle = OUT; g.fillRect(hx - 9, hy - 7, 2, 8); g.fillRect(hx + 8, hy - 7, 2, 8);
    }
    // hidung, mulut, kumis
    g.fillStyle = '#ff7b9c'; g.beginPath(); g.moveTo(hx, hy + 4); g.lineTo(hx + 4, hy + 4); g.lineTo(hx + 2, hy + 7); g.fill();
    g.strokeStyle = OUT; g.lineWidth = 1.5;
    [[-1, 5], [-1, 9], [1, 5], [1, 9]].forEach(([s, dy]) => { g.beginPath(); g.moveTo(hx + 2 + s * 8, hy + dy); g.lineTo(hx + 2 + s * 24, hy + dy - 3 + (dy - 5)); g.stroke(); });
    if (this.state === 'eat' && frame) { g.fillStyle = '#ff7b9c'; g.beginPath(); g.ellipse(hx + 3, hy + 13, 3, 4, 0, 0, 7); g.fill(); }
    g.restore();

    // zzz saat tidur
    if (sleeping) {
      g.fillStyle = '#ffffff'; g.font = 'bold 16px Arial';
      const off = (this.t * 10) % 12;
      g.fillText('z', 104, 30 - off * 0.5); g.font = 'bold 12px Arial'; g.fillText('z', 114, 18 - off * 0.3);
    }
    this.tex.needsUpdate = true;
  }
}
