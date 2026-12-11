// =====================================================================
// vendors.js — v0.25: pedagang kaki lima di sekitar warmindo (malam).
// Murni suasana: gerobak nasi goreng, sate, martabak, pecel lele,
// angkringan + pembeli yang nongkrong, dan tukang bakso keliling.
//   • Tidak menghalangi jalur pelanggan (z 3.4–4.6) maupun kursi warung.
//   • Tanpa PointLight (mahal di HP) — cahaya pakai sprite glow.
//   • Badan gerobak digabung per material (mergeStatic) → draw call sedikit.
//   • Disembunyikan saat jelajah siang.
// =====================================================================
import * as THREE from 'three';
import { CharacterSprite, randomLook } from './characters.js';
import { glowTexture } from './textures.js';
import { mergeStatic, tagBg } from './world.js';

const MATS = new Map();
const M = (c) => { if (!MATS.has(c)) MATS.set(c, new THREE.MeshLambertMaterial({ color: c })); return MATS.get(c); };
const E = (c) => { const k = 'e' + c; if (!MATS.has(k)) MATS.set(k, new THREE.MeshBasicMaterial({ color: c })); return MATS.get(k); };
function box(g, w, h, d, mat, x, y, z, ry = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m; }
function cyl(g, rt, rb, h, mat, x, y, z, seg = 10) { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); m.position.set(x, y, z); g.add(m); return m; }

/** Papan nama (plane bertekstur kanvas). */
function sign(text, bg, fg = '#fff', w = 1.9, h = 0.45) {
  const c = document.createElement('canvas'); c.width = 384; c.height = 96;
  const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, 384, 96);
  x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 6; x.strokeRect(5, 5, 374, 86);
  x.fillStyle = fg; x.font = '800 46px "Baloo 2", system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, 192, 52, 360);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
  m.userData.dynamic = true;   // jangan digabung (tekstur unik)
  m.userData.bg = true;        // v0.26: ikut latar pra-render
  return m;
}
function at(o, x, y, z) { o.position.set(x, y, z); o.userData.bg = true; return o; }   // glow statis → latar
function glow(color, s) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(color), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  sp.scale.set(s, s, 1); return sp;
}

/** Gerobak dorong standar (dipakai nasi goreng, martabak, bakso). */
function cart(g, body, top, { w = 1.7, d = 0.8, glass = true } = {}) {
  box(g, w, 0.75, d, M(body), 0, 0.72, 0);
  box(g, w + 0.06, 0.06, d + 0.06, M('#e9e4d6'), 0, 1.12, 0);
  for (const sx of [-1, 1]) cyl(g, 0.22, 0.22, 0.08, M('#222'), sx * (w / 2 - 0.25), 0.22, d / 2 + 0.02, 12).rotation.x = Math.PI / 2;
  if (glass) {
    box(g, w * 0.9, 0.55, 0.04, M('#cfe8f0'), 0, 1.43, d / 2 - 0.05);
    for (const sx of [-1, 1]) box(g, 0.04, 0.6, d * 0.9, M('#e9e4d6'), sx * w * 0.45, 1.43, 0);
  }
  for (const sx of [-1, 1]) box(g, 0.05, 1.25, 0.05, M('#cfcfcf'), sx * (w / 2 - 0.05), 1.75, -d / 2 + 0.05);
  box(g, w + 0.3, 0.07, d + 0.35, M(top), 0, 2.38, 0.05);
}

export class Vendors {
  constructor(game) {
    this.g = game;
    this.root = new THREE.Group(); this.root.name = 'vendors';
    this.chars = []; this.smokes = []; this.flames = [];
    this.lite = game.gfx === 'rendah';
    this.build();
    game.scene.add(this.root);
  }

