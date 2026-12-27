// =====================================================================
// town.js — Kota di sekitar warung untuk jelajah siang hari (v0.12).
//
//   ← Pasar Tradisional (x≈-34) · Pangkalan Ojek (x≈-16) · WARUNG (x≈0)
//     · Rumah Kos (x≈20) · Taman Warga (x≈36) →
//
// Semua bangunan memakai model Blender (props3d.js) lalu digabung per
// material (mergeStatic) supaya draw call tetap sedikit.
// =====================================================================
import * as THREE from 'three';
import { TOWN, LAYOUT } from './config.js';
import { propModel, colorMat, hasProp } from './props3d.js';
import { BUMPS } from './traffic.js';
import { mergeStatic, box, mat, tagBg } from './world.js';
import * as TX from './textures.js';

/** Papan nama melayang (sprite canvas) di atas lokasi. */
export function labelSprite(text, bg = '#c62828') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const x = c.getContext('2d');
  x.font = '800 54px "Baloo 2", system-ui, sans-serif';
  const w = Math.min(500, x.measureText(text).width + 70);
  x.fillStyle = 'rgba(0,0,0,.35)'; roundRect(x, (512 - w) / 2 + 4, 18, w, 92, 30); x.fill();
  x.fillStyle = bg; roundRect(x, (512 - w) / 2, 12, w, 92, 30); x.fill();
  x.strokeStyle = '#fff'; x.lineWidth = 6; x.stroke();
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, 256, 60);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  s.scale.set(4, 1, 1);
  s.renderOrder = 5;
  return s;
}
function roundRect(x, l, t, w, h, r) { x.beginPath(); x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r); x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r); x.closePath(); }

