// =====================================================================
// facilities.js — Objek 3D hasil upgrade Toko. Semua fungsi "set..."
// aman dipanggil berkali-kali (objek hanya dibuat sekali).
//   • Tungku 2 & 3 : meja kompor tambahan di kiri gerobak
//   • Kipas angin  : baling-baling berputar & kepala menoleh
//   • TV nobar     : layar animasi pertandingan bola (canvas)
//   • Tenda terpal : terpal biru + meja & 2 kursi tambahan
//   • Spanduk      : teks spanduk diganti nama warung pemain
// =====================================================================
import * as THREE from 'three';
import { makeKompor, box, cyl, mat, tappable, mergeStatic } from './world.js';
import { bannerTexture, glowTexture, woodTexture, plaqueTexture } from './textures.js';
import { LAYOUT, DECOR } from './config.js';
import { propsReady, propModel, colorMat } from './props3d.js';   // v0.11: model Blender

export class Facilities {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.built = {};
    this.extraBurners = [];   // { group, flame, steamOrigin }
    this.updaters = [];
  }

  update(dt) { this.updaters.forEach(fn => fn(dt)); }

  // ---------------------------------------------------------------
  // Tungku tambahan. Mengembalikan origin uap baru untuk partikel.
  // ---------------------------------------------------------------
  setBurners(n) {
    const created = [];
    if (n >= 2 && !this.built.burnerTable) {
      const t = new THREE.Group();
      const wood = mat('#ffffff', { map: woodTexture('#8a5a2b') });
      t.add(box(1.0, 0.07, 1.45, wood, 0, 1.0, 0));
      [[-0.42, -0.62], [0.42, -0.62], [-0.42, 0.62], [0.42, 0.62]].forEach(([x, z]) => t.add(box(0.07, 1.0, 0.07, mat('#5d3a1a'), x, 0.5, z)));
      t.position.set(-2.75, 0, -0.3);
      this.scene.add(t);
      mergeStatic(t);
      this.built.burnerTable = t;
    }
    const spots = [[-2.75, 1.04, -0.62], [-2.75, 1.04, 0.05]];
    while (this.extraBurners.length < n - 1) {
      const [x, y, z] = spots[this.extraBurners.length];
      const { group, flame } = makeKompor();
      group.position.set(x, y, z);
      group.rotation.y = Math.PI / 2;
      flame.userData.dynamic = true;
      this.scene.add(tappable(group, 'kompor'));
      mergeStatic(group, true);
      this.world.tappables.push(group);
      const b = { group, flame, steamOrigin: new THREE.Vector3(x, y + 0.52, z) };
      this.extraBurners.push(b);
      created.push(b);
    }
    // reset level kompor (buka cabang): sembunyikan tungku di atas n
    this.extraBurners.forEach((b, i) => { b.group.visible = i < n - 1; });
    if (this.built.burnerTable) this.built.burnerTable.visible = n >= 2;
    return created;
  }

  setFlames(on) { this.extraBurners.forEach(b => { b.flame.visible = on; }); }

  // ---------------------------------------------------------------
  setKipas() {
    if (this.built.kipas) return;
    const g = new THREE.Group();
    const P = propsReady();
    if (P) g.add(propModel('kipas'));
    else {
    g.add(cyl(0.26, 0.3, 0.06, 12, mat('#eceff1'), 0, 0.03, 0));
    g.add(cyl(0.03, 0.03, 1.45, 6, mat('#cfd8dc'), 0, 0.75, 0));
    }
    const head = new THREE.Group();
    head.userData.dynamic = true;   // berputar: jangan digabung
    head.position.y = 1.55;
    if (P) head.add(propModel('kipas_kepala'));
    else {
    head.add(cyl(0.09, 0.11, 0.2, 10, mat('#29b6f6'), 0, 0, -0.08).rotateX(Math.PI / 2));
    const cage = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.015, 6, 20), mat('#e0e0e0'));
    cage.position.z = 0.06; head.add(cage);
    }
    const blades = new THREE.Group();
    blades.position.z = 0.05;
    for (let i = 0; i < 3; i++) {
      const bl = P ? propModel('kipas_bilah') : box(0.1, 0.27, 0.015, new THREE.MeshLambertMaterial({ color: '#4fc3f7', transparent: true, opacity: 0.85 }), 0, 0.14, 0);
      const arm = new THREE.Group(); arm.add(bl); arm.rotation.z = i * Math.PI * 2 / 3;
      blades.add(arm);
    }
    blades.add(cyl(0.05, 0.05, 0.05, 8, mat('#0288d1'), 0, 0, 0).rotateX(Math.PI / 2));
    head.add(blades);
    g.add(head);
    g.position.set(0, 0, 0.82); // di sela gerobak & meja, menghadap pelanggan
    this.scene.add(g);
    mergeStatic(g);
    this.built.kipas = g;
    // menghadap pelanggan, menoleh pelan kiri-kanan
    const baseYaw = 0;
    let t = 0;
    this.updaters.push((dt) => {
      t += dt;
      blades.rotation.z -= dt * 18;
      head.rotation.y = baseYaw + Math.sin(t * 0.6) * 0.7;
    });
  }

  // ---------------------------------------------------------------
  setTV() {
    if (this.built.tv) return;
    const g = new THREE.Group();
    if (propsReady()) g.add(propModel('tv'));
    else {
    g.add(box(1.2, 0.75, 0.55, mat('#6d4c41'), 0, 0.375, 0));       // lemari
    g.add(box(1.4, 0.86, 0.14, mat('#1b1b1b'), 0, 1.22, 0));         // badan TV
    g.add(box(0.5, 0.06, 0.25, mat('#1b1b1b'), 0, 0.78, 0));         // kaki TV
    g.add(cyl(0.01, 0.01, 0.5, 4, mat('#999'), -0.2, 1.85, 0).rotateZ(0.4)); // antena
    g.add(cyl(0.01, 0.01, 0.5, 4, mat('#999'), 0.2, 1.85, 0).rotateZ(-0.4));
    }

    // layar = canvas yang digambar ulang ~10 fps
    const c = document.createElement('canvas'); c.width = 256; c.height = 150;
    const ctx = c.getContext('2d');
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 0.75), new THREE.MeshBasicMaterial({ map: tex }));
    screen.position.set(0, 1.22, 0.075);
    g.add(screen);
    const glow = new THREE.PointLight('#8fc8ff', 3, 4, 1.5);
    glow.position.set(0, 1.2, 0.6); g.add(glow);

    g.position.set(-3.35, 0, -1.45);
    g.rotation.y = 0.55;
    this.scene.add(g);
    mergeStatic(g);
    this.built.tv = g;

    let t = 0, acc = 0, score = [0, 0], goalFlash = 0;
    // mode 'liga' (siaran biasa, gol acak) | 'timnas' (event Nobar, skor dari NobarSystem)
    this.tvState = { mode: 'liga', score: [0, 0] };
    this.setTVMode = (mode, sc, flash) => {
      this.tvState.mode = mode;
      if (sc) score = sc;
      else if (mode === 'liga') score = [0, 0];
      if (flash) goalFlash = 2.5;
      draw();
    };
    const draw = () => {
      const timnas = this.tvState.mode === 'timnas';
      // lapangan
      for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? '#2e8b3a' : '#34a043'; ctx.fillRect(i * 32, 0, 32, 150); }
      ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2;
      ctx.strokeRect(8, 20, 240, 122); ctx.beginPath(); ctx.moveTo(128, 20); ctx.lineTo(128, 142); ctx.stroke();
      ctx.beginPath(); ctx.arc(128, 81, 18, 0, 7); ctx.stroke();
      // pemain (titik) bergerak
      for (let i = 0; i < 10; i++) {
        const x = 30 + ((i * 47 + t * (20 + i * 3)) % 200);
        const y = 35 + ((i * 29) % 95) + Math.sin(t * 2 + i) * 6;
        ctx.fillStyle = i < 5 ? (timnas ? '#e53935' : '#e53935') : (timnas ? '#ffffff' : '#fdd835');
        ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill();
      }
      const bx = 128 + Math.sin(t * 1.3) * 90, by = 81 + Math.sin(t * 2.1) * 40;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(bx, by, 3, 0, 7); ctx.fill();
      // papan skor (tim fiktif)
      ctx.fillStyle = 'rgba(0,0,0,.75)'; ctx.fillRect(0, 0, 256, 18);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 13px Arial'; ctx.textAlign = 'center';
      ctx.fillText(timnas
        ? `INDONESIA ${score[0]} - ${score[1]} TAMU   ${String(Math.floor(t / 2) % 90 + 1).padStart(2, '0')}'`
        : `MERAH ${score[0]} - ${score[1]} KUNING   ${String(Math.floor(t / 2) % 90 + 1).padStart(2, '0')}'`, 128, 13);
      if (timnas) { ctx.fillStyle = '#e53935'; ctx.fillRect(0, 142, 128, 8); ctx.fillStyle = '#fff'; ctx.fillRect(128, 142, 128, 8); }
      if (goalFlash > 0) {
        ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(0, 55, 256, 40);
        ctx.fillStyle = '#ffe14a'; ctx.font = '900 30px Arial Black, Arial'; ctx.fillText('GOOOL!', 128, 86);
      }
      tex.needsUpdate = true;
    };
    this.updaters.push((dt) => {
      t += dt; acc += dt;
      goalFlash = Math.max(0, goalFlash - dt);
      glow.intensity = 2.5 + Math.sin(t * 9) * 0.6;
      // siaran liga biasa: gol acak (saat Nobar Timnas, gol diatur NobarSystem)
      if (this.tvState.mode === 'liga' && g.visible && Math.random() < dt / 45) { score[Math.random() < 0.5 ? 0 : 1]++; goalFlash = 2.5; this.onGoal && this.onGoal(); }
      if (acc > 0.1) { acc = 0; draw(); }
    });
    draw();
  }

  setTVVisible(on) { if (this.built.tv) this.built.tv.visible = on; }

  /** Bendera merah-putih kecil di atap gerobak saat Nobar Timnas. */
  setBunting(on) {
    if (!this.built.bunting) {
      const g = new THREE.Group();
      const triGeo = new THREE.ConeGeometry(0.09, 0.22, 3);
      const red = new THREE.MeshBasicMaterial({ color: '#e53935' }), white = new THREE.MeshBasicMaterial({ color: '#ffffff' });
      for (let i = 0; i < 16; i++) {
        const tri = new THREE.Mesh(triGeo, i % 2 ? white : red);
        tri.rotation.x = Math.PI; tri.position.set(-2.1 + i * 0.28, 3.25 - Math.sin(i / 15 * Math.PI) * 0.15, 0.92);
        g.add(tri);
      }
      this.scene.add(g);
      mergeStatic(g);
      this.built.bunting = g;
    }
    this.built.bunting.visible = on;
  }

  // ---------------------------------------------------------------
  setTenda() {
    if (this.built.tenda) return;
    const g = new THREE.Group();
    const x0 = 3.05, x1 = 6.0, z0 = 1.0, z1 = 3.35;
    // tiang bambu/besi
    [[x0, z0, 2.7], [x1, z0, 2.7], [x0, z1, 2.4], [x1, z1, 2.4]].forEach(([x, z, h]) => g.add(cyl(0.04, 0.05, h, 6, mat('#b0a080'), x, h / 2, z)));
    // terpal biru melengkung (verteks diturunkan di tengah)
    const geo = new THREE.PlaneGeometry(x1 - x0 + 0.5, z1 - z0 + 0.5, 8, 6);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i) / ((x1 - x0 + 0.5) / 2), v = pos.getY(i) / ((z1 - z0 + 0.5) / 2);
      pos.setZ(i, -(1 - u * u) * (1 - v * v) * 0.22);
    }
    geo.computeVertexNormals();
    const tarp = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: '#1e6fd9', side: THREE.DoubleSide, transparent: true, opacity: 0.82 }));
    tarp.rotation.x = -Math.PI / 2 - 0.12; // miring ke depan agar air hujan turun
    tarp.position.set((x0 + x1) / 2, 2.56, (z0 + z1) / 2);
    tarp.userData.dynamic = true;   // warnanya ikut tema
    g.add(tarp);
    this.tentTarp = tarp;
    if (this.tarpColor) tarp.material.color.set(this.tarpColor);
    // bohlam di bawah terpal
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff3c4' }));
    bulb.position.set(4.5, 2.2, 2.0); g.add(bulb);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    glow.scale.set(1.4, 1.4, 1); glow.position.copy(bulb.position); g.add(glow);
    const light = new THREE.PointLight('#ffc46b', 9, 8, 1.2); light.position.set(4.5, 2.1, 2.1); g.add(light);
    // meja tambahan
    if (propsReady()) {
      const t = propModel('meja_kecil'); t.position.set(4.5, 0, 1.55); g.add(t);
      ['#8e24aa', '#ff7043'].forEach((col, i) => {
        const s = LAYOUT.extraSeats[i];
        const k = propModel('kursi', { Stool: colorMat(col) }); k.position.set(s.x, 0, s.z - 0.28); g.add(k);
      });
    } else {
    const wood = mat('#ffffff', { map: woodTexture('#9a6a38') });
    g.add(box(2.6, 0.08, 0.72, wood, 4.5, 0.8, 1.55));
    [[3.3, 1.27], [5.7, 1.27], [3.3, 1.83], [5.7, 1.83]].forEach(([x, z]) => g.add(box(0.08, 0.8, 0.08, mat('#6b4423'), x, 0.4, z)));
    // kursi plastik tambahan
    ['#8e24aa', '#ff7043'].forEach((col, i) => {
      const s = LAYOUT.extraSeats[i];
      g.add(cyl(0.22, 0.26, 0.06, 10, mat(col), s.x, 0.45, s.z - 0.28));
      g.add(cyl(0.2, 0.25, 0.42, 10, mat(col), s.x, 0.21, s.z - 0.28));
    });
    }
    this.scene.add(g);
    mergeStatic(g);
    this.built.tenda = g;
  }

  // ---------------------------------------------------------------
  // Terpal samping: tergulung di atap gerobak, turun saat hujan
  // ---------------------------------------------------------------
  setTerpalSamping() {
    if (this.built.terpal) return;
    const g = new THREE.Group();
    const orange = mat('#e8772e');
    const roll = cyl(0.09, 0.09, 6.3, 8, orange, -0.05, 3.32, 0.86);
    roll.rotation.z = Math.PI / 2;
    g.add(roll);
    [-3.15, 3.05].forEach(x => g.add(cyl(0.035, 0.04, 2.35, 6, mat('#b0a080'), x, 1.17, 3.3)));
    // lembar terpal: dari atap gerobak miring ke tiang depan
    const len = Math.hypot(3.3 - 0.86, 3.32 - 2.35);
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(6.3, len, 1, 1),
      new THREE.MeshLambertMaterial({ color: '#e8772e', side: THREE.DoubleSide, transparent: true, opacity: 0.45, depthWrite: false }));
    sheet.position.set(-0.05, (3.32 + 2.35) / 2, (0.86 + 3.3) / 2);
    sheet.rotation.x = -Math.PI / 2 + Math.atan2(3.32 - 2.35, 3.3 - 0.86);
    sheet.visible = false;
    sheet.userData.dynamic = true; roll.userData.dynamic = true; // tampil/sembunyi saat hujan
    g.add(sheet);
    this.scene.add(g);
    mergeStatic(g);
    this.built.terpal = g;
    this.terpalSheet = sheet;
    this.terpalRoll = roll;
    if (this.sideTarpDown) this.setSideTarp(true);
  }

  /** Turunkan (down=true) / gulung terpal samping. */
  setSideTarp(down) {
    this.sideTarpDown = down;
    if (!this.terpalSheet) return;
    this.terpalSheet.visible = down;
    this.terpalRoll.visible = !down;
  }

  // ---------------------------------------------------------------
  // ---------------------------------------------------------------
  // TAHAP 8: tema (skins), dekorasi absen, plakat kritikus
  // ---------------------------------------------------------------
  setTarpColor(color) {
    this.tarpColor = color;
    if (this.tentTarp) this.tentTarp.material.color.set(color);
  }

  /** Lampu neon tema Cyberpunk: 4 tabung emisif (MeshBasic, tanpa PointLight → murah). */
  setNeon(on) {
    if (on && !this.built.neon) {
      const g = new THREE.Group();
      const mag = new THREE.MeshBasicMaterial({ color: '#ff2fd6' }), cyan = new THREE.MeshBasicMaterial({ color: '#00f0ff' });
      const tube = (len, m, x, y, z, rotZ = 0) => { const t = cyl(0.035, 0.035, len, 6, m, x, y, z); t.rotation.z = rotZ; g.add(t); };
      tube(4.2, mag, 0, 3.34, 0.88, Math.PI / 2);       // tepi atap depan
      tube(3.8, cyan, 0, 0.36, 0.58, Math.PI / 2);      // bawah gerobak
      tube(1.9, cyan, -1.92, 2.4, 0.52);                // tiang kiri
      tube(1.9, mag, 1.92, 2.4, 0.52);                  // tiang kanan
      g.position.z = -0.1;
      this.scene.add(g);
      mergeStatic(g);
      this.built.neon = g;
    }
    if (this.built.neon) this.built.neon.visible = on;
  }

  /** v0.19: tanda visual upgrade "Naik Kelas" gerobak (1 = belum, 2 = stainless, 3 = kaca+LED, 4 = kios). */
  setTier(n) {
    if (this.built.tier) { this.scene.remove(this.built.tier); this.built.tier = null; }
    if (n < 2) return;
    const g = new THREE.Group();
    const steel = new THREE.MeshLambertMaterial({ color: '#e3e9ee', emissive: '#30363a' });
    for (const y of [0.42, 1.22]) g.add(box(3.84, 0.07, 0.03, steel, 0, y, 0.575));
    for (const x of [-1.9, 1.9]) g.add(box(0.06, 0.86, 0.04, steel, x, 0.82, 0.575));
    if (n >= 3) {
      const led = new THREE.MeshBasicMaterial({ color: '#fff4c8' });
      g.add(box(3.86, 0.035, 0.035, led, 0, 1.33, 0.6));
      g.add(box(1.5, 0.03, 0.03, led, -1.05, 2.02, 0.48));
    }
    if (n >= 4) {
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
      const c = cv.getContext('2d');
      c.fillStyle = '#1d1a2b'; c.fillRect(0, 0, 512, 128);
      c.strokeStyle = '#ffd21f'; c.lineWidth = 8; c.strokeRect(6, 6, 500, 116);
      c.fillStyle = '#ffd21f'; c.font = 'bold 64px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('★ KIOS MODERN ★', 256, 68);
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshBasicMaterial({ map: tex }));
      sign.position.set(0, 4.45, 0.7); g.add(sign);
    }
    this.scene.add(g);
    this.built.tier = g;
  }

  /** Dekorasi hadiah absen (hari ke-7/14/21/28). */
  setDecor(owned) {
    for (const id of owned) {
      if (this.built['decor_' + id] || !DECOR[id]) continue;
      const g = new THREE.Group();
      if (id === 'lampuhias') {            // untaian lampu warna-warni di tepi atap
        const geo = new THREE.SphereGeometry(0.06, 6, 4);
        const cols = ['#ff4d4d', '#ffd21f', '#3ecf6e', '#4fc3f7'].map(c => new THREE.MeshBasicMaterial({ color: c }));
        for (let i = 0; i < 16; i++) {
          const b = new THREE.Mesh(geo, cols[i % 4]);
          b.position.set(-2.05 + i * 0.27, 3.22 - Math.sin(i / 15 * Math.PI) * 0.12, 0.82);
          g.add(b);
        }
      } else if (id === 'tanaman') {       // pot lidah mertua
        g.add(cyl(0.2, 0.15, 0.32, 8, mat('#a0522d'), 0, 0.16, 0));
        for (let i = 0; i < 5; i++) {
          const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.75 + (i % 2) * 0.2, 4), mat('#3f7d3a'));
          leaf.position.set(Math.cos(i * 1.3) * 0.07, 0.65, Math.sin(i * 1.3) * 0.07);
          leaf.rotation.z = Math.cos(i * 1.3) * 0.25; g.add(leaf);
        }
        g.position.set(2.65, 0, 0.95);
      } else if (id === 'radio') {         // radio jadul di meja gerobak
        g.add(box(0.42, 0.24, 0.16, mat('#6d4c41'), 0, 0.12, 0));
        g.add(cyl(0.07, 0.07, 0.02, 10, mat('#cfc6a8'), -0.1, 0.12, 0.085).rotateX(Math.PI / 2));
        g.add(box(0.14, 0.1, 0.02, mat('#ffe7a8'), 0.1, 0.13, 0.085));
        g.add(cyl(0.008, 0.008, 0.4, 4, mat('#bdbdbd'), 0.16, 0.42, -0.04).rotateZ(-0.4));
        g.position.set(1.75, 1.43, 0.3);
      } else if (id === 'umbul') {         // umbul-umbul merah putih
        g.add(cyl(0.035, 0.045, 3.4, 6, mat('#c9b27a'), 0, 1.7, 0));
        const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 1.6), new THREE.MeshBasicMaterial({ color: '#e53935', side: THREE.DoubleSide }));
        flag.position.set(0.24, 2.55, 0); g.add(flag);
        const flag2 = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.8), new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide }));
        flag2.position.set(0.24, 1.35, 0); g.add(flag2);
        g.position.set(-3.0, 0, 3.55);
      }
      this.scene.add(g);
      mergeStatic(g);
      this.built['decor_' + id] = g;
    }
  }

  /** Plakat emas kritikus di panel depan gerobak. */
  setPlaque(count) {
    if (!count) return;
    if (!this.plaque) {
      this.plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.39), new THREE.MeshBasicMaterial());
      this.plaque.position.set(-0.55, 0.86, 0.465);
      this.scene.add(this.plaque);
    }
    if (this.plaqueCount !== count) {
      const old = this.plaque.material.map;
      this.plaque.material.map = plaqueTexture(count);
      this.plaque.material.needsUpdate = true;
      if (old) old.dispose();
      this.plaqueCount = count;
    }
  }

  setBanner(name, custom, style = 'klasik') {
    const key = name + '|' + custom + '|' + style;
    if (this.bannerKey === key) return;      // tidak membuat texture baru jika sama
    this.bannerKey = key;
    const m = this.world.banner.material;
    const old = m.map;
    m.map = bannerTexture(name, custom, style);
    m.needsUpdate = true;
    if (old) old.dispose();
  }
}
