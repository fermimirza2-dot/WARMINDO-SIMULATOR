// =====================================================================
// props.js — OBJECT POOL untuk mangkuk mie & gelas di meja.
// Geometri dan material dibuat SEKALI lalu dipakai bersama; objek yang
// selesai dipakai disimpan lagi di pool (tidak di-dispose), sehingga
// tidak ada alokasi GPU/GC baru setiap pelanggan makan.
// Status "kotor" cukup menukar referensi material (tanpa clone).
// =====================================================================
import * as THREE from 'three';

const GEO = {
  bowl: new THREE.CylinderGeometry(0.17, 0.11, 0.12, 10),
  band: new THREE.CylinderGeometry(0.172, 0.15, 0.03, 10),
  noodle: new THREE.CylinderGeometry(0.15, 0.15, 0.02, 10),
  glass: new THREE.CylinderGeometry(0.075, 0.06, 0.22, 8),
};

const DRINK_COLORS = {
  esteh: '#b5651d', kopi: '#3b2314', kopisusu: '#a87445', estehjumbo: '#c0702a', josu: '#e8d35a', aneh: '#7cb342',
};

// cache material: key -> { clean, dirty }
const MAT = new Map();
function mat(key, color, opts = {}) {
  if (!MAT.has(key)) {
    const clean = new THREE.MeshLambertMaterial({ color, flatShading: !!opts.flat, transparent: !!opts.transparent, opacity: opts.opacity ?? 1 });
    const dirty = clean.clone();
    dirty.color.multiplyScalar(0.55);
    MAT.set(key, { clean, dirty });
  }
  return MAT.get(key);
}

export class PropPool {
  constructor(scene) {
    this.scene = scene;
    this.free = { bowl: [], glass: [] };
  }

  /** Mangkuk mie (kuah: warna mie lebih terang). */
  bowl(isKuah) {
    let g = this.free.bowl.pop();
    if (!g) {
      g = new THREE.Group();
      g.userData.kind = 'bowl';
      g.add(new THREE.Mesh(GEO.bowl));
      const band = new THREE.Mesh(GEO.band); band.position.y = 0.03; g.add(band);
      const noodle = new THREE.Mesh(GEO.noodle); noodle.position.y = 0.06; g.add(noodle);
      this.scene.add(g);
    }
    g.userData.mats = [mat('bowl', '#f5f5f5', { flat: true }), mat('band', '#e53935'), isKuah ? mat('kuah', '#e0b45a') : mat('goreng', '#c98a2b')];
    this.setDirty(g, false);
    g.visible = true;
    return g;
  }

  /** Gelas minuman (es teh jumbo lebih tinggi). */
  glass(drinkId) {
    let g = this.free.glass.pop();
    if (!g) {
      g = new THREE.Group();
      g.userData.kind = 'glass';
      g.add(new THREE.Mesh(GEO.glass));
      this.scene.add(g);
    }
    const tall = drinkId === 'estehjumbo' ? 1.5 : 1;
    const m = g.children[0];
    m.scale.y = tall; m.position.y = 0.11 * (tall - 1);
    g.userData.mats = [mat('drink-' + drinkId, DRINK_COLORS[drinkId] || '#b5651d', { transparent: true, opacity: 0.9 })];
    this.setDirty(g, false);
    g.visible = true;
    return g;
  }

  /** Tandai kotor/bersih dengan menukar material (tanpa alokasi). */
  setDirty(g, dirty) {
    g.children.forEach((m, i) => { const pair = g.userData.mats[i] || g.userData.mats[0]; m.material = dirty ? pair.dirty : pair.clean; });
  }

  /** Kembalikan ke pool. */
  release(g) {
    if (!g) return;
    g.visible = false;
    this.free[g.userData.kind].push(g);
  }
}