export function buildTown(scene) {
  const g = new THREE.Group(); g.name = 'town';
  const obstacles = [];
  const block = (x0, x1, z0, z1) => obstacles.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1) });
  const put = (name, x, z, rot = 0, over) => {
    const m = propModel(name, over); m.position.set(x, 0, z); m.rotation.y = rot;
    if (/^(ruko|rumah_kos|pos_ojek)/.test(name)) m.userData.noCast = true;     // bayangannya jatuh ke belakang (tak terlihat)
    g.add(m); return m;
  };

  // ---------- alas besar di bawah semuanya (seberang jalan & ujung kota) ----------
  const base = new THREE.Mesh(new THREE.PlaneGeometry(170, 70), mat('#8f8a84'));
  base.rotation.x = -Math.PI / 2; base.position.set(0, -0.03, 10);
  scene.add(base);
  const farWalk = box(130, 0.14, 2.4, mat('#b5aea3'), 0, 0.0, 13.3);   // trotoar seberang
  g.add(farWalk);
  // ---------- perpanjang lantai, kerb & jalan ke kiri-kanan ----------
  for (const side of [-1, 1]) {
    const paving = TX.tileTexture(); paving.repeat.set(11, 4);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(37, 10), mat('#a8a29a', { map: paving, name: 'Paving' }));
    ground.rotation.x = -Math.PI / 2; ground.position.set(side * 33.5, 0, -1);
    scene.add(ground);
    const asphalt = TX.asphaltTexture(); asphalt.repeat.set(7, 2);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(50, 8), mat('#ffffff', { map: asphalt, name: 'Asphalt' }));
    road.rotation.x = -Math.PI / 2; road.position.set(side * 45, -0.01, 8.1);
    scene.add(road);
    g.add(box(37, 0.14, 0.22, mat('#c9c2b5'), side * 33.5, 0.07, LAYOUT.sidewalkZ));
    for (let x = 15.6; x < 52; x += 1.2) g.add(box(0.6, 0.145, 0.225, mat('#222'), side * x, 0.071, LAYOUT.sidewalkZ));
    const lineMat = new THREE.MeshBasicMaterial({ color: '#d8d2c0' });
    for (let x = 20; x < 54; x += 2.4) { const l = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.14), lineMat); l.rotation.x = -Math.PI / 2; l.position.set(side * x, 0.005, 8.1); g.add(l); }
  }

  // ---------- deretan ruko latar (kecuali area kos & taman) ----------
  const walls = ['#2c3550', '#3b2f45', '#2d3f3a', '#40342a', '#35303f', '#2a3b4a', '#3a3a2c'];
  const awn = ['#2e7d32', '#c62828', '#1565c0', '#f9a825', '#6a1b9a', '#00838f', '#d84315'];
  let i = 0;
  for (let x = -49.2; x <= 49.5; x += 3.8) {
    if (x > -13 && x < 14.5) continue;                       // ruko dekat warung sudah ada di world.js
    if (x > 16.5 && x < 23.5) continue;                      // rumah kos
    if (x > 27.5 && x < 44.5) continue;                      // taman
    const k = i++ % 7;
    put(k % 3 === 1 ? 'ruko3' : 'ruko2', x, -6.2, 0, { Wall: colorMat(walls[k]), Awning: colorMat(awn[(k + 3) % 7]), Sign: colorMat(awn[k]) });
  }
  block(-52, 52, -9, -4.85);

  // ---------- PANGKALAN OJEK ----------
  const o = TOWN.ojek;
  put('pos_ojek', o.x, o.z - 0.2);
  block(o.x - 1.55, o.x + 1.55, o.z - 0.85, o.z - 0.3);
  const motors = [];
  [[-1.9, 2.2, 0.4], [-0.6, 2.4, 0.2], [0.9, 2.3, -0.3], [2.2, 2.1, 0.5]].forEach(([dx, dz, r], k) => {
    const m = propModel('motor', { Moto: colorMat(['#7b3fb5', '#212121', '#d32f2f', '#1565c0'][k]) });
    m.position.set(o.x + dx, 0, o.z + dz); m.rotation.y = r; g.add(m); motors.push(m);
    block(o.x + dx - 0.7, o.x + dx + 0.7, o.z + dz - 0.3, o.z + dz + 0.3);
  });

  // ---------- PASAR TRADISIONAL ----------
  const p = TOWN.pasar;
  put('gapura', p.gate.x, p.gate.z);
  block(p.gate.x - 2.7, p.gate.x - 2.1, p.gate.z - 0.3, p.gate.z + 0.3);
  block(p.gate.x + 2.1, p.gate.x + 2.7, p.gate.z - 0.3, p.gate.z + 0.3);
  for (const L of TOWN.lapak) {
    put('lapak_' + L.id, L.x, L.z, L.rot);
    const horiz = Math.abs(Math.sin(L.rot)) < 0.5;
    if (horiz) block(L.x - 1.1, L.x + 1.1, L.z - 0.5, L.z + 0.5);
    else block(L.x - 0.5, L.x + 0.5, L.z - 1.1, L.z + 1.1);
  }
  // lantai pasar (semen) supaya terasa beda area
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 8), mat('#8d8a84'));
  floor.rotation.x = -Math.PI / 2; floor.position.set(p.x, 0.008, -0.5); g.add(floor);

  // ---------- RUMAH KOS ----------
  const k = TOWN.kos;
  put('rumah_kos', k.x, k.z);
  block(k.x - 2.3, k.x + 2.3, k.z - 1.6, k.z + 1.6);
  block(k.x - 2.3, k.x - 1.9, k.z + 2.6, k.z + 2.9);           // tiang pagar
  block(k.x - 0.5, k.x + 2.3, k.z + 2.6, k.z + 2.9);           // pagar kanan (pintu pagar di kiri)

  // ---------- TAMAN WARGA ----------
  const t = TOWN.taman;
  const gz1 = Math.min(t.z1, LAYOUT.sidewalkZ - 0.12);           // rumput berhenti di kerb (tidak meluber ke jalan)
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(t.x1 - t.x0, gz1 - t.z0), mat('#4f9a45'));
  grass.rotation.x = -Math.PI / 2; grass.position.set((t.x0 + t.x1) / 2, 0.01, (t.z0 + gz1) / 2); g.add(grass);
  // garis lapangan & titik penalti
  const lm = new THREE.MeshBasicMaterial({ color: '#e8f5e9' });
  const line = (w, d, x, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lm); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.02, z); g.add(m); };
  line(6, 0.08, t.x, -1.6); line(0.08, 2.4, t.x - 3, -2.8); line(0.08, 2.4, t.x + 3, -2.8);
  const spot = new THREE.Mesh(new THREE.CircleGeometry(0.15, 10), lm); spot.rotation.x = -Math.PI / 2; spot.position.set(t.x, 0.02, 0.4); g.add(spot);
  put('gawang', t.x, -3.6);
  block(t.x - 1.3, t.x + 1.3, -4.5, -3.3);
  put('bangku', t.x0 + 1.5, 3.6, Math.PI); put('bangku', t.x1 - 1.5, 3.6, Math.PI);
  [[t.x0 + 0.6, -3.6], [t.x1 - 0.6, -3.6], [t.x0 + 0.8, 1.0], [t.x1 - 0.8, 1.0]].forEach(([x, z]) => { put('pohon', x, z); block(x - 0.3, x + 0.3, z - 0.3, z + 0.3); });
  // pohon peneduh di sepanjang trotoar
  [-44, -24, -9.5, 12.5, 26, 47].forEach(x => { put('pohon', x, -3.2); block(x - 0.3, x + 0.3, -3.5, -2.9); });
  // lampu jalan tambahan
  [-26, -8, 24, 44].forEach(x => { const l = propModel('lampu_jalan'); l.position.set(x, 0, 3.6); g.add(l); });

  // =================================================================
  // v0.13: suasana jalanan khas Indonesia
  // =================================================================
  if (hasProp('tiang_listrik')) dressStreet(g, scene, put, block);

  // ---------- papan nama lokasi ----------
  const labels = [
    [TOWN.pasar.icon + ' PASAR', '#c62828', p.gate.x, 4.9, p.gate.z],
    [TOWN.ojek.icon + ' PANGKALAN OJEK', '#00897b', o.x, 3.6, o.z],
    ['🛖 POS KAMLING', '#5d4037', -12.2, 3.1, -3.3],   // v0.27
    [TOWN.kos.icon + ' KOS', '#6d4c41', k.x, 6.2, k.z + 1.6],
    [TOWN.taman.icon + ' TAMAN', '#2e7d32', t.x, 3.2, t.z1 - 0.4],
    [TOWN.warung.icon + ' WARUNGKU', '#ef6c00', 0.0, 5.0, 0.2],
  ];
  // v0.33.2: papan nama diperkecil lagi (2.8 → 2.0); Pangkalan Ojek & Pos Kamling dekat kamera → 1.7
  const labelSprites = labels.map(([txt, bg, x, y, z]) => { const s = labelSprite(txt, bg); const k = /OJEK|KAMLING/.test(txt) ? 1.7 : 2.0; s.position.set(x, y, z); s.scale.set(k, k / 4, 1); scene.add(s); return s; });

  scene.add(g);
  chunkMerge(g);
  tagBg(g);   // v0.26: latar pra-render
  // warung (gerobak, meja, tenda) juga penghalang saat berjalan
  block(-2.1, 2.5, -1.25, 0.75);
  block(-3.0, 3.0, 1.15, 1.95);
  return { group: g, obstacles, labels: labelSprites };
}

