// =====================================================================
// bg.js — v0.26: latar malam pra-render bergaya lukisan.
//
// Lingkungan statis di sekitar warung (ruko, jalan, trotoar, pohon,
// lapak pedagang, dll.) dirender SEKALI di Blender (Cycles + Kuwahara +
// garis tepi) dari kamera isometrik yang sama dengan game, lalu dipasang
// sebagai satu gambar di belakang semua objek.
//
//   • Objek latar asli (userData.bg) dipindah ke layer tersembunyi.
//   • Bentuknya digabung jadi SATU mesh "proxy" yang hanya menulis depth,
//     jadi pelanggan / mobil yang lewat di belakang ruko/gerobak tetap
//     tertutup dengan benar.
//   • Objek realtime (gerobak, meja, kursi, fasilitas, karakter, kendaraan,
//     api, asap) tetap 3D biasa di atas latar.
//   • Hanya malam di area warung. Siang (jelajah) memakai dunia 3D biasa.
//
// Sumber Blender: WarmindoAssets/latar/warung_malam.blend
// Kamera Blender: ortho 22 × 18.0 unit, pusat CAM_TARGET, arah CAM_DIR.
// =====================================================================
import * as THREE from 'three';

export const BG = {
  url: 'assets/bg/latar_malam.jpg',
  coverW: 26, coverH: 26 * 2274 / 2816,       // harus sama dengan render Blender (v0.27: 26 × 21, 2816×2274 px)
  target: new THREE.Vector3(0.4, 1.0, 0.7),     // CAM_TARGET game
  dir: new THREE.Vector3(0.62, 0.72, 1).normalize(),
  region: { x0: -16, x1: 16, z0: -9, z1: 15 },  // proxy: hanya segitiga di sekitar warung
};
const HIDDEN_LAYER = 30;

/** v0.39: lukisan khas tempat jualan sekarang: kota Tur → cabang 2–4 → null (kampung asal). */
export const BRANCH_BG = [null, 'kampus', 'stasiun', 'kantor'];
export const paintedPlace = (g) => (g.tur && g.tur.city ? g.tur.city.id : (g.econ && BRANCH_BG[g.econ.branch]) || null);

export class PaintedBackdrop {
  constructor(game) {
    this.g = game; this.ready = false; this.active = false; this.failed = false;
    this.items = []; this.proxy = null; this.quad = null;
    this.tint = new THREE.Color(1, 1, 1);
    if (window.__noPaintedBg) { this.failed = true; return; }
    const tl = new THREE.TextureLoader();
    this.tl = tl; this.kota = null;
    tl.load(BG.url, (tex) => { this.tex = tex; this.buildQuad(); }, undefined, () => { this.failed = true; });
  }

