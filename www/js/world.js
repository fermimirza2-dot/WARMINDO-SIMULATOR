// =====================================================================
// world.js — Membangun lingkungan 3D low-poly: jalan, trotoar, gerobak
// Warmindo, meja kayu, kursi plastik, lampu bohlam, gedung latar,
// motor lewat, dll. Semua dari geometri primitif (Box, Cylinder, ...).
// =====================================================================
import * as THREE from 'three';
import { propsReady, hasProp, propModel, colorMat, onGerobakHD } from './props3d.js';   // v0.11: model Blender
import * as TX from './textures.js';
import { LAYOUT } from './config.js';

// ---------------------------------------------------------------------
// CACHE geometri & material: objek dengan ukuran/warna sama berbagi satu
// buffer GPU & satu program shader → lebih sedikit memori dan state change.
// Material Lambert + flatShading = tampilan low-poly yang murah untuk HP.
// ---------------------------------------------------------------------
const MAT_CACHE = new Map();
const GEO_CACHE = new Map();
const mat = (color, extra = {}) => {
  // material dengan texture (map) tidak di-cache karena unik
  if (Object.values(extra).some(v => typeof v === 'object')) return new THREE.MeshLambertMaterial({ color, flatShading: false, ...extra });
  const key = color + JSON.stringify(extra);
  if (!MAT_CACHE.has(key)) MAT_CACHE.set(key, new THREE.MeshLambertMaterial({ color, flatShading: false, ...extra }));
  return MAT_CACHE.get(key);
};
function geo(key, make) {
  if (!GEO_CACHE.has(key)) GEO_CACHE.set(key, make());
  return GEO_CACHE.get(key);
}

function box(w, h, d, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo(`b${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d)), material);
  m.position.set(x, y, z);
  return m;
}
function cyl(rt, rb, h, seg, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo(`c${rt}|${rb}|${h}|${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), material);
  m.position.set(x, y, z);
  return m;
}

/**
 * Bekukan matriks objek statis: Three.js tidak perlu menghitung ulang
 * transform setiap frame (hemat CPU di HP).
 */
export function freezeStatic(root) {
  root.updateMatrixWorld(true);
  root.traverse(o => { o.matrixAutoUpdate = false; o.castShadow = false; o.receiveShadow = false; });
}

/** Tandai objek agar bisa di-tap (raycast) untuk membuka panel dapur. */
function tappable(obj, action) {
  obj.traverse(o => { o.userData.action = action; });
  return obj;
}