  person(look, x, z, anim = 'idle', yaw = 0) {
    const c = CharacterSprite(look, this.g.shadowTex);
    c.group.position.set(x, 0, z); c.freeFacing = true; c.face(yaw); c.yaw = yaw; c.model && (c.model.rotation.y = yaw);
    c.setAnim(anim); c.setMood('happy');
    c.t = Math.random() * 5;
    this.root.add(c.group); this.chars.push(c);
    return c;
  }
  smoke(x, y, z, color = '200,200,200', n = 6) {
    n = this.lite ? 2 : Math.min(n, 4);   // sprite = 1 draw call; secukupnya
    const list = [];
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(color), transparent: true, depthWrite: false, opacity: 0 }));
      s.userData.t = i / n; this.root.add(s); list.push(s);
    }
    this.smokes.push({ x, y, z, list });
  }
  flame(x, y, z) { const f = glow('255,140,40', 0.9); f.position.set(x, y, z); this.root.add(f); this.flames.push(f); return f; }

  build() {
    const R = this.root;
    const stat = new THREE.Group(); R.add(stat);   // bagian statis → digabung

    // 1) NASI GORENG (kiri, dekat motor parkir)
    { const s = new THREE.Group(); cart(s, '#c62828', '#f4c542');
      cyl(s, 0.32, 0.18, 0.12, M('#333'), 0.35, 1.22, -0.1, 14);         // wajan
      box(s, 0.25, 0.3, 0.25, M('#666'), -0.45, 1.3, -0.15);
      s.position.set(-7.1, 0, 0.6); stat.add(s);
      const t = sign('NASI GORENG', '#c62828'); t.position.set(-7.1, 2.75, 1.0); R.add(t);
      this.flame(-6.75, 1.3, 0.5);
      this.smoke(-6.75, 1.5, 0.5, '220,220,220');
      R.add(at(glow('255,210,120', 2.6), -7.1, 2.2, 0.9));
      this.person({ ...randomLook(), shirt: '#f2f2f2', hair: 'short', hairColor: '#1b1410' }, -7.1, -0.25, 'cook', 0);
      if (!this.lite) this.person(randomLook(), -6.2, 1.7, 'idle', Math.PI * 0.85);
      // kursi plastik
      for (const [x, c] of [[-8.0, '#1e88e5'], [-6.2, '#e53935']]) { cyl(stat, 0.2, 0.17, 0.42, M(c), x, 0.21, 1.6, 8); }
    }

    // 2) SATE MADURA (belakang kiri, depan ruko) — asap tebal
    { const s = new THREE.Group();
      box(s, 1.3, 0.75, 0.55, M('#6d4c41'), 0, 0.38, 0);
      box(s, 1.2, 0.12, 0.35, M('#2b2b2b'), 0, 0.82, 0.05);                 // panggangan
      for (let i = 0; i < 8; i++) box(s, 0.03, 0.03, 0.42, M('#a0522d'), -0.45 + i * 0.13, 0.9, 0.05);
      s.position.set(-4.4, 0, -3.3); stat.add(s);
      const t = sign('SATE MADURA', '#2e7d32', '#fff', 1.6, 0.4); t.position.set(-4.4, 1.55, -3.0); R.add(t);
      this.flame(-4.4, 0.95, -3.25).scale.set(1.4, 0.7, 1);
      this.smoke(-4.4, 1.0, -3.25, '230,230,230', 8);
      this.person({ ...randomLook(), hair: 'peci', hairColor: '#111', shirt: '#eeeeee', mustache: true }, -4.4, -3.95, 'cook', 0);
    }

    // 3) PECEL LELE (tenda spanduk, kiri belakang)
    { const s = new THREE.Group();
      for (const [x, z] of [[-1.2, -0.7], [1.2, -0.7], [-1.2, 0.8], [1.2, 0.8]]) box(s, 0.05, 2.0, 0.05, M('#9e9e9e'), x, 1.0, z);
      box(s, 2.6, 0.06, 1.8, M('#f9a825'), 0, 2.02, 0.05);
      box(s, 2.0, 0.08, 0.6, M('#8d6e63'), 0, 0.72, 0.1);                   // meja
      for (const x of [-0.6, 0.6]) box(s, 0.06, 0.7, 0.06, M('#5d4037'), x, 0.36, 0.1);
      box(s, 2.0, 0.05, 0.3, M('#5d4037'), 0, 0.42, 0.65);                  // bangku
      s.position.set(-9.0, 0, -2.4); stat.add(s);
      const t = sign('PECEL LELE', '#1565c0', '#fff', 2.5, 0.55); t.position.set(-9.0, 1.72, -1.52); R.add(t);
      R.add(at(glow('255,240,200', 2.2), -9.0, 1.9, -2.3));
      this.person({ ...randomLook(), hair: 'hijab', hijab: '#ad1457' }, -9.3, -3.0, 'cook', 0);
      if (!this.lite) this.person(randomLook(), -8.6, -1.65, 'eat', Math.PI);
    }

    // 4) MARTABAK (kanan belakang)
    { const s = new THREE.Group(); cart(s, '#ef6c00', '#6a1b9a', { w: 1.9 });
      cyl(s, 0.36, 0.36, 0.05, M('#212121'), 0.3, 1.18, -0.05, 16);       // loyang
      s.position.set(4.9, 0, -3.0); stat.add(s);
      const t = sign('MARTABAK MANIS', '#6a1b9a', '#ffd54f', 2.1, 0.45); t.position.set(4.9, 2.75, -2.6); R.add(t);
      R.add(at(glow('255,220,150', 2.6), 4.9, 2.2, -2.7));
      this.smoke(5.2, 1.4, -3.1, '240,225,200', 5);
      this.person({ ...randomLook(), shirt: '#ffffff', hair: 'short' }, 4.9, -3.75, 'cook', 0);
    }

    // 5) ANGKRINGAN (kiri tengah belakang) — tikar & pembeli lesehan
    { const s = new THREE.Group();
      box(s, 1.5, 0.7, 0.7, M('#6d4c41'), 0, 0.55, 0);
      box(s, 1.8, 0.06, 1.2, M('#37474f'), 0, 1.75, 0.15);                 // terpal
      for (const [x, z] of [[-0.8, -0.3], [0.8, -0.3], [-0.8, 0.6], [0.8, 0.6]]) box(s, 0.04, 1.2, 0.04, M('#8d6e63'), x, 1.15, z);
      for (let i = 0; i < 3; i++) cyl(s, 0.13, 0.13, 0.35, M('#cfd8dc'), -0.4 + i * 0.4, 1.08, 0, 10);   // ceret
      box(s, 2.2, 0.02, 1.3, M('#a1887f'), 0, 0.01, 1.3);                 // tikar
      s.position.set(-6.9, 0, -3.6); stat.add(s);
      const t = sign('ANGKRINGAN', '#4e342e', '#ffe082', 1.5, 0.36); t.position.set(-6.9, 1.95, -2.9); R.add(t);
      R.add(at(glow('255,190,110', 1.8), -6.9, 1.6, -3.3));
      this.person({ ...randomLook(), hair: 'peci', hairColor: '#111', shirt: '#795548' }, -6.9, -4.15, 'idle', 0);
      if (!this.lite) this.person(randomLook(), -7.3, -2.3, 'sit', Math.PI);
    }

    mergeStatic(stat);
    tagBg(stat);

    // 6) TUKANG BAKSO KELILING (jalan bolak-balik di belakang warung)
    {
      const b = new THREE.Group(); cart(b, '#1565c0', '#e53935', { w: 1.2, d: 0.6 });
      cyl(b, 0.22, 0.22, 0.35, M('#bdbdbd'), 0.25, 1.32, 0, 12);
      const t = sign('BAKSO', '#e53935', '#fff', 1.0, 0.3); t.position.set(0, 2.55, 0.35); b.add(t); t.userData.bg = false;   // ikut bergerak
      this.bakso = { cart: b, x: -11, dir: 1, wait: 0, z: -1.95, man: null };
      R.add(b);
      this.bakso.man = this.person({ ...randomLook(), hair: 'cap' }, -11.9, -1.95, 'walk', Math.PI / 2);
    }
  }

  /** Malam = tampil; jelajah siang = sembunyi. */
  setVisible(v) { if (this.root.visible !== v) this.root.visible = v; }

  update(dt) {
    if (!this.root.visible) return;
    // animasi karakter latar cukup ~30 fps (hemat CPU HP)
    this.acc = (this.acc || 0) + dt;
    if ((this.tick = !this.tick)) { for (const c of this.chars) c.update(this.acc); this.acc = 0; }
    // asap naik & memudar
    for (const s of this.smokes) for (const sp of s.list) {
      const u = (sp.userData.t = (sp.userData.t + dt * 0.35) % 1);
      sp.position.set(s.x + Math.sin(u * 6 + s.x) * 0.25 * u, s.y + u * 2.2, s.z - u * 0.3);
      const sc = 0.5 + u * 1.4; sp.scale.set(sc, sc, 1);
      sp.material.opacity = 0.45 * Math.sin(Math.PI * u);
    }
    // api wajan berkedip
    for (const f of this.flames) { const k = 0.75 + Math.random() * 0.4; f.material.opacity = k; }
    // bakso keliling: jalan → berhenti sebentar (ting-ting) → jalan lagi
    const b = this.bakso;
    if (b.wait > 0) {
      b.wait -= dt;
      if (b.wait <= 0) b.man.setAnim('walk');
    } else {
      b.x += b.dir * dt * 0.9;
      if (Math.abs(b.x) > 11) { b.dir *= -1; b.x = Math.sign(b.x) * 11; }
      if (Math.random() < dt * 0.06 && Math.abs(b.x) < 8) { b.wait = 4 + Math.random() * 3; b.man.setAnim('idle'); this.ting(); }
    }
    b.cart.position.set(b.x + b.dir * 0.95, 0, b.z);
    b.man.group.position.set(b.x, 0, b.z);
    b.man.face(b.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
  }

  /** "Ting ting" mangkok bakso (pelan). */
  ting() {
    const s = this.g.sfx;
    if (!s || !s.tone || !s.enabled) return;
    s.tone(1750, 0.06, { vol: 0.05 }); s.tone(1750, 0.06, { vol: 0.05, delay: 0.18 });
  }
}