  buildQuad() {
    const tex = this.tex;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;   // hemat memori (kamera tidak zoom)
    const mat = new THREE.MeshBasicMaterial({ map: tex, depthWrite: false, depthTest: false, toneMapped: false, fog: false });
    // v0.41: kabut jarak tipis di lukisan (bagian atas gambar = lebih jauh) supaya menyatu dengan kabut dunia 3D
    this.uMist = { value: 0 }; this.uMistC = { value: new THREE.Color() };
    mat.onBeforeCompile = (sh) => { sh.uniforms.uMist = this.uMist; sh.uniforms.uMistC = this.uMistC; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uMist; uniform vec3 uMistC;').replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, uMistC, uMist * smoothstep(0.52, 0.86, vMapUv.y));\n#include <opaque_fragment>'); };
    const q = new THREE.Mesh(new THREE.PlaneGeometry(BG.coverW, BG.coverH), mat);
    // hadap kamera persis seperti kamera Blender (ortho → jarak tidak berpengaruh)
    const eye = BG.target.clone().addScaledVector(BG.dir, 30);
    const tmp = new THREE.Camera(); tmp.position.copy(eye); tmp.lookAt(BG.target);   // Camera: -Z menghadap target (sama dgn kamera game)
    q.quaternion.copy(tmp.quaternion);
    q.position.copy(BG.target).addScaledVector(BG.dir, -45);
    q.renderOrder = -1000; q.frustumCulled = false; q.visible = false;
    q.userData.dynamic = true; q.name = 'latarLukis';
    this.quad = q; this.g.scene.add(q);
  }

  /** v0.38: ganti lukisan latar sesuai kota Tur Nusantara (null = kampung asal). Gambar lama dibuang dari memori. */
  setCity(id) {
    if (this.failed || this.kota === id || this.wantKota === id || (id && this.bad === id)) return;
    this.wantKota = id;
    if (!id) { this.swap(this.tex, null); return; }
    this.tl.load(`assets/bg/kota_${id}.jpg`, (tex) => {
      if (this.wantKota !== id) { tex.dispose(); return; }
      tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = tex.magFilter = THREE.LinearFilter;
      this.swap(tex, id);
    }, undefined, () => { this.wantKota = undefined; this.bad = id; });
  }
  swap(tex, id) {
    if (!this.quad) { setTimeout(() => this.swap(tex, id), 300); return; }
    const m = this.quad.material, old = m.map; m.map = tex; m.needsUpdate = true; this.kota = id; this.wantKota = undefined;
    if (old && old !== tex) old.dispose();     // unggahan GPU dilepas; gambar asal dimuat ulang otomatis saat dipakai lagi
  }

  /** Kumpulkan objek latar & gabungkan bentuknya jadi satu proxy depth. */
  buildProxy() {
    const scene = this.g.scene; scene.updateMatrixWorld(true);
    const R = BG.region, pos = [], v = new THREE.Vector3();
    const items = [];
    scene.traverse(o => {
      if (!o.userData.bg) return;
      items.push(o);
      if (!o.isMesh) return;
      const geo = o.geometry, P = geo.attributes.position; if (!P) return;
      const idx = geo.index ? geo.index.array : null, n = idx ? idx.length : P.count;
      const tri = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
      for (let i = 0; i < n; i += 3) {
        let inside = false;
        for (let k = 0; k < 3; k++) {
          const vi = idx ? idx[i + k] : i + k;
          tri[k].fromBufferAttribute(P, vi).applyMatrix4(o.matrixWorld);
          if (tri[k].x > R.x0 && tri[k].x < R.x1 && tri[k].z > R.z0 && tri[k].z < R.z1) inside = true;
        }
        if (inside) for (const t of tri) pos.push(t.x, t.y, t.z);
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const mat = new THREE.MeshBasicMaterial({ colorWrite: false });   // hanya depth
    const proxy = new THREE.Mesh(geo, mat);
    proxy.renderOrder = -999; proxy.frustumCulled = false; proxy.visible = false;
    proxy.userData.dynamic = true; proxy.name = 'latarProxy';
    this.proxy = proxy; this.items = items; scene.add(proxy);
    this.tris = pos.length / 9;
    this.ready = true;
  }

  setActive(on) {
    if (on === this.active) return;
    if (on && !this.ready) { if (!this.quad || !this.g.vendors) return; this.buildProxy(); }
    this.active = on;
    this.quad.visible = on; this.proxy.visible = on;
    for (const o of this.items) { if (on) o.layers.set(HIDDEN_LAYER); else o.layers.set(0); }
  }

  /** Apakah seluruh layar masih di dalam gambar latar? (layar super lebar → pakai 3D biasa) */
  fits() {
    const cam = this.g.camera;
    const w = (cam.right - cam.left) / cam.zoom, h = (cam.top - cam.bottom) / cam.zoom;
    const eye = this._eye || (this._eye = BG.target.clone().addScaledVector(BG.dir, 30));
    const off = this._off || (this._off = new THREE.Vector3());
    off.copy(cam.position).sub(eye);
    const e = cam.matrixWorld.elements;   // kolom 0 = kanan, kolom 1 = atas
    const ox = off.x * e[0] + off.y * e[1] + off.z * e[2], oy = off.x * e[4] + off.y * e[5] + off.z * e[6];
    return Math.abs(ox) + w / 2 <= BG.coverW / 2 + 0.05 && Math.abs(oy) + h / 2 <= BG.coverH / 2 + 0.05;
  }

  /** Dipanggil tiap frame: aktif hanya saat malam (bukan jelajah) + ikuti redup cuaca/listrik padam/cabang. */
  update() {
    if (this.failed || !this.quad) return;
    const g = this.g;
    const night = !(g.explore && g.explore.active);
    this.setActive(night && !window.__noPaintedBg && this.fits());
    // v0.38: di lukisan kota, sisa benda 3D kampung (pohon, kabel, tutup got) disembunyikan
    const hide = this.active && !!this.kota;
    if (hide !== !!this._hid) { const t = this._town || (this._town = g.scene.getObjectByName('town')); if (t) { if (hide) { this._tv = t.visible; t.visible = false; } else t.visible = this._tv !== false; this._hid = hide; const kb = g.scene.getObjectByName('kabel'); if (kb) kb.visible = !hide; } }
    if (!this.active) return;
    this.setCity(paintedPlace(g));
    const w = g.world;
    // hemisphere: 1.9 normal malam; hujan meredupkan; kilat menerangi
    let k = Math.min(1.6, Math.max(0.35, w.hemi.intensity / 1.9));
    if (g.night && g.night.blackout > 0) k *= 0.45;
    // tint cabang: bandingkan warna langit cabang dengan default (#7f93cc)
    const c = w.hemi.color;
    this.tint.setRGB(Math.min(1.25, c.r / 0.212 * 0.5 + 0.5), Math.min(1.25, c.g / 0.292 * 0.5 + 0.5), Math.min(1.25, c.b / 0.604 * 0.5 + 0.5), THREE.LinearSRGBColorSpace);
    if (this.kota) this.tint.lerp(this._w || (this._w = new THREE.Color(1, 1, 1)), 0.75);   // lukisan kota sudah punya warnanya sendiri
    this.uMist.value = this.mist || 0; this.uMistC.value.copy(g.scene.fog.color).multiplyScalar(1.6);
    this.quad.material.color.copy(this.tint).multiplyScalar(k * 0.9);   // 0.9: selaras dengan kecerahan objek 3D
  }
}