export function buildWorld(scene) {
  const refs = { tappables: [], bulbs: [], updaters: [] };
  const glowTex = TX.glowTexture();

  // ---------------- Langit & kabut malam ----------------
  scene.background = new THREE.Color('#0b1222');
  scene.fog = new THREE.Fog('#0b1222', 22, 46);

  // ---------------- Pencahayaan ----------------
  const hemi = new THREE.HemisphereLight('#7f93cc', '#3a2c20', 1.9); // cahaya bulan + pantulan tanah
  scene.add(hemi);
  refs.hemi = hemi;
  const moon = new THREE.DirectionalLight('#9fb2ff', 0.9);
  moon.position.set(-6, 12, 4);
  scene.add(moon);
  refs.moon = moon;

  // ---------------- Lantai, trotoar, jalan ----------------
  const paving = TX.tileTexture(); paving.repeat.set(9, 4);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 10), mat('#a8a29a', { map: paving, name: 'Paving' }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, -1);
  scene.add(ground);

  const curb = box(30, 0.14, 0.22, mat('#c9c2b5'), 0, 0.07, LAYOUT.sidewalkZ);
  scene.add(curb);
  // cat kerb hitam-putih
  for (let x = -15; x < 15; x += 1.2) scene.add(box(0.6, 0.145, 0.225, mat('#222'), x, 0.071, LAYOUT.sidewalkZ));

  const asphalt = TX.asphaltTexture(); asphalt.repeat.set(8, 2);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(40, 8), mat('#ffffff', { map: asphalt, name: 'Asphalt' }));
  road.rotation.x = -Math.PI / 2; road.position.set(0, -0.01, 8.1);
  scene.add(road);
  // marka putus-putus
  const lineGeo = new THREE.PlaneGeometry(1.2, 0.14), lineMat = new THREE.MeshBasicMaterial({ color: '#d8d2c0' });
  for (let x = -18; x < 18; x += 2.4) {
    const line = new THREE.Mesh(lineGeo, lineMat); // geometri & material dipakai bersama → digabung
    line.rotation.x = -Math.PI / 2; line.position.set(x, 0.005, 8.1);
    scene.add(line);
  }

  // ---------------- Gedung & ruko latar ----------------
  const bx = [-11, -7.2, -3.4, 0.6, 4.6, 8.6, 12.4];
  if (propsReady()) {
    // v0.11: ruko 2-3 lantai dari Blender; warna dinding, kanopi & papan nama bervariasi
    const walls = ['#2c3550', '#3b2f45', '#2d3f3a', '#40342a', '#2c3550', '#35303f', '#2a3b4a'];
    const awn = ['#2e7d32', '#c62828', '#1565c0', '#f9a825', '#6a1b9a', '#00838f', '#d84315'];
    const signs = ['#c62828', '#1565c0', '#2e7d32', '#e65100', '#ad1457', '#283593', '#00695c'];
    bx.forEach((x, i) => {
      const r = propModel(i % 3 === 1 ? 'ruko3' : 'ruko2', { Wall: colorMat(walls[i]), Awning: colorMat(awn[i]), Sign: colorMat(signs[i]) });
      r.position.set(x, 0, -6.2);
      scene.add(r);
    });
  } else {
  // satu atlas fasad + satu material untuk semua gedung (digabung jadi 1 draw call)
  const facadeMat = mat('#ffffff', { map: TX.buildingAtlas(bx.length) });
  bx.forEach((x, i) => {
    const h = 4 + ((i * 37) % 5) * 0.8;
    scene.add(box(3.8, h, 2.5, mat('#232a3d'), x, h / 2, -6.2));        // badan gedung
    scene.add(box(3.84, 0.06, 2.54, mat('#2a3147'), x, h + 0.03, -6.2)); // atap
    // fasad depan: plane dengan UV menunjuk ke sel atlas ke-i
    const fg = new THREE.PlaneGeometry(3.8, h);
    const uv = fg.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setX(k, (i + uv.getX(k)) / bx.length);
    const facade = new THREE.Mesh(fg, facadeMat);
    facade.position.set(x, h / 2, -6.2 + 1.26);
    scene.add(facade);
    // rolling door ruko di lantai dasar
    const door = box(2.6, 2.0, 0.05, mat('#4b5160'), x, 1.0, -4.93);
    scene.add(door);
    for (let y = 0.15; y < 2; y += 0.18) scene.add(box(2.6, 0.02, 0.06, mat('#3a3f4c'), x, y, -4.9));
  });
  }

  // ---------------- Pohon ----------------
  const tree = new THREE.Group();
  if (propsReady()) tree.add(propModel('pohon'));
  else {
  tree.add(cyl(0.18, 0.26, 2.2, 6, mat('#5b3b22'), 0, 1.1, 0));
  const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 0), mat('#1f4d2c'));
  leaves.position.y = 2.8; tree.add(leaves);
  const leaves2 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 0), mat('#28603a'));
  leaves2.position.set(0.7, 3.4, 0.3); tree.add(leaves2);
  }
  tree.position.set(-6.4, 0, -2.6);
  scene.add(tree);

  // ---------------- Lampu jalan (sodium oranye) ----------------
  const lamp = new THREE.Group();
  if (propsReady()) lamp.add(propModel('lampu_jalan'));
  else {
  lamp.add(cyl(0.07, 0.1, 5, 6, mat('#3d4250'), 0, 2.5, 0));
  lamp.add(box(1.4, 0.08, 0.08, mat('#3d4250'), -0.7, 4.95, 0));
  lamp.add(box(0.45, 0.14, 0.3, mat('#2c2f38'), -1.35, 4.88, 0));
  }
  const lampGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.glowTexture('255,170,80'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  lampGlow.scale.set(2.4, 2.4, 1); lampGlow.position.set(-1.35, 4.7, 0);
  lamp.add(lampGlow);
  const lampLight = new THREE.PointLight('#ffae5c', 14, 14, 1.4);
  lampLight.position.set(-1.35, 4.5, 0);
  lamp.add(lampLight);
  refs.lampLight = lampLight;   // warnanya berubah per cabang
  refs.lampGlow = lampGlow;
  lamp.position.set(7.4, 0, 3.6);
  scene.add(lamp);

  // ---------------- GEROBAK WARMINDO ----------------
  const cart = new THREE.Group();
  // Material KHUSUS gerobak (tidak di-cache/berbagi) → bisa diganti warnanya oleh tema (skins.js)
  const skin = {
    body: new THREE.MeshLambertMaterial({ color: '#178a8f', flatShading: false }),
    bodyDark: new THREE.MeshLambertMaterial({ color: '#0f6266', flatShading: false }),
    trim: new THREE.MeshLambertMaterial({ color: '#ffd21f', flatShading: false }),
    roof: new THREE.MeshLambertMaterial({ color: '#c62828', flatShading: false }),
    pole: new THREE.MeshLambertMaterial({ color: '#cfd3d6', flatShading: false }),
  };
  refs.skinMats = skin;
  const teal = skin.body, tealDark = skin.bodyDark, wood = mat('#ffffff', { map: TX.woodTexture('#9a6a38') });
  const P = propsReady();   // v0.11: pakai model Blender jika berhasil dimuat
  // papan menu di panel depan (tetap dari kode: teksturnya digambar canvas)
  const menuBoard = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.74), new THREE.MeshBasicMaterial({ map: TX.menuBoardTexture() }));
  menuBoard.position.set(1.15, 0.86, 0.565); cart.add(menuBoard);
  // v0.33: badan gerobak lama dibungkus `cartOld` supaya bisa ditukar dengan gerobak HD
  const cartOld = new THREE.Group(); cart.add(cartOld);
  const cartHD = new THREE.Group(); cartHD.visible = false; cart.add(cartHD);
  if (P) {
    // material tema (Klasik/Cyberpunk/Sultan) dipetakan ke material model Blender
    cartOld.add(propModel('gerobak', { Body: skin.body, BodyDark: skin.bodyDark, Trim: skin.trim, Roof: skin.roof, Pole: skin.pole }));
  } else {
  // badan gerobak
  cartOld.add(box(3.8, 1.0, 1.1, teal, 0, 0.85, 0));
  cartOld.add(box(3.9, 0.08, 1.2, wood, 0, 1.39, 0));       // meja atas kayu
  cartOld.add(box(3.8, 0.12, 1.1, tealDark, 0, 0.3, 0));     // alas
  // garis dekor kuning
  cartOld.add(box(3.82, 0.06, 1.12, skin.trim, 0, 1.25, 0));
  // roda
  [-1.4, 1.4].forEach(x => {
    const w = cyl(0.32, 0.32, 0.1, 10, mat('#1b1b1b'), x, 0.32, 0.6);
    w.rotation.x = Math.PI / 2; cartOld.add(w);
    const hub = cyl(0.1, 0.1, 0.12, 8, mat('#9aa0a6'), x, 0.32, 0.62);
    hub.rotation.x = Math.PI / 2; cartOld.add(hub);
  });
  // etalase kaca berisi bungkus mie (sisi kiri)
  const glass = box(1.5, 0.55, 0.7, new THREE.MeshLambertMaterial({ color: '#bfe8ff', transparent: true, opacity: 0.25 }), -1.05, 1.71, 0.12);
  cartOld.add(glass);
  cartOld.add(box(1.52, 0.04, 0.72, mat('#d0d6da'), -1.05, 1.99, 0.12));
  const packColors = ['#e53935', '#fdd835', '#43a047', '#fb8c00', '#e53935', '#fdd835'];
  for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) {
    cartOld.add(box(0.2, 0.22, 0.05, mat(packColors[(i + r) % 6]), -1.65 + i * 0.24, 1.56 + r * 0.24, 0.1 - r * 0.1));
  }
  // tiang & atap
  [[-1.85, -0.5], [1.85, -0.5], [-1.85, 0.5], [1.85, 0.5]].forEach(([x, z]) => cartOld.add(cyl(0.04, 0.04, 2.0, 6, skin.pole, x, 2.4, z)));
  const roof = box(4.3, 0.1, 1.7, skin.roof, 0, 3.42, 0);
  roof.rotation.x = 0.08; cartOld.add(roof);
  cartOld.add(box(0.05, 0.6, 0.05, mat('#cfd3d6'), -1.6, 3.6, 0.65));
  cartOld.add(box(0.05, 0.6, 0.05, mat('#cfd3d6'), 1.6, 3.6, 0.65));
  }   // akhir gerobak prosedural (sebagian, lanjut di bawah)
  // spanduk WARMINDO (tekstur canvas: nama warung & tema bisa diganti)
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 1.0), new THREE.MeshBasicMaterial({ map: TX.bannerTexture(), side: THREE.DoubleSide }));
  banner.position.set(0, 3.98, 0.7); // papan nama di atas atap
  cart.add(banner);
  refs.banner = banner;
  // v0.33: tukar gerobak lama ↔ HD. Dipanggil skins.js (HD hanya untuk tema Klasik).
  refs.cartHD = cartHD; refs.cartOld = cartOld; refs.cartHDWanted = true;
  refs.setCartHD = (on) => {
    refs.cartHDWanted = on;
    const use = on && cartHD.children.length > 0;
    cartHD.visible = use; cartOld.visible = !use;
    // gerobak HD: atap seng sampai y≈3.16 → spanduk naik sedikit; papan menu jadi papan berdiri di kiri depan;
    // tabung gas lama disembunyikan (gerobak HD sudah punya 2 tabung melon di rak bawah)
    banner.position.y = use ? 4.05 : 3.98;
    if (use) { menuBoard.position.set(-2.05, 0.62, 0.72); menuBoard.rotation.set(-0.12, 0.35, 0); }
    else { menuBoard.position.set(1.15, 0.86, 0.565); menuBoard.rotation.set(0, 0, 0); }
    if (refs.gasTank) refs.gasTank.visible = !use;
    refs.cartHDActive = use;
  };
  // v0.37: warnai ulang gerobak HD (tema Batik). Material digandakan sekali supaya model asli tidak ikut berubah.
  let tint = null, own = false;
  refs.tintCartHD = (c) => {
    tint = c; if (!cartHD.children.length || (!c && !own)) return;
    cartHD.traverse(o => { if (!o.isMesh) return; if (!own) { o.material = o.material.clone(); o.userData.base = o.material.color.clone(); } o.material.color.copy(o.userData.base); if (tint) o.material.color.multiply(new THREE.Color(tint)); });
    own = true;
  };
  if (!window.__noHD) onGerobakHD((m) => { cartHD.add(m.clone()); refs.setCartHD(refs.cartHDWanted); refs.tintCartHD(tint); });
  if (!P) {
  // renceng kopi/minuman saset tergantung
  const sachetColors = ['#5d4037', '#ffb300', '#6d4c41', '#e53935', '#3949ab', '#8d6e63'];
  for (let i = 0; i < 10; i++) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.22), mat(sachetColors[i % 6], { side: THREE.DoubleSide }));
    s.position.set(-1.75 + i * 0.12, 2.45 - (i % 2) * 0.03, -0.48);
    cartOld.add(s);
  }
  }

  // --- Stasiun RACIK (topping): telur, cabai, sayur, kornet ---
  const racik = new THREE.Group();
  if (P) racik.add(propModel('racik'));
  else {
  racik.add(box(0.9, 0.08, 0.5, mat('#e8e2d0'), 0, 0, 0));
  for (let i = 0; i < 6; i++) { // telur
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), mat('#f5ead6'));
    e.scale.y = 1.25; e.position.set(-0.32 + (i % 3) * 0.12, 0.09, -0.12 + Math.floor(i / 3) * 0.12); racik.add(e);
  }
  racik.add(cyl(0.11, 0.09, 0.12, 8, mat('#c62828'), 0.12, 0.08, -0.05)); // mangkuk cabai
  racik.add(cyl(0.11, 0.09, 0.12, 8, mat('#2e7d32'), 0.34, 0.08, -0.05)); // mangkuk sayur
  racik.add(cyl(0.08, 0.08, 0.13, 8, mat('#90a4ae'), 0.24, 0.08, 0.16));  // kaleng kornet
  }
  // diletakkan di atas etalase kaca supaya terlihat jelas dari kamera
  racik.position.set(-1.05, 2.05, 0.12);
  cart.add(tappable(racik, 'racik'));

  // --- Stasiun MINUMAN: termos + gelas + toples es ---
  const drinks = new THREE.Group();
  if (P) drinks.add(propModel('minum'));
  else {
  drinks.add(cyl(0.16, 0.18, 0.5, 8, mat('#d32f2f'), 0, 0.25, 0));      // termos
  drinks.add(cyl(0.1, 0.1, 0.06, 8, mat('#eeeeee'), 0, 0.53, 0));
  drinks.add(cyl(0.16, 0.16, 0.34, 8, new THREE.MeshLambertMaterial({ color: '#e3f2fd', transparent: true, opacity: 0.55 }), 0.4, 0.17, 0.05)); // toples es
  for (let i = 0; i < 3; i++) drinks.add(cyl(0.07, 0.06, 0.18, 8, new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.6 }), -0.35 + i * 0.0, 0.09 + i * 0.18, 0.15));
  }
  drinks.position.set(-0.1, 1.43, 0.2);
  cart.add(tappable(drinks, 'minum'));

  // --- KOMPOR + PANCI (tungku 1; tungku 2-3 dari upgrade, lihat facilities.js) ---
  const { group: kompor, flame } = makeKompor();
  kompor.position.set(1.15, 1.43, -0.1);
  cart.add(tappable(kompor, 'kompor'));
  refs.flame = flame;

  // Tabung gas melon 3 kg di samping gerobak
  const gas = new THREE.Group();
  if (P) gas.add(propModel('gas'));
  else {
  gas.add(cyl(0.2, 0.2, 0.42, 10, mat('#7cb342'), 0, 0.25, 0));
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat('#7cb342'));
  top.position.y = 0.46; gas.add(top);
  gas.add(cyl(0.05, 0.05, 0.12, 6, mat('#999'), 0, 0.68, 0));
  }
  gas.position.set(2.25, 0, -0.35);
  cart.add(gas); refs.gasTank = gas;
  if (refs.cartHDActive) gas.visible = false;

  // Bohlam kuning hangat menggantung dari atap
  [-1.0, 1.0].forEach((x, i) => {
    const cord = cyl(0.01, 0.01, 0.3, 4, mat('#111'), x, 3.23, 0.3);
    cart.add(cord);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff3c4' }));
    bulb.position.set(x, 3.04, 0.3); cart.add(bulb);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    glow.scale.set(1.6, 1.6, 1); glow.position.copy(bulb.position); cart.add(glow);
    const light = new THREE.PointLight('#ffc46b', 16, 13, 1.1);
    light.position.set(x, 2.8, 0.9); cart.add(light);
    refs.bulbs.push({ light, glow, bulb, base: 16, phase: i * 2.1 });
  });

  // pijakan kayu di belakang gerobak (agar penjual terlihat di atas meja)
  if (!P) cart.add(box(1.6, 0.5, 0.6, wood, 0.55, 0.25, -0.9));

  cart.position.set(0, 0, -0.1);
  cart.userData.rt = true;   // v0.26: tetap 3D realtime (skin & upgrade bisa berubah)
  scene.add(cart);
  refs.cart = cart;
  refs.kompor = kompor;
  // posisi dunia untuk sumber uap
  refs.steamOrigin = new THREE.Vector3(1.15, 1.95, -0.2);
  refs.tappables.push(racik, drinks, kompor);

  // ---------------- MEJA KAYU PANJANG ----------------
  const table = new THREE.Group();
  if (P) table.add(propModel('meja'));
  else {
  table.add(box(6.0, 0.08, 0.72, wood, 0, 0.8, 0));
  [[-2.85, -0.28], [2.85, -0.28], [-2.85, 0.28], [2.85, 0.28], [0, -0.28], [0, 0.28]].forEach(([x, z]) => table.add(box(0.08, 0.8, 0.08, mat('#6b4423'), x, 0.4, z)));
  // botol kecap, sambal, kerupuk di meja
  table.add(cyl(0.05, 0.06, 0.24, 6, mat('#3e2723'), -2.9 + 0.2, 0.96, -0.15));
  table.add(cyl(0.05, 0.06, 0.2, 6, mat('#c62828'), -2.9 + 0.35, 0.94, -0.15));
  const kerupuk = cyl(0.14, 0.14, 0.4, 8, new THREE.MeshLambertMaterial({ color: '#fff8e1', transparent: true, opacity: 0.7 }), 2.75, 1.04, -0.12);
  table.add(kerupuk);
  table.add(cyl(0.15, 0.15, 0.04, 8, mat('#1565c0'), 2.75, 1.26, -0.12));
  }
  table.position.set(0, 0, 1.55);
  table.userData.rt = true;
  scene.add(table);
  refs.tableZ = 1.55;

  // ---------------- KURSI PLASTIK ----------------
  const stoolColors = ['#e53935', '#1e88e5', '#43a047', '#fdd835'];
  LAYOUT.seats.forEach((s, i) => {
    const stool = new THREE.Group();
    if (P) stool.add(propModel('kursi', { Stool: colorMat(stoolColors[i]) }));
    else {
    stool.add(cyl(0.22, 0.26, 0.06, 10, mat(stoolColors[i]), 0, 0.45, 0));
    stool.add(cyl(0.2, 0.25, 0.42, 10, mat(stoolColors[i], { transparent: true, opacity: 0.9 }), 0, 0.21, 0));
    }
    stool.position.set(s.x, 0, s.z - 0.28); // pelanggan duduk sedikit di depan pusat kursi
    stool.userData.rt = true;
    scene.add(stool);
    (refs.rtGroups || (refs.rtGroups = [])).push(stool);
  });
  // tumpukan kursi plastik cadangan
  const stack = new THREE.Group();
  if (P) stack.add(propModel('kursi_tumpuk'));
  else {
  for (let i = 0; i < 4; i++) stack.add(cyl(0.22, 0.26, 0.1, 10, mat('#e53935'), 0, 0.3 + i * 0.1, 0));
  stack.add(cyl(0.2, 0.25, 0.3, 10, mat('#e53935'), 0, 0.15, 0));
  }
  stack.position.set(-4.3, 0, 0.5);
  scene.add(stack);

  // Krat botol + tong sampah
  if (P) {
    const crate = propModel('krat'); crate.position.set(-4.0, 0, -1.0); scene.add(crate);
    const bin = propModel('tong'); bin.position.set(3.4, 0, -0.6); scene.add(bin);
  } else {
  const crate = box(0.6, 0.35, 0.45, mat('#f9a825'), -4.0, 0.18, -1.0);
  scene.add(crate);
  for (let i = 0; i < 4; i++) scene.add(cyl(0.05, 0.05, 0.3, 6, mat('#2e7d32'), -4.18 + (i % 2) * 0.2, 0.45, -1.1 + Math.floor(i / 2) * 0.2));
  scene.add(cyl(0.25, 0.22, 0.7, 8, mat('#455a64'), 3.4, 0.35, -0.6));
  }

  // ---------------- Motor parkir ----------------
  const parked = makeMotor(mat, '#d32f2f');
  parked.position.set(-4.9, 0, 2.6); parked.rotation.y = 0.5;
  scene.add(parked);

  // ---------------- Motor lewat di jalan (ambience) ----------------
  const mover = makeMotor(mat, '#1565c0');
  const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.glowTexture('255,250,220'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  head.scale.set(1.2, 1.2, 1); head.position.set(0.75, 0.75, 0);
  mover.add(head);
  // pengendara sederhana: badan + helm
  mover.add(box(0.3, 0.6, 0.3, mat('#263238'), -0.1, 1.05, 0));
  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), mat('#fdd835'));
  helm.position.set(-0.05, 1.5, 0); mover.add(helm);
  mover.visible = false;
  mover.userData.dynamic = true;   // bergerak: jangan digabung ke batch statis
  scene.add(mover);
  const motorState = { t: 3, active: false, dir: 1 };
  refs.updaters.push((dt) => {
    if (!motorState.active) {
      motorState.t -= dt;
      if (motorState.t <= 0) {
        motorState.active = true;
        motorState.dir = Math.random() < 0.5 ? 1 : -1;
        mover.position.set(-motorState.dir * 22, 0, motorState.dir > 0 ? 9.6 : 6.6);
        mover.rotation.y = motorState.dir > 0 ? 0 : Math.PI;
        mover.visible = true;
      }
    } else {
      mover.position.x += motorState.dir * dt * 9;
      mover.position.y = Math.sin(performance.now() * 0.03) * 0.015;
      if (Math.abs(mover.position.x) > 23) {
        motorState.active = false; mover.visible = false;
        motorState.t = 4 + Math.random() * 7;
      }
    }
  });

  // Gabungkan semua mesh statis yang materialnya sama → draw call jauh lebih sedikit
  refs.banner.userData.dynamic = true;   // texture spanduk bisa diganti (Spanduk Kustom)
  refs.flame.userData.dynamic = true;    // api kompor bisa mati (Gas habis)
  refs.batchStats = mergeStatic(scene);
  // v0.26: grup realtime digabung per grupnya sendiri
  refs.rtGroups = [cart, table, ...(refs.rtGroups || [])];
  refs.rtGroups.forEach(g => mergeStatic(g));
  // stasiun dapur yang bisa di-tap juga digabung per grup (aksi tap tetap)
  refs.tappables.forEach(g => mergeStatic(g, true));
  tagBg(scene);   // v0.26
  return refs;
}

