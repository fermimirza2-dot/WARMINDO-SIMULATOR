// =====================================================================
// props3d.js — Properti 3D dari Blender (assets/properti.glb):
// gerobak, meja, kursi plastik, stasiun racik/minum, kompor, tabung gas,
// krat, tong, tumpukan kursi, motor.
//
// Model dimuat sekali; propModel() mengembalikan klon yang BERBAGI
// geometri. Material dibuat dari cache per nama (Lambert, flat shading)
// sehingga mergeStatic() di world.js tetap bisa menggabungkan draw call.
// =====================================================================
import * as THREE from 'three';
import { GLTFLoader } from './vendor/addons/loaders/GLTFLoader.js';

let MODELS = null;              // nama → Object3D asli
const MATS = new Map();         // nama material → MeshLambertMaterial (dipakai bersama)

export async function loadPropModels(url) {
  const gltf = typeof url === 'string' ? await new GLTFLoader().loadAsync(url) : await new GLTFLoader().parseAsync(url.data, '');   // v0.19.1: GLB dari memori
  MODELS = {};
  for (const o of gltf.scene.children) MODELS[o.name] = o;
  return true;
}

export const propsReady = () => !!MODELS;
export const hasProp = (name) => !!(MODELS && MODELS[name]);

function baseMat(src) {
  const key = src.name;
  if (MATS.has(key)) return MATS.get(key);
  let m;
  if (key === 'Glass' || key === 'Ice') m = new THREE.MeshLambertMaterial({ color: src.color, transparent: true, opacity: key === 'Glass' ? 0.28 : 0.55, depthWrite: false });
  else if (key === 'Water') m = new THREE.MeshBasicMaterial({ color: src.color });
  else if (key === 'WinLit') m = new THREE.MeshBasicMaterial({ color: '#ffcf73' });   // jendela menyala di malam hari
  else if (key === 'Blade') m = new THREE.MeshLambertMaterial({ color: src.color, transparent: true, opacity: 0.85 });
  else if (key === 'Kerupuk') m = new THREE.MeshLambertMaterial({ color: src.color, transparent: true, opacity: 0.75 });
  else m = new THREE.MeshLambertMaterial({ color: src.color, flatShading: false });
  m.name = key;
  MATS.set(key, m);
  return m;
}

/**
 * Klon model `name`. override: { NamaMaterial: Material } untuk material
 * khusus (mis. warna gerobak per tema, warna kursi per meja).
 */
export function propModel(name, override = {}) {
  const src = MODELS[name];
  const g = src.clone(true);
  g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.scale.set(1, 1, 1);
  g.traverse(o => {
    if (!o.isMesh) return;
    const n = o.material.name;
    const m = override[n] || baseMat(o.material);
    o.material = o.geometry.attributes.color ? aoMat(m) : m;   // v0.26: AO dipanggang di Blender (warna vertex)
  });
  // v0.33.3: semua motor (parkir di pangkalan/warung, motor sewaan, lalu lintas) pakai skuter HD
  if (name === 'motor' && !window.__noHD && VEH_HD.motor) {
    const t = override.Moto && override.Moto.color ? '#' + override.Moto.color.getHexString() : null;
    const hd = vehicleHD('motor', g, 1, t && t !== '#f5f5f5' ? t : null); if (hd) return hd;
  }
  return g;
}

/** v0.26: varian material yang memakai AO dari warna vertex (dicache per material asal). */
const AO_MATS = new Map();
function aoMat(m) {
  if (AO_MATS.has(m)) return AO_MATS.get(m);
  const a = m.clone(); a.vertexColors = true; a.userData.ao = true; a.name = m.name;
  AO_MATS.set(m, a);
  return a;
}

/** Material Lambert bernama (untuk override warna). */
export function colorMat(color, name) {
  const key = 'c:' + color;
  if (!MATS.has(key)) { const m = new THREE.MeshLambertMaterial({ color, flatShading: false }); m.name = name || key; MATS.set(key, m); }
  return MATS.get(key);
}

// =====================================================================
// v0.13: model "dipanggang" untuk objek bergerak (kendaraan lalu-lintas).
// Semua primitif ber-material Lambert digabung jadi SATU mesh berwarna
// vertex (1 draw call); bagian menyala (lampu) digabung jadi satu mesh
// Basic. Roda (node anak bernama *_Wheel*) dipanggang terpisah supaya
// bisa berputar. Hasil geometri di-cache per nama + warna pengganti.
// =====================================================================
import { mergeGeometries } from './vendor/addons/utils/BufferGeometryUtils.js';

