// =====================================================================
// traffic.js — Lalu-lintas & pejalan kaki (v0.13).
//
// Jalan raya di depan warung (z 4.1 … 12.1), lajur kiri ala Indonesia:
//   lajur ke kanan (+x) dekat warung  · lajur ke kiri (−x) dekat kamera
// Tiap lajur punya 2 jalur: "mobil" (dekat marka tengah) & "pinggir"
// (motor, sepeda, becak, gerobak bakso). Motor bisa menyalip lewat jalur
// mobil. Semua kendaraan mengerem untuk kendaraan di depan & untuk
// pemain (lalu membunyikan klakson), pelan di polisi tidur, dan angkot
// "ngetem" sebentar di depan pasar.
// =====================================================================
import * as THREE from 'three';
import { bakedModel, vehicleHD, hasVehicleHD } from './props3d.js';
// v0.33: peluang kendaraan memakai model HD (sisanya model lama yang warnanya acak → tetap beragam)
// v0.33.3: semua mobil pakai paket mobil low-poly bertekstur, pikap → van Transit, angkot/bajaj/becak/motor HD
const HD_PICK = { mobil: () => 'mobil', pickup: () => 'transit', angkot: () => 'angkot', bajaj: () => 'bajaj', becak: () => 'becak', motor: () => 'motor' };   // v0.33.3: semua motor HD
// Lab simulasi (F9): paksa semua kendaraan yang punya model HD memakai HD
const HD_ALL = HD_PICK;
import { CharacterSprite, townLook, lookFor, randomBuild } from './characters.js';
import * as TX from './textures.js';

const X0 = -64, X1 = 64, SPAN = X1 - X0;
export const LANES = {
  [1]:  { car: 6.6, curb: 5.2 },     // ke kanan (sisi warung)
  [-1]: { car: 9.6, curb: 11.1 },    // ke kiri (sisi kamera)
};
export const BUMPS = [-21, 13.5];     // polisi tidur (x)
const NGETEM_X = -33;                 // angkot berhenti di depan gapura pasar

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const rnd = (a, b) => a + Math.random() * (b - a);

const TYPES = {
  motor:   { model: 'motor', track: 'curb', speed: [5.4, 7.4], two: true, colorKey: 'Moto', colors: ['#0f9d58', '#212121', '#d32f2f', '#1565c0', '#f5f5f5', '#7b1fa2', '#ef6c00'], rider: [0, 0.24, 0], honk: 'motor' },
  mobil:   { model: 'mobil', track: 'car', speed: [4.6, 6.0], colorKey: 'CarBody', colors: ['#e53935', '#1565c0', '#f5f5f5', '#424242', '#9e9e9e', '#2e7d32', '#fdd835', '#6d4c41'], honk: 'mobil' },
  angkot:  { model: 'angkot', track: 'car', speed: [4.0, 5.0], colorKey: 'CarBody', colors: ['#1e88e5', '#43a047', '#e53935', '#fb8c00', '#00897b', '#c0ca33'], honk: 'mobil', ngetem: true },
  pickup:  { model: 'pickup', track: 'car', speed: [4.2, 5.2], colorKey: 'CarBody', colors: ['#1565c0', '#eceff1', '#212121', '#c62828'], honk: 'mobil' },
  bajaj:   { model: 'bajaj', track: 'car', speed: [3.8, 4.8], honk: 'motor' },
  sepeda:  { model: 'sepeda', track: 'curb', speed: [2.0, 2.7], two: true, colorKey: 'Bike', colors: ['#1e88e5', '#e53935', '#43a047', '#212121', '#fdd835'], rider: [-0.02, 0.3, 0], honk: 'sepeda' },
  becak:   { model: 'becak', track: 'curb', speed: [1.6, 2.1], rider: [-0.52, 0.5, 0], passenger: [0.6, 0.27, 0], honk: 'sepeda' },
  bakso:   { model: 'gerobak_bakso', track: 'curb', speed: [0.9, 1.15], walker: [-1.35, 0, 0], honk: 'bakso' },
};
// populasi per lajur
const POP = {
  // v0.33.2: dikurangi 18 → 11 kendaraan (jalan terasa terlalu ramai)
  [1]:  ['motor', 'mobil', 'angkot', 'motor', 'bajaj', 'pickup'],
  [-1]: ['motor', 'mobil', 'becak', 'angkot', 'bakso'],
};

let BEAM_GEO = null, BEAM_MAT = null;
let UID = 0;

