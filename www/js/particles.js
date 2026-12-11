// =====================================================================
// particles.js — Uap panci (sprite pool). Intensitas naik saat merebus.
// =====================================================================
import * as THREE from 'three';
import { steamTexture } from './textures.js';

export class Steam {
  constructor(scene, origin, count = 24) {
    this.origin = origin.clone();
    this.pool = [];
    this.rate = 1.5;      // partikel per detik (idle)
    this.acc = 0;
    const tex = steamTexture();
    for (let i = 0; i < count; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }));
      s.visible = false;
      s.userData = { life: 0, max: 1, vx: 0, vz: 0 };
      scene.add(s);
      this.pool.push(s);
    }
  }

  setBoiling(on) { this.rate = on ? 14 : 1.5; }

  update(dt) {
    this.acc += dt * this.rate;
    while (this.acc >= 1) { this.acc -= 1; this.emit(); }
    for (const s of this.pool) {
      if (!s.visible) continue;
      const u = s.userData;
      u.life += dt;
      const k = u.life / u.max;
      if (k >= 1) { s.visible = false; continue; }
      s.position.y += dt * 0.7;
      s.position.x += u.vx * dt;
      s.position.z += u.vz * dt;
      const sc = 0.25 + k * 0.6;
      s.scale.set(sc, sc, 1);
      s.material.opacity = Math.sin(k * Math.PI) * 0.45;
    }
  }

  emit() {
    const s = this.pool.find(p => !p.visible);
    if (!s) return;
    s.visible = true;
    // tanpa alokasi Vector3 baru tiap partikel
    s.position.set(this.origin.x + (Math.random() - 0.5) * 0.3, this.origin.y, this.origin.z + (Math.random() - 0.5) * 0.3);
    s.userData.life = 0;
    s.userData.max = 1.2 + Math.random() * 0.8;
    s.userData.vx = (Math.random() - 0.5) * 0.2;
    s.userData.vz = (Math.random() - 0.5) * 0.2;
  }
}