const BAKED = new Map();
/** v0.26: AO mentah dari Blender cukup gelap → dilunakkan (sama dengan shader painterly). */
export const AO_MIN = 0.5;
const aoK = (a) => AO_MIN + (1 - AO_MIN) * Math.pow(Math.max(0, a), 0.6);
const LIT = new Set(['WinLit', 'Tail']);
export const VCOL_MAT = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: false });
export const LIT_MAT = new THREE.MeshBasicMaterial({ vertexColors: true });

function bakeNode(node, colors) {
  // gabungkan mesh di bawah `node` (tanpa anak *_Wheel*) dalam ruang lokal node
  node.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(node.matrixWorld).invert();
  const parts = { body: [], lit: [] };
  const col = new THREE.Color();
  const visit = (o) => {
    if (o !== node && /_Wheel\d+$/.test(o.name)) return;
    if (o.isMesh) {
      const name = o.material.name;
      let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      const AO = geo.attributes.color || null;   // v0.26: AO dari Blender → kalikan ke warna
      for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal') { if (k === 'color') continue; geo.deleteAttribute(k); }
      if (AO) geo.deleteAttribute('color');
      geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      if (colors[name]) col.set(colors[name]); else col.copy(o.material.color);
      if (name === 'WinLit') col.set('#ffe9a8');
      if (name === 'Tail') col.set('#ff3b30');
      const n = geo.attributes.position.count, arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const k = AO && !LIT.has(name) ? aoK(AO.getX(i)) : 1;
        arr[i * 3] = col.r * k; arr[i * 3 + 1] = col.g * k; arr[i * 3 + 2] = col.b * k;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      (LIT.has(name) ? parts.lit : parts.body).push(geo);
    }
    for (const c of o.children) visit(c);
  };
  visit(node);
  return { body: parts.body.length ? mergeGeometries(parts.body) : null, lit: parts.lit.length ? mergeGeometries(parts.lit) : null };
}

/**
 * Klon ringan untuk kendaraan: Group { body, lit, wheels[] }.
 * colors: { NamaMaterial: '#hex' } (mis. { CarBody: '#1565c0' }).
 */
export function bakedModel(name, colors = {}) {
  const key = name + JSON.stringify(colors);
  let b = BAKED.get(key);
  if (!b) {
    const src = MODELS[name];
    const root = bakeNode(src, colors);
    const wheels = [];
    src.traverse(o => { if (o !== src && /_Wheel\d+$/.test(o.name)) wheels.push({ pos: o.position.clone(), geo: bakeNode(o, colors).body, r: 0 }); });
    for (const w of wheels) { w.geo.computeBoundingBox(); w.r = (w.geo.boundingBox.max.y - w.geo.boundingBox.min.y) / 2; }
    b = { root, wheels };
    BAKED.set(key, b);
  }
  const g = new THREE.Group();
  if (b.root.body) { const m = new THREE.Mesh(b.root.body, VCOL_MAT); g.add(m); g.userData.body = m; }
  if (b.root.lit) { const m = new THREE.Mesh(b.root.lit, LIT_MAT); g.add(m); }
  g.userData.wheels = b.wheels.map(w => { const m = new THREE.Mesh(w.geo, VCOL_MAT); m.position.copy(w.pos); m.userData.r = w.r || 0.3; g.add(m); return m; });
  return g;
}

// ---------------- v0.33: GEROBAK HD (Tencent AI → Blender, ±40 rb segitiga) ----------------
// Dimuat di latar setelah game jalan; world.js memasang model ini menggantikan gerobak lama
// untuk tema Klasik (tema Cyberpunk/Sultan tetap memakai gerobak lama yang bisa diwarnai).
let GEROBAK_HD = null;
const GEROBAK_WAIT = new Set();
export async function loadGerobakHD(url) {
  const gltf = typeof url === 'string' ? await new GLTFLoader().loadAsync(url) : await new GLTFLoader().parseAsync(url.data, '');
  const root = gltf.scene;
  let map = null;
  root.traverse(o => { if (o.isMesh && o.material && o.material.map) map = o.material.map; });
  if (map) { map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; }
  const m = new THREE.MeshLambertMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.14 }); m.userData.vfx = 'cart';
  root.traverse(o => { if (o.isMesh) { o.material = m; o.castShadow = false; o.receiveShadow = false; o.userData.noPaint = true; } });
  root.name = 'GerobakHD';
  GEROBAK_HD = root;
  for (const fn of [...GEROBAK_WAIT]) { GEROBAK_WAIT.delete(fn); fn(root); }
  return true;
}
/** Panggil fn(model) begitu gerobak HD siap (langsung bila sudah dimuat). */
export function onGerobakHD(fn) { if (GEROBAK_HD) fn(GEROBAK_HD); else GEROBAK_WAIT.add(fn); }