class Vehicle {
  constructor(sys, type, dir) {
    const T = TYPES[type];
    this.sys = sys; this.type = type; this.T = T; this.dir = dir; this.uid = ++UID;
    const colors = T.colorKey ? { [T.colorKey]: pick(T.colors) } : {};
    if (!T.two && type !== 'becak' && type !== 'bakso') colors.Steel = '#59616a';      // velg lebih gelap
    const old = bakedModel(T.model, colors);
    const hdn = window.__noHD ? null : window.__hdAll ? (HD_ALL[type] ? HD_ALL[type]() : null) : (HD_PICK[type] ? HD_PICK[type]() : null);
    const tint = type === 'motor' && colors.Moto && colors.Moto !== '#f5f5f5' ? colors.Moto : null;   // v0.33.3: skuter HD warna-warni
    this.group = (hdn && hasVehicleHD(hdn) && vehicleHD(hdn, old, 1, tint)) || old;
    this.group.rotation.y = dir > 0 ? 0 : Math.PI;
    const bb = new THREE.Box3().setFromObject(this.group);
    this.len = bb.max.x - bb.min.x; this.w = bb.max.z - bb.min.z;
    // v0.33.1: model HD sedikit lebih lebar (spion, atap becak) → jatah lajur tetap selebar model lama,
    // supaya becak/bajaj HD di lajur pinggir tidak "menutup" lajur mobil (lalu lintas jadi lambat)
    if (this.group !== old) { const ob = new THREE.Box3().setFromObject(old); this.w = Math.min(this.w, ob.max.z - ob.min.z + 0.04); }
    this.wheels = this.group.userData.wheels;
    this.group.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
    // pengendara
    this.chars = [];
    const seat = (pos, anim, look) => {
      const c = new CharacterSprite(look || townLook(), sys.g.shadowTex);
      c.freeFacing = true; c.face(Math.PI / 2); c.yaw = c.targetYaw = Math.PI / 2;
      c.setBuild && c.setBuild(anim === 'walk' ? randomBuild(false) : pick(['normal', 'gemuk', 'kurus', 'normal']));
      c.group.position.set(pos[0], pos[1], pos[2]);
      c.shadow.visible = false;
      c.setAnim(anim);
      this.group.add(c.group); this.chars.push(c);
      return c;
    };
    if (T.rider) {
      const look = type === 'motor' && Math.random() < 0.4 ? lookFor('ojol') : townLook();
      if (type === 'motor' && look.hair !== 'helmet' && Math.random() < 0.6) look.hair = 'helmet';
      this.rider = seat(T.rider, type === 'becak' ? 'sit' : 'ride', look);
    }
    if (T.passenger && Math.random() < 0.6) seat(T.passenger, 'sit');
    if (type === 'motor' && Math.random() < 0.3) seat([-0.42, 0.28, 0], 'ride');          // bonceng
    if (T.walker) { this.walkerChar = seat(T.walker, 'walk', { ...townLook(), hair: 'cap' }); }
    // sorot lampu (malam)
    if (!BEAM_GEO) {
      BEAM_GEO = new THREE.PlaneGeometry(1, 1); BEAM_GEO.rotateX(-Math.PI / 2);
      BEAM_MAT = new THREE.MeshBasicMaterial({ map: TX.glowTexture('255,226,150'), transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
    }
    if (type !== 'bakso' && type !== 'becak') {
      const beam = new THREE.Mesh(BEAM_GEO, BEAM_MAT);
      const big = !T.two;
      beam.scale.set(big ? 4.2 : 2.6, 1, big ? 2.2 : 1.2);
      beam.position.set(this.len / 2 + (big ? 1.8 : 1.1), 0.03, 0);
      beam.visible = false; beam.renderOrder = 1;
      this.group.add(beam); this.beam = beam;
    }
    this.trackZ = () => LANES[this.dir][this.T.track];
    this.z = this.trackZ(); this.tz = this.z;
    this.x = 0; this.v = 0;
    this.vmax = rnd(T.speed[0], T.speed[1]);
    this.overtake = 0; this.waitT = 0; this.honkCd = rnd(0, 2); this.stopT = 0; this.ngetemDone = false;
    sys.scene.add(this.group);
  }

  get front() { return this.x + this.dir * this.len / 2; }

  respawn(x) {
    this.x = x; this.v = this.vmax * 0.8;
    this.tz = this.z = this.trackZ(); this.overtake = 0; this.ngetemDone = false; this.stopT = 0; this.merge = false;
    this.vmax = rnd(this.T.speed[0], this.T.speed[1]);
    for (const c of this.chars) if (c !== this.walkerChar && Math.random() < 0.5) { const L = townLook(); if (this.type === 'motor' && c === this.rider) L.hair = Math.random() < 0.7 ? 'helmet' : L.hair; c.look = L; c.applyLook(); }
  }
}

class Walker {
  constructor(sys, dir, z) {
    this.sys = sys; this.dir = dir; this.z = z;
    const look = townLook();
    this.c = new CharacterSprite(look, sys.g.shadowTex);
    this.c.freeFacing = true;
    this.c.setBuild && this.c.setBuild(randomBuild(true));
    this.c.setAnim('walk');
    this.speed = this.c.build === 'anak' ? rnd(1.5, 1.9) : rnd(1.0, 1.4);
    this.x = rnd(X0, X1);
    this.c.group.position.set(this.x, 0, z);
    this.c.yaw = this.c.targetYaw = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    sys.scene.add(this.c.group);
  }
}

export class Traffic {
  constructor(game) {
    this.g = game; this.scene = game.scene;
    this.vehicles = [];
    for (const dir of [1, -1]) {
      const list = POP[dir];
      list.forEach((type, i) => {
        const v = new Vehicle(this, type, dir);
        v.x = X0 + (i + Math.random() * 0.6) * (SPAN / list.length);
        v.group.position.set(v.x, 0, v.z);
        this.vehicles.push(v);
      });
    }
    this.walkers = [new Walker(this, 1, 13.0), new Walker(this, -1, 13.8), new Walker(this, 1, 13.5), new Walker(this, -1, 13.1)];
    this.night = true;
    this.hero = null;            // {x,z} pemain jelajah (null saat malam)
    this.peds = [];              // v0.14: pejalan lain yang harus dihindari (nenek)
    this.t = 0;
  }

  /** v0.17.1: kepadatan lalu-lintas (mode grafis Rendah = separuh kendaraan). */
  setDensity(f = 1) {
    const by = { 1: [], [-1]: [] };
    for (const v of this.vehicles) by[v.dir].push(v);
    for (const list of Object.values(by)) list.forEach((v, i) => { v.on = i < Math.ceil(list.length * f); v.group.visible = v.on; });
    this.walkers.forEach((w, i) => { w.on = f >= 0.8 || i < 2; w.c.group.visible = w.on; });
  }

  /** v0.33.1: ganti model semua kendaraan (dipanggil saat model HD selesai dimuat — kendaraan awal dibuat
   *  sebelum HD siap — atau dari Lab Simulasi). Posisi, kecepatan, status aktif & lajur dipertahankan. */
  rebuildModels() {
    const VC = this.vehicles[0] && this.vehicles[0].constructor; if (!VC) return 0;
    let n = 0;
    this.vehicles = this.vehicles.map((v) => {
      if (this.g.explore && this.g.explore.ride && this.g.explore.ride.vehicle === v) return v;   // jangan ganti yang sedang dinaiki
      const nv = new VC(this, v.type, v.dir);
      nv.x = v.x; nv.z = v.z; nv.tz = v.tz; nv.v = v.v; nv.vmax = v.vmax; nv.overtake = v.overtake; nv.stopT = v.stopT; nv.ngetemDone = v.ngetemDone;
      nv.on = v.on; nv.group.visible = v.group.visible; nv.group.position.set(nv.x, 0, nv.z);
      this.scene.remove(v.group); n++;
      return nv;
    });
    this.setNight(this.night);
    return n;
  }

  setNight(on) {
    this.night = on;
    for (const v of this.vehicles) {
      if (v.beam) v.beam.visible = on;
      for (const c of v.chars) c.shadow.visible = false;
    }
  }

  /** Apakah titik (x,z) radius r bertabrakan dengan kendaraan? (pemain tak bisa menembus) */
  /** v0.19.5: kendaraan yang menempati titik (x, z), atau null. */
  vehicleAt(x, z, r = 0.3) {
    for (const v of this.vehicles) {
      if (v.on === false) continue;
      if (Math.abs(x - v.x) < v.len / 2 + r && Math.abs(z - v.z) < v.w / 2 + r) return v;
    }
    return null;
  }

  blocks(x, z, r = 0.3) {
    for (const v of this.vehicles) {
      if (v.on === false) continue;
      if (Math.abs(x - v.x) < v.len / 2 + r && Math.abs(z - v.z) < v.w / 2 + r) return true;
    }
    return false;
  }

  /** Jarak bebas di depan v pada jalur bertinggi-z `z` (memperhitungkan kendaraan & pemain). */
  gapAhead(v, z, ignoreSelf = true) {
    let gap = 99, who = null;
    for (const o of this.vehicles) {
      if (o === v || o.dir !== v.dir || o.on === false) continue;
      if (Math.abs(o.z - z) > (o.w + v.w) / 2 + 0.05) continue;
      // v0.33.1: dulu `d > -0.3` → kendaraan yang sudah telanjur tumpang > 30 cm dianggap tak ada & ditembus.
      // Sekarang: siapa pun yang titik tengahnya di depan dihitung (gap bisa negatif → berhenti sampai lepas).
      const ahead = (o.x - v.x) * v.dir;
      if (ahead < 0 || (ahead === 0 && o.uid < v.uid)) continue;
      const d = ahead - (o.len + v.len) / 2;
      if (d < gap) { gap = d; who = o; }
    }
    for (const q of this.peds) {                                     // v0.14: pejalan dikawal (nenek) selalu diberi jalan
      if (Math.abs(q.z - z) > v.w / 2 + 0.4) continue;
      const d = (q.x - v.x) * v.dir - v.len / 2 - 0.4;
      if (d > -0.4 && d < gap) { gap = d; who = 'hero'; }
    }
    const h = this.hero;
    if (h && Math.abs(h.z - z) < v.w / 2 + 0.35) {
      const d = (h.x - v.x) * v.dir - v.len / 2 - 0.35;
      // v0.13: pemain yang baru saja menyelonong ke jalan terlambat dilihat sopir → bisa ketabrak
      const seen = this.heroDown || this.heroRoadT > 0.9 || d < 1.0;
      if (seen && d > -0.4 && d < gap) { gap = d; who = 'hero'; }
    }
    return [gap, who];
  }

  trackClear(v, z, back = 4, ahead = 6) {
    for (const o of this.vehicles) {
      if (o === v || o.dir !== v.dir || o.on === false) continue;
      if (Math.abs(o.z - z) > (o.w + v.w) / 2 + 0.1) continue;
      const d = (o.x - v.x) * v.dir;
      if (d > -back - o.len / 2 && d < ahead + o.len / 2) return false;
    }
    const h = this.hero;
    if (h && Math.abs(h.z - z) < v.w / 2 + 0.5 && Math.abs(h.x - v.x) < ahead) return false;
    return true;
  }

  update(dt) {
    dt = Math.min(dt, 0.05);
    this.t += dt;
    const focusX = this.hero ? this.hero.x : 0;
    const H = this.hero;
    this.heroRoadT = H && H.z > 4.35 ? (this.heroRoadT || 0) + dt : 0;
    for (const v of this.vehicles) {
      if (v.on === false) continue;
      const T = v.T;
      let want = v.vmax;
      // polisi tidur
      for (const b of BUMPS) if (Math.abs(v.x - b) < 2.6) want = Math.min(want, T.two ? 2.6 : 1.7);
      // angkot ngetem di depan pasar
      if (T.ngetem && v.dir > 0 && !v.ngetemDone) {
        const d = NGETEM_X - v.x;
        // v0.33.1: menepi hanya kalau lajur pinggir kosong (motor/sepeda/becak); kalau penuh, batal ngetem
        if (d > 0 && d < 7 && v.tz !== LANES[1].curb + 0.25) { if (this.trackClear(v, LANES[1].curb + 0.25, 3, 7)) v.tz = LANES[1].curb + 0.25; else v.ngetemDone = true; }
        if (d > 0 && d < 7 && !v.ngetemDone) want = Math.min(want, 0.6 + d * 0.7);
        if (Math.abs(d) < 0.4 && v.stopT === 0) v.stopT = rnd(3, 6);
      }
      if (v.stopT > 0) {
        want = 0; v.stopT -= dt;
        if (v.stopT <= 0) { v.stopT = 0; v.ngetemDone = true; v.merge = true; }
      }
      // v0.33.1: selesai ngetem → tunggu lajur tengah kosong baru kembali (tidak memotong mobil)
      if (v.merge) { if (this.trackClear(v, v.trackZ(), 4, 3)) { v.merge = false; v.tz = v.trackZ(); } else want = Math.min(want, 0.8); }
      // jarak ke depan
      const [gap, who] = this.gapAhead(v, v.z);
      // ikut cek lajur tujuan saat sedang pindah lajur (menyalip / menepi / kembali)
      let gap2 = 99;
      if (Math.abs(v.tz - v.z) > 0.15) [gap2] = this.gapAhead(v, v.tz);
      const gapMin = Math.min(gap, gap2);
      const safe = 0.7 + v.v * 0.45;
      if (gapMin < safe) want = Math.min(want, Math.max(0, (gapMin - 0.5) * 2.2));
      // motor/sepeda menyalip lewat jalur mobil
      if (T.two) {
        const carZ = LANES[v.dir].car;
        if (!v.overtake && gap < 4 && who && (who === 'hero' || who.v < v.vmax * 0.75) && this.trackClear(v, carZ)) { v.overtake = 3.5; v.tz = carZ; }
        if (v.overtake > 0) {
          v.overtake -= dt;
          if (v.overtake <= 0) {
            if (this.trackClear(v, v.trackZ(), 2.5, 2.5)) { v.overtake = 0; v.tz = v.trackZ(); } else v.overtake = 0.6;
          }
        }
      }
      // percepatan / pengereman
      const a = want > v.v ? 2.6 : 9;
      v.v += Math.sign(want - v.v) * Math.min(Math.abs(want - v.v), a * dt);
      v.x += v.v * v.dir * dt;
      v.z += (v.tz - v.z) * Math.min(1, dt * 1.8);
      // klakson kalau terhalang pemain
      v.honkCd -= dt;
      if (who === 'hero' && v.v < 0.4) {
        v.waitT += dt;
        if (v.waitT > 0.8 && v.honkCd <= 0) { v.honkCd = rnd(2.5, 4); this.honk(T.honk, v); }
      } else v.waitT = 0;
      // gerobak bakso: "ting-ting" sesekali
      if (v.type === 'bakso' && v.honkCd <= 0) { v.honkCd = rnd(3.5, 6); if (Math.abs(v.x - focusX) < 14) this.g.sfx.ting && this.g.sfx.ting(this.vol(v)); }
      // putaran balik di ujung jalan
      if ((v.dir > 0 && v.x > X1) || (v.dir < 0 && v.x < X0)) {
        let nx = v.dir > 0 ? X0 - rnd(0, 6) : X1 + rnd(0, 6);
        // v0.33.1: cari celah lebih jauh (jalan ramai) & cek SEMUA lajur searah, bukan cuma lajur sendiri
        for (let k = 0; k < 14; k++) {
          const hit = this.vehicles.some(o => o !== v && o.on !== false && o.dir === v.dir && Math.abs(o.x - nx) < (o.len + v.len) / 2 + 2);
          if (!hit) break; nx -= v.dir * 4;
        }
        v.respawn(nx);
      }
      v.group.position.set(v.x, 0, v.z);
      // v0.13: ketabrak! (pemain berjalan, kendaraan masih melaju)
      if (H && !this.heroDown && v.v > 1.3 && this.canHit && this.canHit() &&
          Math.abs(H.x - v.x) < v.len / 2 + 0.22 && Math.abs(H.z - v.z) < v.w / 2 + 0.22) {
        this.heroDown = true;
        v.stopT = 1.6; v.v *= 0.3;
        if (this.onHit) this.onHit(v);
        setTimeout(() => this.honk(T.honk, v), 450);
      }
      // roda berputar
      const spin = v.v * dt;
      for (const w of v.wheels) w.rotation.z -= spin / w.userData.r;
      // animasi pengendara hanya bila dekat kamera
      if (Math.abs(v.x - focusX) < 24) for (const c of v.chars) {
        c.update(dt);
        if (c === v.walkerChar) c.mixer.timeScale = Math.min(1.2, v.v / 1.1);
      }
    }
    for (const w of this.walkers) {
      if (w.on === false) continue;
      w.x += w.dir * w.speed * dt;
      if (w.x > X1) w.x = X0; if (w.x < X0) w.x = X1;
      w.c.group.position.set(w.x, 0, w.z);
      if (Math.abs(w.x - focusX) < 24) w.c.update(dt);
    }
  }

  vol(v) {
    if (!this.hero) return 0.35;
    const d = Math.hypot(v.x - this.hero.x, v.z - this.hero.z);
    return Math.max(0, 1 - d / 18);
  }

  honk(kind, v) {
    const s = this.g.sfx, vol = this.vol(v);
    if (vol <= 0.05 || !s.honk) return;
    s.honk(kind, vol);
    if (this.onHonk) this.onHonk(v);
  }

  /** Lepas semua karakter dari pemutakhiran saat tidak dipakai (mis. __no3d). */
  dispose() {
    for (const v of this.vehicles) { this.scene.remove(v.group); v.chars.forEach(c => c.dispose()); }
    for (const w of this.walkers) { this.scene.remove(w.c.group); w.c.dispose(); }
  }
}