/**
 * STATIC BATCHING: mesh Lambert yang tidak bergerak & tidak bisa di-tap
 * digabung per material menjadi satu BufferGeometry. Ratusan kotak kecil
 * (kerb, kisi rolling door, kaki meja, bungkus mie, dst.) jadi beberapa
 * draw call saja. Dijalankan SEKALI saat dunia dibangun.
 */
/**
 * v0.26: tandai mesh/sprite statis sebagai bagian latar pra-render (userData.bg).
 * Yang di bawah grup realtime (rt), bergerak (dynamic) atau bisa di-tap (action) dilewati.
 */
export function tagBg(root) {
  root.traverse(o => {
    if (!o.isMesh && !o.isSprite) return;
    for (let p = o; p && p !== root.parent; p = p.parent) if (p.userData.rt || p.userData.dynamic || p.userData.action) return;
    if (o.isSkinnedMesh) return;
    o.userData.bg = true;
  });
}

export function mergeStatic(root, keepAction = false) {
  root.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const groups = new Map();
  root.traverse(o => {
    if (!o.isMesh || Array.isArray(o.material) || !(o.material.isMeshLambertMaterial || o.material.isMeshBasicMaterial)) return;
    for (let p = o; p && p !== root.parent; p = p.parent) if (p.userData.dynamic || (!keepAction && p.userData.action) || (p.userData.rt && p !== root)) return;   // v0.26: rt = objek realtime (tidak masuk latar pra-render)
    if (!groups.has(o.material)) groups.set(o.material, []);
    groups.get(o.material).push(o);
  });
  let before = 0, after = 0;
  const m4 = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new THREE.Vector3();
  for (const [material, meshes] of groups) {
    before += meshes.length;
    if (meshes.length < 2) { after += meshes.length; continue; }
    let vCount = 0, iCount = 0;
    for (const m of meshes) {
      const g = m.geometry;
      vCount += g.attributes.position.count;
      iCount += g.index ? g.index.count : g.attributes.position.count;
    }
    const pos = new Float32Array(vCount * 3), nor = new Float32Array(vCount * 3), uv = new Float32Array(vCount * 2);
    const col = material.vertexColors ? new Float32Array(vCount * 3).fill(1) : null;   // v0.26: AO warna vertex
    const idx = vCount > 65535 ? new Uint32Array(iCount) : new Uint16Array(iCount);
    let vo = 0, io = 0;
    for (const m of meshes) {
      const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, C = g.attributes.color;
      m4.multiplyMatrices(rootInv, m.matrixWorld); nm.getNormalMatrix(m4); // relatif terhadap root
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(m4); pos.set([v.x, v.y, v.z], (vo + i) * 3);
        if (N) { v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.set([v.x, v.y, v.z], (vo + i) * 3); }
        if (U) uv.set([U.getX(i), U.getY(i)], (vo + i) * 2);
        if (col && C) col.set([C.getX(i), C.getY(i), C.getZ(i)], (vo + i) * 3);
      }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx[io++] = g.index.getX(i) + vo;
      else for (let i = 0; i < P.count; i++) idx[io++] = i + vo;
      vo += P.count;
      m.parent.remove(m);
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (col) merged.setAttribute('color', new THREE.BufferAttribute(col, 3));
    merged.setIndex(new THREE.BufferAttribute(idx, 1));
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, material);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    if (keepAction) mesh.userData.action = root.userData.action; // tetap bisa di-tap
    root.add(mesh);
    after += 1;
  }
  return { before, after };
}