// ---------------------------------------------------------------------
// Tiang listrik + kabel kusut, spanduk, bendera, umbul-umbul, pos ronda,
// pot bunga, parabola, bak sampah, zebra cross, polisi tidur, selokan.
// ---------------------------------------------------------------------
function dressStreet(g, scene, put, block) {
  const NEAR_Z = 3.45, FAR_Z = 12.75;
  const nearX = [-47, -38.5, -29.5, -20, -11.5, 9.5, 18, 27, 46.5];
  const farX = [-54, -42, -30, -18, 18, 30, 42, 54];        // kosong di depan warung (pandangan malam bersih)
  for (const x of nearX) { put(x === -20 || x === 18 ? 'tiang_trafo' : 'tiang_listrik', x, NEAR_Z, Math.PI); block(x - 0.22, x + 0.22, NEAR_Z - 0.22, NEAR_Z + 0.22); }
  for (const x of farX) put(x === 30 || x === -42 ? 'tiang_trafo' : 'tiang_listrik', x, FAR_Z);

  // ----- kabel (satu LineSegments untuk semuanya) -----
  const pts = [];
  const cable = (ax, ay, az, bx, by, bz, sag, n = 10) => {
    let px = ax, py = ay, pz = az;
    for (let i = 1; i <= n; i++) {
      const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = ay + (by - ay) * t - sag * 4 * t * (1 - t);
      pts.push(px, py, pz, x, y, z); px = x; py = y; pz = z;
    }
  };
  const row = (xs, z, gapMax) => {
    for (let i = 0; i < xs.length - 1; i++) {
      const a = xs[i], b = xs[i + 1];
      if (b - a > gapMax) continue;
      for (const dz of [-0.65, 0, 0.65]) cable(a, 6.79, z + dz, b, 6.79, z + dz, 0.45);
      cable(a, 5.62, z, b, 5.62, z, 0.8);                                         // telepon
      for (let k = 0; k < 3; k++) cable(a, 5.45 + Math.random() * 0.2, z + (Math.random() - 0.5) * 0.3, b, 5.45 + Math.random() * 0.2, z + (Math.random() - 0.5) * 0.3, 0.9 + Math.random() * 0.8);   // kabel kusut
    }
  };
  row(nearX, NEAR_Z, 13); row(farX, FAR_Z, 13);
  // sambungan ke ruko (kabel rumah) & menyeberang jalan
  for (const x of nearX) for (let k = 0; k < 2; k++) cable(x, 5.6, NEAR_Z, x + (Math.random() - 0.5) * 5, 4.3 + Math.random() * 0.5, -4.55, 0.5 + Math.random() * 0.4, 8);
  for (const [a, b] of [[-29.5, -30], [18, 18], [46.5, 42]]) cable(a, 6.2, NEAR_Z, b, 6.2, FAR_Z, 0.7, 12);
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const wires = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#141414' }));
  wires.name = 'kabel'; wires.frustumCulled = false; wires.userData.dynamic = true;
  scene.add(wires);

  // ----- spanduk kampung -----
  const SP = [
    [-44.3, -4.5, 'PASAR PAGI KAMPUNG', 'BUKA SETIAP HARI 05.00', '#1565c0', '#fff59d'],
    [-21.2, -4.5, 'SEDOT WC 24 JAM', 'HUB. 0812-XXXX-XXXX', '#fdd835', '#c62828'],
    [12.4, -4.5, 'JUAL PULSA & KUOTA', 'TOKEN LISTRIK · BAYAR BPJS', '#2e7d32', '#ffffff'],
    [22.7, -0.75, 'TERIMA KOS PUTRA', 'KAMAR MANDI DALAM', '#6d4c41', '#fff3e0'],
    [36, -4.55, 'DIRGAHAYU RI', 'LOMBA 17-AN WARGA RW 05', '#c62828', '#ffffff'],
  ];
  for (const [x, z, l1, l2, bg, fg] of SP) {
    const banner = new THREE.MeshLambertMaterial({ map: TX.spandukTexture(l1, l2, bg, fg), side: THREE.DoubleSide });
    banner.name = 'Banner:' + l1;
    const m = put('spanduk', x, z, 0, { Banner: banner });
    m.traverse(o => { if (o.isMesh && o.material === banner) bannerUV(o.geometry); });
  }
  // ----- bendera merah putih & umbul-umbul -----
  let i = 0;
  for (let x = -49.2; x <= 49.5; x += 3.8) {
    if (x > -13 && x < 14.5) continue;
    if (x > 16.5 && x < 23.5) continue;
    if (x > 27.5 && x < 44.5) continue;
    const idx = i++, tall = (idx % 7) % 3 === 1;          // urutan sama dengan deret ruko di atas
    if (idx % 2 === 0) put('bendera', x + 1.55, -4.62);
    if (idx % 3 === 0) { put('pot_bunga', x - 1.1, -4.25); block(x - 1.6, x - 0.55, -4.6, -3.9); }
    if (idx % 3 === 1 || idx % 4 === 2) { const pb = put('parabola', x + 0.9, -6.9, Math.PI * 0.85); pb.position.y = tall ? 7.65 : 5.05; }
  }
  [[-37.2, 3.55], [-30.8, 3.55], [29.2, 4.4], [42.8, 4.4]].forEach(([x, z]) => { put('umbul', x, z); block(x - 0.15, x + 0.15, z - 0.15, z + 0.15); });
  // ----- pos ronda, bak sampah -----
  put('pos_ronda', -12.2, -3.3); block(-13.3, -11.1, -4.3, -2.3);
  [[-25.3, -4.1], [25.6, -4.15]].forEach(([x, z]) => { put('bak_sampah', x, z); block(x - 0.5, x + 0.5, z - 0.35, z + 0.35); });

  // ----- marka & perlengkapan jalan -----
  const white = mat('#e8e6dc');
  for (const zx of [-24.5, 25.8]) for (let z = 4.55; z < 11.9; z += 0.9) {
    const st = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.45), white);
    st.rotation.x = -Math.PI / 2; st.position.set(zx, 0.006, z); g.add(st);
  }
  const bumpTex = stripeTexture();
  for (const bx of BUMPS) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.07, 8), new THREE.MeshLambertMaterial({ map: bumpTex }));
    b.position.set(bx, 0.03, 8.1); g.add(b);
  }
  // selokan di depan ruko + tutup beton
  const ditch = new THREE.Mesh(new THREE.PlaneGeometry(104, 0.42), mat('#24282a'));
  ditch.rotation.x = -Math.PI / 2; ditch.position.set(0, 0.012, -4.7); g.add(ditch);
  for (let x = -50; x <= 50; x += 3.8) g.add(box(1.3, 0.05, 0.5, mat('#a19d95'), x, 0.03, -4.7));
  // tutup gorong-gorong di jalan
  const manM = mat('#3a3a3c');
  for (const [x, z] of [[-40, 6.6], [-8, 9.6], [7, 6.6], [33, 9.6], [-28, 9.6]]) {
    const c = new THREE.Mesh(new THREE.CircleGeometry(0.42, 12), manM); c.rotation.x = -Math.PI / 2; c.position.set(x, 0.008, z); g.add(c);
  }
  // rumput liar di tepi trotoar seberang
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(130, 1.6), mat('#5d8c47'));
  grass.rotation.x = -Math.PI / 2; grass.position.set(0, 0.005, 15.3); g.add(grass);
}