// ---------------- v0.33: KENDARAAN HD (dipilih dari sheet Tencent AI, dirapikan di Blender) ----------------
// Satu GLB berisi node: angkot, bajaj, becak, mobil (city car), van, motor (skuter). Depan = +X, alas y=0.
const VEH_HD = {};
export async function loadKendaraanHD(url) {
  const gltf = typeof url === 'string' ? await new GLTFLoader().loadAsync(url) : await new GLTFLoader().parseAsync(url.data, '');
  const mats = new Map();
  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    const src = o.material; let m = mats.get(src);
    if (!m) {
      const map = src.map || null; if (map) { map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; }
      m = new THREE.MeshLambertMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.12 }); m.userData.vfx = 'car'; mats.set(src, m);
    }
    o.material = m;
  });
  for (const n of ['angkot', 'bajaj', 'becak', 'mobil', 'van', 'motor']) {
    const node = gltf.scene.getObjectByName(n);
    if (!node) continue;
    const g = new THREE.Group(); const c = node.clone(); c.position.set(0, 0, 0); g.add(c);
    const bb = new THREE.Box3().setFromObject(g); g.userData.len = bb.max.x - bb.min.x;
    VEH_HD[n] = g;
  }
  return true;
}
// v0.33.3: paket "24 urban cars" (low-poly bertekstur) → semua mobil lalu lintas; transit menggantikan pikap
const MOBIL_LIST = [];
export async function loadMobilHD(url) {
  const gltf = typeof url === 'string' ? await new GLTFLoader().loadAsync(url) : await new GLTFLoader().parseAsync(url.data, '');
  const mats = new Map();
  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    const conv = (src) => {
      let m = mats.get(src);
      if (!m) {
        const map = src.map || null; if (map) { map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; }
        m = new THREE.MeshLambertMaterial({ map, color: map ? 0xffffff : src.color, emissiveMap: map, emissive: map ? 0xffffff : 0x000000, emissiveIntensity: 0.12, transparent: src.transparent, opacity: src.opacity }); m.userData.vfx = 'car';
        mats.set(src, m);
      }
      return m;
    };
    o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
  });
  const mk = (node) => { const g = new THREE.Group(); const c = node.clone(); c.position.set(0, 0, 0); g.add(c); const bb = new THREE.Box3().setFromObject(g); g.userData.len = bb.max.x - bb.min.x; return g; };
  for (const node of [...gltf.scene.children]) {
    if (node.name.startsWith('car_')) MOBIL_LIST.push(mk(node));
    else if (node.name.startsWith('transit')) VEH_HD.transit = mk(node);
  }
  return MOBIL_LIST.length;
}
export function hasVehicleHD(n) { return n === 'mobil' ? (MOBIL_LIST.length > 0 || !!VEH_HD.mobil) : !!VEH_HD[n]; }
/** Klon kendaraan HD, diskalakan supaya panjangnya sama dengan model lama `ref` (posisi penumpang tetap pas). */
const TINT_MATS = new Map();
export function vehicleHD(n, ref, k = 1, tint = null) {
  const src = n === 'mobil' && MOBIL_LIST.length ? MOBIL_LIST[Math.floor(Math.random() * MOBIL_LIST.length)] : VEH_HD[n]; if (!src) return null;
  const g = new THREE.Group(); const m = src.children[0].clone(); g.add(m);
  // v0.33.3: warna bodi beragam — tekstur dikalikan warna (dicampur putih 45% supaya detail tetap terbaca)
  if (tint) {
    const key = n + tint;
    let tm = TINT_MATS.get(key);
    m.traverse(o => {
      if (!o.isMesh) return;
      if (!tm) { tm = o.material.clone(); tm.color = new THREE.Color(tint).lerp(new THREE.Color('#ffffff'), 0.45); tm.emissive = tm.color.clone(); TINT_MATS.set(key, tm); }
      o.material = tm;
    });
  }
  const rb = new THREE.Box3().setFromObject(ref); const len = (rb.max.x - rb.min.x) * k;
  m.scale.multiplyScalar(len / src.userData.len);
  g.userData.wheels = []; g.userData.hd = n; g.userData.body = m;
  return g;
}