/** Kompor 1 tungku + panci rebus. Dipakai gerobak & meja kompor tambahan. */
export function makeKompor() {
  const kompor = new THREE.Group();
  if (!propsReady()) {
  kompor.add(box(0.7, 0.12, 0.5, mat('#37474f'), 0, 0.06, 0));
  kompor.add(cyl(0.12, 0.12, 0.03, 10, mat('#222'), 0, 0.13, 0));
  }
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.14, 8), new THREE.MeshBasicMaterial({ color: '#3d8bff', transparent: true, opacity: 0.85 }));
  flame.position.y = 0.17; kompor.add(flame);
  if (propsReady()) kompor.add(propModel('kompor'));   // model Blender (api tetap dari kode)
  else {
  kompor.add(cyl(0.26, 0.24, 0.3, 12, mat('#b0bec5'), 0, 0.32, 0));                                   // panci
  kompor.add(cyl(0.24, 0.24, 0.02, 12, new THREE.MeshBasicMaterial({ color: '#9fd3e6' }), 0, 0.46, 0)); // air
  kompor.add(box(0.36, 0.03, 0.04, mat('#222'), 0.42, 0.42, 0));                                     // gagang
  }
  return { group: kompor, flame };
}

export { box, cyl, mat, tappable };

/** Motor bebek low-poly. */
function makeMotor(mat, color) {
  if (hasProp('motor')) { const g = new THREE.Group(); g.add(propModel('motor', { Moto: colorMat(color) })); return g; }
  const g = new THREE.Group();
  [-0.55, 0.55].forEach(x => {
    const w = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.07, 6, 10), mat('#151515'));
    w.position.set(x, 0.3, 0); g.add(w);
  });
  g.add(box(0.9, 0.22, 0.24, mat(color), 0, 0.55, 0));
  g.add(box(0.55, 0.12, 0.28, mat('#222'), -0.15, 0.72, 0));   // jok
  g.add(box(0.12, 0.5, 0.12, mat(color), 0.5, 0.75, 0));        // stang depan
  g.add(box(0.06, 0.06, 0.6, mat('#999'), 0.52, 1.0, 0));       // setang
  return g;
}

/** Mangkuk mie untuk diletakkan di meja saat pelanggan makan. */
export function makeBowl(isKuah) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.11, 0.12, 10), new THREE.MeshLambertMaterial({ color: '#f5f5f5', flatShading: false })));
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.172, 0.15, 0.03, 10), new THREE.MeshLambertMaterial({ color: '#e53935' }));
  band.position.y = 0.03; g.add(band);
  const noodle = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 10), new THREE.MeshLambertMaterial({ color: isKuah ? '#e0b45a' : '#c98a2b' }));
  noodle.position.y = 0.06; g.add(noodle);
  return g;
}

/** Gelas minuman (warna sesuai jenis; es teh jumbo lebih tinggi). */
export function makeGlass(drinkId) {
  const color = { esteh: '#b5651d', kopi: '#3b2314', kopisusu: '#a87445', estehjumbo: '#c0702a', josu: '#e8d35a', aneh: '#7cb342' }[drinkId] || '#b5651d';
  const tall = drinkId === 'estehjumbo' ? 1.5 : 1;
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.22 * tall, 8), new THREE.MeshLambertMaterial({ color, transparent: true, opacity: 0.9 }));
  m.position.y = 0.11 * (tall - 1);
  g.add(m);
  return g;
}