/** UV planar untuk kain spanduk (glTF tak membawa UV tanpa tekstur). */
function bannerUV(geo) {
  if (geo.userData.uvDone) return;
  geo.computeBoundingBox();
  const bb = geo.boundingBox, p = geo.attributes.position, uv = new Float32Array(p.count * 2);
  for (let k = 0; k < p.count; k++) {
    uv[k * 2] = (p.getX(k) - bb.min.x) / (bb.max.x - bb.min.x);
    uv[k * 2 + 1] = (p.getY(k) - bb.min.y) / (bb.max.y - bb.min.y);
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.userData.uvDone = true;
}

function stripeTexture() {
  const c = document.createElement('canvas'); c.width = 16; c.height = 128;
  const x = c.getContext('2d');
  for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#1d1d1d' : '#f9c80e'; x.fillRect(0, i * 16, 16, 16); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 4);
  return t;
}

/**
 * v0.17.1: gabung objek statis per potongan 18 m (sumbu x) supaya frustum
 * culling tetap bekerja (sebelumnya satu mesh raksasa = seluruh kota digambar
 * tiap frame, termasuk ke peta bayangan). Objek panjang (jalan, trotoar) tetap utuh.
 */
const CHUNK = 18;
function chunkMerge(g) {
  g.updateMatrixWorld(true);
  const chunks = new Map(), box3 = new THREE.Box3(), c = new THREE.Vector3();
  for (const o of [...g.children]) {
    if (o.userData.dynamic) continue;
    box3.setFromObject(o);
    if (box3.isEmpty() || box3.max.x - box3.min.x > CHUNK * 1.2) continue;      // objek panjang: biarkan
    box3.getCenter(c);
    const key = Math.floor(c.x / CHUNK) + (o.userData.noCast ? ':n' : ':c');
    if (!chunks.has(key)) { const cg = new THREE.Group(); cg.userData.noCast = !!o.userData.noCast; g.add(cg); chunks.set(key, cg); }
    chunks.get(key).attach(o);
  }
  for (const cg of chunks.values()) {
    mergeStatic(cg);
    if (cg.userData.noCast) cg.traverse(m => { if (m.isMesh) m.userData.noCast = true; });
    cg.userData.dynamic = true;                                                  // jangan digabung lagi oleh langkah berikut
  }
  mergeStatic(g);                                                                // sisa objek panjang
}
