// =====================================================================
// explore.js — Mode jelajah siang (v0.12).
//
// 06.00–17.30: karakter utama (Mas Warmindo) bebas berjalan dengan
// joystick virtual. Lokasi & aktivitas:
//   🧺 Pasar      — belanja stok langsung ke 5 lapak (lebih murah, bisa tawar)
//   🛵 Ojek       — ambil orderan, bonceng penumpang ke tujuan sebelum waktu habis
//                   + ngobrol/gosip info malam ini (cuaca, kritikus, nobar)
//   🏠 Kos        — tidur siang / tidur sampai sore (memulihkan tenaga)
//   ⚽ Taman      — adu penalti & bagi brosur → pelanggan malam ini bertambah
//   🏪 Warung     — buka warung (mulai shift malam) kapan saja
// Jam 17.30: pilih buka warung malam ini atau libur.
//
// v0.14: tiap pagi bangun di 🛏️ kamar kos (interior), lalu keluar ke kota.
// Minigame per lokasi: 🤸 senam pagi (kamar) · 🐔 tangkap ayam (pasar) ·
// 🧽 cuci motor (ojek) · 👵 bantu nenek nyebrang (depan warung) ·
// 🪁 adu layangan (taman) · 🍜 bakso keliling (di jalan).
// =====================================================================
import * as THREE from 'three';
import { SIT_SPOTS, DAY, TOWN, ACTIVITY, STOCK, WEATHER, ROOM, ZONES } from './config.js';
const PARKIR = { x: 5.4, z: 4.3, yaw: 0.5 };   // v0.31: Bang Sueb, tukang parkir depan ruko
import { buildRoom } from './kamar.js';
import { senamPagi, rapikanKamar, tangkapTelur, cuciMotor, penalti as penaltiGame, aduLayangan } from './minigames.js';
import { buildTown, labelSprite } from './town.js';
import { CharacterSprite, lookFor, playerLook, townLook } from './characters.js';
import { propModel, colorMat, hasProp } from './props3d.js';
import { Joystick } from './joystick.js';
import { rp } from './economy.js';
import { track } from './analytics.js';
import { haptic } from './haptics.js';
import { applyBranchTheme } from './branches.js';
import * as TX from './textures.js';
import { ExploreActivities } from './explore-activities.js';

const CAM_DIR = new THREE.Vector3(0.62, 0.72, 1).normalize();
const FWD = new THREE.Vector3(-CAM_DIR.x, 0, -CAM_DIR.z).normalize();   // "atas layar" di lantai
const RIGHT = new THREE.Vector3(-FWD.z, 0, FWD.x);                        // "kanan layar" di lantai
const R_BODY = 0.32;

/** Jam siang (antarmuka sama dengan GameClock agar HUD bisa dipakai bersama). */
class DayClock {
  constructor() { this.hour = DAY.startHour; }
  get speed() { return (DAY.endHour - DAY.startHour) / DAY.realSeconds; }
  get progress() { return (this.hour - DAY.startHour) / (DAY.endHour - DAY.startHour); }
  get label() {
    const h = Math.floor(this.hour), m = Math.floor((this.hour % 1) * 60 / 5) * 5;
    return `${String(h).padStart(2, '0')}.${String(m).padStart(2, '0')}`;
  }
}

/** v0.20.2: opsi lari otomatis (menu Jeda), tersimpan di perangkat. */
export function autoRunOn() { try { return localStorage.getItem('warmindo-autorun') !== '0'; } catch { return true; } }
export function setAutoRun(on) { try { localStorage.setItem('warmindo-autorun', on ? '1' : '0'); } catch { /* abaikan */ } }

/** v0.21: posisi & ukuran ring tinju (ujung timur taman, area Taman Warga). */
const SASANA = { x: 44.2, z: 0.2, w: 2.5, d: 2.5 };
/** v0.22: empang (dekat pangkalan ojek) & pohon mangga (halaman kos). */
const EMPANG = { x: -21, z: -0.8, r: 1.9 };
const MANGGA = { x: 24.6, z: -1.0 };

export class ExploreMode {
  constructor(game) {
    this.g = game;
    this.clock = new DayClock();
    this.active = false;
    const town = buildTown(game.scene);
    this.obstacles = town.obstacles;
    this.labels = town.labels;
    // v0.19.3: papan petunjuk di batas tiap area ("⬅️ Pasar" / "Taman ➡️")
    ZONES.forEach((z, i) => {
      const L = ZONES[i - 1], R = ZONES[i + 1];
      if (L) { const s = labelSprite(`⬅️ ${L.icon} ${L.name}`, '#37474f'); s.position.set(z.x0 + 1.4, 1.35, 2.4); s.scale.set(1.35, 0.34, 1); /* v0.27: papan pindah area lebih kecil */ game.scene.add(s); this.labels.push(s); }
      if (R) { const s = labelSprite(`${R.icon} ${R.name} ➡️`, '#37474f'); s.position.set(z.x1 - 1.4, 1.35, 2.4); s.scale.set(1.35, 0.34, 1); game.scene.add(s); this.labels.push(s); }
    });
    this.zone = ZONES[2];
    // v0.21: sasana tinju kampung di ujung timur taman
    this.buildSasana(game.scene);
    this.buildEmpangMangga(game.scene);
    this.obstacles.push({ x0: EMPANG.x - EMPANG.r, x1: EMPANG.x + EMPANG.r, z0: EMPANG.z - EMPANG.r * 0.75, z1: EMPANG.z + EMPANG.r * 0.75 });
    this.obstacles.push({ x0: MANGGA.x - 0.3, x1: MANGGA.x + 0.3, z0: MANGGA.z - 0.3, z1: MANGGA.z + 0.3 });
    this.obstacles.push({ x0: SASANA.x - SASANA.w / 2, x1: SASANA.x + SASANA.w / 2, z0: SASANA.z - SASANA.d / 2, z1: SASANA.z + SASANA.d / 2 });
    this.setLabels(false);

    // ----- karakter utama -----
    this.hero = new CharacterSprite(playerLook(), game.shadowTex);
    this.hero.freeFacing = true;
    this.hero.group.visible = false;
    game.scene.add(this.hero.group);
    this.motor = propModel('motor', { Moto: colorMat('#7b3fb5') });
    this.motor.rotation.y = -Math.PI / 2; this.motor.position.y = -0.24; this.motor.visible = false;
    this.hero.model.add(this.motor);

    // ----- NPC -----
    this.npcs = [];
    const npc = (look, x, z, yaw, extra = {}) => {
      const c = new CharacterSprite(look, game.shadowTex);
      c.freeFacing = true; c.group.position.set(x, 0, z); c.face(yaw); c.yaw = yaw; c.targetYaw = yaw;
      c.group.visible = false; game.scene.add(c.group);
      const n = { c, home: { x, z }, ...extra }; this.npcs.push(n); return n;
    };
    // v0.21: Bang Kumis, pelatih di sasana
    this.kumis = npc({ skin: '#a86b3c', shirt: '#eceff1', pants: '#1565c0', hair: 'short', hairColor: '#111', mustache: true, bandana: true }, SASANA.x + 0.4, SASANA.z - 0.2, 0, { role: 'kumis' });
    this.kumis.c.group.position.y = 0.32; this.kumis.c.lift = 0.32;
    // pedagang pasar (berdiri di belakang lapak, menghadap pembeli)
    this.sellers = TOWN.lapak.map(L => {
      const bx = L.x - Math.sin(L.rot) * 0.95, bz = L.z - Math.cos(L.rot) * 0.95;
      return npc(lookFor(Math.random() < 0.5 ? 'reguler' : 'mahasiswa'), bx, bz, L.rot, { lapak: L });
    });
    this.sellers.forEach(s => { s.c.look.backpack = false; s.c.look.glasses = false; s.c.applyLook(); });
    // v0.31: Mbok Sarti (model HD) jaga lapak pertama; Bang Sueb tukang parkir di depan ruko warung
    if (this.sellers[0]) { this.sellers[0].c.look.hd = 'mbok_sarti'; this.sellers[0].c.rebuildModel && this.sellers[0].c.rebuildModel(); }
    this.parkir = npc({ ...townLook(), hd: 'bang_sueb_tukang_parkir' }, PARKIR.x, PARKIR.z, PARKIR.yaw, { role: 'parkir', wander: false });
    // tukang ojek
    const o = TOWN.ojek;
    this.jago = npc({ ...lookFor('ojol'), hd: 'ojol' }, o.x + 0.4, o.z + 0.9, 0.3, { role: 'jago' });
    this.gosip = npc(lookFor('ojol'), o.x - 1.1, o.z + 0.2, 0.6, { role: 'gosip' });
    npc(lookFor('ojol'), o.x + 1.6, o.z + 0.5, -0.4);
    // v0.27: bapak-bapak nongkrong di pos kamling (duduk di bale)
    const K = SIT_SPOTS.kamling;
    for (const [dx, look] of [[-0.75, { skin: '#c48a5c', shirt: '#8a5a2b', pants: '#3a3a3a', hair: 'short', hairColor: '#d9d4cc', mustache: true, hd: 'pak_bejo' }], [0.8, { ...lookFor('reguler'), hair: 'peci', hairColor: '#111' }]]) {
      const n = npc(look, K.x + dx, K.z - 0.1, 0, { busy: true, sitter: true });
      n.c.group.position.y = K.lift; n.c.lift = K.lift; n.c.setAnim('sit'); n.c.setEmote(dx < 0 ? 'sleep' : 'music');   // v0.28: ikon HD
    }
    // warga taman (berjalan santai; target bagi brosur)
    const t = TOWN.taman;
    this.warga = [];
    for (let i = 0; i < ACTIVITY.brosur.people; i++) {
      const w = npc(lookFor(['reguler', 'mahasiswa', 'skripsi', 'vlogger', 'reguler'][i]), t.x0 + 2 + i * 2.2, -0.5 + (i % 2) * 2, 0, { wander: true, t: Math.random() * 3 });
      this.warga.push(w);
    }

    // ----- v0.14: kamar kos, ayam pasar, nenek -----
    this.room = buildRoom(game.scene);
    this.inRoom = false;
    this.chicken = hasProp('ayam') ? propModel('ayam') : null;
    if (this.chicken) { this.chicken.visible = false; this.chicken.traverse(o => { if (o.isMesh) o.castShadow = true; }); game.scene.add(this.chicken); }
    const nl = townLook(); nl.hairColor = '#e0e0e0'; nl.hair = 'hijab'; nl.shirt = '#8e6c8a'; nl.backpack = false; nl.glasses = true; nl.hd = 'nenek_karsiyem';
    this.nenek = new CharacterSprite(nl, game.shadowTex);
    this.nenek.freeFacing = true; this.nenek.group.visible = false; this.nenek.setBuild && this.nenek.setBuild('kurus');
    game.scene.add(this.nenek.group);

    // ----- penanda tujuan ojek -----
    this.beacon = new THREE.Group();
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 7, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide }));
    col.position.y = 3.5; this.beacon.add(col);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.0, 24), new THREE.MeshBasicMaterial({ color: '#ffd23f', side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; this.beacon.add(ring);
    this.beaconLabel = labelSprite('📍 Turunkan di sini', '#ef6c00'); this.beaconLabel.position.y = 3.2; this.beaconLabel.scale.set(3.4, 0.85, 1);
    this.beacon.add(this.beaconLabel);
    this.beacon.visible = false; game.scene.add(this.beacon);

    // ----- UI -----
    this.el = {
      hud: document.getElementById('exploreHud'), energy: document.getElementById('xpEnergy'), energyTxt: document.getElementById('xpEnergyTxt'),
      place: document.getElementById('xpPlace'), task: document.getElementById('xpTask'), act: document.getElementById('actBtn'),
    };
    this.joy = new Joystick(document.getElementById('joyZone'), document.getElementById('joyBase'), document.getElementById('joyKnob'));
    this.joy.setEnabled(false);
    this.el.act.addEventListener('click', () => this.doAction());
    // v0.19.3: tombol 🗺️ Peta (pindah cepat antar-area) + layar pudar saat pindah area
    this.el.map = document.createElement('button'); this.el.map.type = 'button'; this.el.map.id = 'mapBtn'; this.el.map.className = 'tapBounce';
    this.el.map.innerHTML = '🗺️<small>Peta</small>';
    this.el.map.addEventListener('click', () => this.openMap());
    this.el.fade = document.createElement('div'); this.el.fade.id = 'zoneFade';
    (document.getElementById('app') || document.body).append(this.el.map, this.el.fade);
    // PC: Spasi / E / Enter = tombol aksi
    window.addEventListener('keydown', (e) => {
      if (!this.active || this.down || this.g.state !== 'explore' || e.repeat) return;
      if (document.querySelector('#modal.show')) return;
      if ((e.key === ' ' || e.key === 'e' || e.key === 'E' || e.key === 'Enter') && !this.el.act.hidden) { e.preventDefault(); this.doAction(); }
      if (e.key === 'm' || e.key === 'M') { e.preventDefault(); this.openMap(); }
      if (e.key === 'Shift') this.shift = true;
    });
    window.addEventListener('keyup', (e) => { if (e.key === 'Shift') this.shift = false; });
    this.camT = new THREE.Vector3();
    // ----- v0.13: langit gradasi & bayangan matahari -----
    game._nightBg = game.scene.background;
    this.skyTex = TX.skyTexture();
    const sun = game.world.moon;
    sun.shadow.mapSize.set(1024, 1024);
    const sc = sun.shadow.camera; sc.left = -14; sc.right = 14; sc.top = 13; sc.bottom = -13; sc.near = 1; sc.far = 60;
    sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03;
    if (!sun.target.parent) game.scene.add(sun.target);
    this.sunHome = sun.position.clone();
    this.flags = {};
    this.ride = null; this.brosur = null;
  }

  get econ() { return this.g.econ; }
  setLabels(on) { this.labels.forEach(l => { l.visible = on; }); }

  // =================================================================
  // Mulai & akhiri siang
  // =================================================================
  start() {
    const g = this.g;
    this.active = true;
    g.state = 'explore';
    document.body.classList.add('explore');
    this.clock.hour = DAY.startHour;
    this.econ.energy = DAY.energyMax;
    this.flags = { penalti: false, brosur: false, haggled: new Set(), warned: false, gosip: 0, senam: false, rapikan: false, telur: false, ayam: false, cuci: false, nenek: false, layangan: false, minum: false };
    this.ayam = null; this.escort = null; this.plays = {};   // v0.19.5: hitungan main ulang per hari
    this.nenekAt = { x: -4.6, z: 3.85, hour: ACTIVITY.nenek.from + Math.random() * 3 };
    this.g.townBuff = 0;
    // cuaca malam nanti sudah "ditentukan" pagi ini (bisa ditanya di pangkalan ojek)
    const r = Math.random();
    g.forcedWeather = r < 0.55 ? 'cerah' : r < 0.85 ? 'gerimis' : 'deras';
    g.customers.clearAll(); g.kitchen.reset();
    g.selected = null; g.ui.showOrder(null);
    g.player.group.visible = false;               // penjual di balik gerobak (shift malam)
    this.hero.group.visible = true;
    this.hero.setAnim('idle'); this.hero.setEmote(null);
    this.npcs.forEach(n => { n.c.group.visible = true; n.c.setEmote(null); n.c.setMood('happy'); });
    this.setLabels(true);
    this.setDaylight(true);
    if (g.traffic) {
      g.traffic.hero = this.hero.group.position;
      g.traffic.heroDown = false;
      g.traffic.canHit = () => this.active && !this.down && !this.zoning;   // v0.19.5: saat narik ojek pun bisa ditabrak
      g.traffic.onHit = (v) => this.knock(v);
    }
    this.joy.setEnabled(true);
    this.endRide(false, true);
    this.firstDay = !this.econ.exploreTipSeen && this.econ.day <= 3;   // v0.38: siang pertama = hari ke-2 (malam pertama langsung masak)
    this.guide = this.firstDay ? 'keluar' : null;
    this.enterRoom(true);                         // v0.14: pagi selalu bangun di kamar kos
    g.camera.zoom = 1.05; g.camera.updateProjectionMatrix();   // v0.27: sedikit zoom out (sebelumnya 1.25)
    g.last = performance.now();
  }

  // =================================================================
  // v0.14: Kamar kos
  // =================================================================
  enterRoom(wake = false) {
    const g = this.g, R = this.room, h = this.hero, p = h.group.position;
    this.inRoom = true;
    R.group.visible = true;
    this.setLabels(false);
    g.scene.background = this.roomBg || (this.roomBg = new THREE.Color('#1d1826'));
    if (wake) {
      p.set(R.bedCenter.x, 0, R.bedCenter.z);
      h.model.rotation.order = 'YXZ'; h.model.rotation.x = -1.5; h.lift = 0.52;
      h.yaw = h.targetYaw = 0; h.face(0);
      h.setEmote('wait');
      this.wake = { t: 0 };
    } else {
      p.set(R.door.x + 0.5, 0, R.door.z); h.yaw = h.targetYaw = Math.PI / 2;
      g.ui.toast('🏠 Masuk kamar kos', 'good');
    }
    h.lastX = p.x; h.lastZ = p.z;
    this.snapCamera();
  }

  exitRoom() {
    const g = this.g, h = this.hero, p = h.group.position;
    this.inRoom = false;
    if (this.wake) { this.wake = null; h.model.rotation.x = 0; h.lift = 0; h.face(undefined); h.setEmote(null); }
    this.room.group.visible = false;
    this.setLabels(true);
    g.scene.background = this.skyTex;
    p.set(TOWN.kos.door.x, 0, TOWN.kos.door.z + 0.7); h.yaw = h.targetYaw = 0;
    h.lastX = p.x; h.lastZ = p.z;
    this.snapCamera();
    g.sfx.tap();
    if (!this.firstDay) setTimeout(() => this.active && !this.inRoom && this.tipOnce('peta', '🗺️ <b>Baru!</b> Kota sekarang terbagi per area. Tap <b>Peta</b> untuk pindah cepat, atau jalan ke ujung area.', this.el.map), 600);
    if (this.guide === 'keluar') {
      this.guide = 'warung';
      g.ui.toast('🎯 Jalan ke kiri ikuti tanda kuning, atau buka 🗺️ Peta → Area Warung', 'good');
    }
  }

  snapCamera() {
    this.vel = { x: 0, z: 0 };                     // v0.19.2: teleport → kecepatan nol
    const p = this.hero.group.position, cam = this.g.camera;
    if (!this.inRoom) this.zone = this.zoneAt(p.x);
    let cx = p.x;
    if (this.zone && !this.inRoom && !this.ride) { const Z = this.zone, m = Math.min(6, (Z.x1 - Z.x0) / 2); cx = Math.max(Z.x0 + m, Math.min(Z.x1 - m, cx)); }
    cam.position.set(cx, 1, p.z).addScaledVector(CAM_DIR, 30);
    cam.lookAt(cam.position.x - CAM_DIR.x * 30, cam.position.y - CAM_DIR.y * 30, cam.position.z - CAM_DIR.z * 30);
  }

  updateWake(dt) {
    const w = this.wake, h = this.hero, p = h.group.position, R = this.room;
    w.t += dt;
    if (w.t < 1.1) return;                                         // masih merem sebentar
    const k = Math.min(1, (w.t - 1.1) / 0.7), e = k * k * (3 - 2 * k);
    h.model.rotation.x = -1.5 * (1 - e);
    h.lift = 0.52 * (1 - e);
    p.x = R.bedCenter.x + (R.wakeStand.x - R.bedCenter.x) * e; p.z = R.bedCenter.z + (R.wakeStand.z - R.bedCenter.z) * e;
    h.lastX = p.x; h.lastZ = p.z;
    if (k >= 1) {
      this.wake = null; h.model.rotation.x = 0; h.lift = 0; h.face(undefined);
      h.setEmote(null); h.setAnim('wave'); setTimeout(() => this.active && h.setAnim('idle'), 1200);
      this.g.sfx.good();
      if (this.firstDay) this.showFirstDay();
      else {
        this.g.ui.toast(`🌅 Pagi Hari ke-${this.econ.day}! Keluar kamar & jalan-jalan sebelum buka warung`, 'good');
        if (!this.econ.exploreTipSeen) this.showTip();
      }
    }
  }

  showFirstDay() {
    const g = this.g;
    g.state = 'exploreModal';
    g.ui.modal(`<h2>🌅 Selamat pagi, Juragan!</h2>
      <p class="lead">Malam pertamamu sukses! Siang hari kamu bebas <b>jalan-jalan keliling kampung</b> sebelum buka warung lagi.</p>
      <ul class="how">
        <li>🚶 <b>Jalan</b>: geser layar ke arah mana saja (PC: WASD/panah).</li>
        <li>👆 <b>Aksi</b>: dekati benda/orang lalu tap tombol kuning (PC: Spasi/E).</li>
        <li>🎯 Keluar lewat <b>pintu kamar</b>, lalu ikuti tanda kuning ke <b>warung</b>.</li>
        <li>🗺️ Kota terbagi beberapa <b>area</b>. Jalan ke ujung area untuk pindah, atau tap <b>Peta</b> di kanan atas (PC: M).</li>
        <li>🎮 Tiap tempat punya <b>minigame</b> yang bisa dimainkan berulang: senam pagi, cuci motor, adu layangan, adu penalti…</li>
        <li>🚗 Hati-hati nyeberang (juga saat ngojek), nanti <b>ketabrak</b>!</li>
      </ul>`, [{ label: 'Ayo mulai! 💪', cls: 'primary', onClick: () => { g.ui.closeModal(); this.econ.exploreTipSeen = true; this.econ.save(); this.resume(); } }]);
  }

  showTip() {
    const g = this.g;
    g.state = 'exploreModal';
    g.ui.modal(`<h2>🌅 Siang hari bebas jalan-jalan</h2>
      <p class="lead">Geser <b>joystick</b> di kiri bawah untuk berjalan. Dekati tempat & tekan tombol <b>aksi</b> di kanan bawah.</p>
      <ul class="how">
        <li>🗺️ Tap <b>Peta</b> di kanan atas (PC: M) untuk pindah cepat antar area.</li>
        <li>🧺 <b>Pasar</b> (kiri jauh): belanja stok lebih murah & bisa ditawar.</li>
        <li>🛵 <b>Pangkalan Ojek</b>: narik ojek cari tambahan & dengar gosip malam ini.</li>
        <li>🏠 <b>Kos</b> (kanan): tidur memulihkan ⚡ tenaga.</li>
        <li>⚽ <b>Taman</b> (kanan jauh): adu penalti & bagi brosur → pelanggan malam lebih ramai.</li>
        <li>🏪 <b>Warung</b>: buka jam 18.00, atau langsung buka kapan saja.</li>
      </ul>`, [{ label: 'Siap, jalan!', cls: 'primary', onClick: () => { g.ui.closeModal(); this.econ.exploreTipSeen = true; this.econ.save(); this.resume(); } }]);
  }

  resume() { this.g.state = 'explore'; this.g.last = performance.now(); }

  /**
   * v0.19.6: tips singkat sekali tampil (juga untuk pemain lama yang baru update).
   * anchor: elemen yang ditunjuk & diberi denyut (opsional). Disimpan di econ.tipsSeen.
   */
  tipOnce(key, html, anchor) {
    const e = this.econ;
    e.tipsSeen = e.tipsSeen || [];
    if (e.tipsSeen.includes(key) || window.__noTips) return false;
    e.tipsSeen.push(key); e.save();
    let c = document.getElementById('coach');
    if (!c) { c = document.createElement('div'); c.id = 'coach'; c.setAttribute('role', 'status'); (document.getElementById('app') || document.body).append(c); c.addEventListener('click', () => this.hideTip()); }
    c.innerHTML = `${html}<small>tap untuk tutup</small>`;
    c.classList.toggle('right', !!anchor);
    c.classList.add('on');
    if (this.tipAnchor) this.tipAnchor.classList.remove('pulse');
    this.tipAnchor = anchor || null;
    if (anchor) anchor.classList.add('pulse');
    clearTimeout(this.tipT); this.tipT = setTimeout(() => this.hideTip(), 7000);
    return true;
  }
  hideTip() {
    const c = document.getElementById('coach'); if (c) c.classList.remove('on');
    if (this.tipAnchor) { this.tipAnchor.classList.remove('pulse'); this.tipAnchor = null; }
  }

  /** Selesai siang: ke shift malam (toWarung) atau dipanggil sebelum libur. */
  end() {
    const g = this.g;
    this.active = false;
    this.endRide(false, true);
    this.stopBrosur(true);
    document.body.classList.remove('explore');
    this.joy.setEnabled(false);
    this.el.act.hidden = true;
    this.hero.group.visible = false;
    this.npcs.forEach(n => { n.c.group.visible = false; });
    this.beacon.visible = false;
    this.setLabels(false);
    this.setDaylight(false);
    if (g.traffic) { g.traffic.hero = null; g.traffic.heroDown = false; }
    this.down = null;
    this.hero.model.rotation.x = 0; this.hero.lift = 0; this.hero.setEmote(null);
    this.hero.emoteAt = null;
    this.inRoom = false; this.room.group.visible = false; this.wake = null; this.guide = null;
    g.camera.zoom = 1; g.resize();                // kamera kembali ke warung (malam)
    if (this.chicken) this.chicken.visible = false; this.ayam = null;
    this.nenek.group.visible = false; this.escort = null;
    if (g.traffic) g.traffic.peds = [];
    g.player.group.visible = true;
    g.resize();                                   // kamera kembali ke warung
  }

  /** Siang terang ↔ malam (warna langit, kabut, cahaya, lampu). */
  setDaylight(on) {
    const g = this.g, w = g.world;
    if (on) {
      g.weather.set('cerah', true);
      g.scene.background = this.skyTex;
      g.scene.fog.color.set('#cfe6f0'); g.scene.fog.near = 26; g.scene.fog.far = 62;
      w.hemi.color.set('#f4f8ff'); w.hemi.groundColor.set('#8a7a5c'); w.hemi.intensity = 2.0;
      w.moon.color.set('#fff0d2'); w.moon.intensity = 3.0;
      w.lampLight.intensity = 0; w.lampGlow.visible = false;
      w.bulbs.forEach(b => { b.light.intensity = 0; b.glow.visible = false; });
      g.renderer.toneMappingExposure = 1.05;
      this.setShadows(true);
    } else {
      this.setShadows(false);
      g.scene.background = g._nightBg;
      w.lampLight.intensity = 14; w.lampGlow.visible = true;
      w.bulbs.forEach(b => { b.glow.visible = true; });
      g.renderer.toneMappingExposure = 1.35;
      applyBranchTheme(g);
    }
  }

  // =================================================================
  // v0.13: KETABRAK — terpental, jatuh, pusing sebentar, lalu bangun
  // =================================================================
  knock(v, rammed = false) {
    const g = this.g, h = this.hero, p = h.group.position;
    if (this.escort) this.finishEscort(false);              // v0.14: misi antar nenek gagal
    const wasRide = !!this.ride;
    track('hit', { by: v.type, ride: wasRide ? 1 : 0, rammed: rammed ? 1 : 0 });
    if (wasRide) { this.endRide(false, true); if (g.traffic) g.traffic.heroDown = true; v.stopT = Math.max(v.stopT || 0, 1.6); }   // v0.19.5: jatuh dari motor, order batal
    const side = Math.sign(p.z - v.z) || (v.dir > 0 ? -1 : 1);
    this.down = { t: 0, vx: v.dir * 4.2, vz: side * 1.6 };
    h.model.rotation.order = 'YXZ';
    const yaw = Math.atan2(-v.dir, 0);                        // menghadap kendaraan → jatuh terlentang ke belakang
    h.yaw = h.targetYaw = yaw; h.face(yaw);
    h.setAnim('idle'); h.setMood('annoyed'); h.setEmote('dizzy');
    h.emoteAt = { x: -Math.sin(yaw) * 1.15, y: 0.75, z: -Math.cos(yaw) * 1.15 };   // dekat kepala yang terbaring
    g.sfx.crash && g.sfx.crash(); haptic('bad');
    if (this.vel) { this.vel.x = 0; this.vel.z = 0; }
    this.useEnergy(wasRide ? 10 : 5); this.updateHud && this.updateHud();
    const who = { motor: 'motor', mobil: 'mobil', angkot: 'angkot', pickup: 'pickup sayur', bajaj: 'bajaj', sepeda: 'sepeda', becak: 'becak', bakso: 'gerobak bakso' }[v.type] || 'kendaraan';
    const lines = [`🤕 Aduh! Keserempet ${who}… (−5 ⚡)`, `🤕 Waduh, ditabrak ${who}! Lihat kiri-kanan dulu (−5 ⚡)`, `🤕 Gedebuk! ${who[0].toUpperCase() + who.slice(1)} nyelonong (−5 ⚡)`];
    if (wasRide) {
      const fee = Math.min(this.econ.money, 5000);
      this.econ.spendOther('denda', fee);
      g.ui.toast(`💥 ${rammed ? 'Nabrak' : 'Ditabrak'} ${who}! Jatuh dari motor, penumpang turun & batal bayar. Ganti spion ${rp(fee)} (−10 ⚡)`, 'warn');
      g.ui.shout && g.ui.shout('💥 BRAKK!');
    } else g.ui.toast(lines[Math.floor(Math.random() * lines.length)], 'warn');
    if (g.econ.life) g.econ.life.ketabrak = (g.econ.life.ketabrak || 0) + 1;
  }

  updateDown(dt) {
    const d = this.down, h = this.hero, p = h.group.position, m = h.model;
    d.t += dt;
    const FLY = 0.38, LIE = 1.9, UP = 2.45;
    if (d.t < FLY) {                                          // terpental
      const k = 1 - d.t / FLY;
      this.tryMove(p, d.vx * k * dt * 1.6, 0); this.tryMove(p, 0, d.vz * k * dt * 1.6);
      p.z = Math.min(p.z, DAY.bounds.z1);
      h.lift = Math.sin(d.t / FLY * Math.PI) * 0.45;
      m.rotation.x = -1.5 * Math.min(1, d.t / FLY);
    } else if (d.t < LIE) {                                   // terkapar, sedikit memantul
      const b = d.t - FLY;
      h.lift = 0.08 + Math.max(0, Math.sin(b * 9) * 0.12 * Math.exp(-b * 5));
      m.rotation.x = -1.5;
    } else if (d.t < UP) {                                    // bangun
      const k = (d.t - LIE) / (UP - LIE);
      m.rotation.x = -1.5 * (1 - k * k * (3 - 2 * k));
      h.lift = 0.08 * (1 - k);
    } else {
      m.rotation.x = 0; h.lift = 0;
      h.setEmote(null); h.setMood('neutral'); h.face(undefined);
      h.emoteAt = null;
      this.down = null;
      if (this.g.traffic) this.g.traffic.heroDown = false;
    }
    h.lastX = p.x; h.lastZ = p.z;                              // jangan memutar badan mengikuti pentalan
  }

  /** v0.13: bayangan asli dari matahari (siang) ↔ bayangan blob (malam). */
  setShadows(on) {
    const g = this.g, sun = g.world.moon;
    this.dayLit = on;
    sun.castShadow = on && g.gfx !== 'rendah';            // v0.17.1: mode Rendah tanpa peta bayangan
    if (!on) { sun.position.copy(this.sunHome); sun.target.position.set(0, 0, 0); }
    const blob = g.shadowTex;
    g.scene.traverse(o => {
      if (o.isMesh && o.material && o.material.map === blob) { o.visible = !sun.castShadow; return; }
      if (!on || !o.isMesh || o.isInstancedMesh) return;
      const m = o.material;
      if (!m || Array.isArray(m) || m.transparent || m.isMeshBasicMaterial || m.isSpriteMaterial || !m.visible) return;
      if (o.geometry && o.geometry.type === 'PlaneGeometry') { o.receiveShadow = true; return; }   // lantai, jalan, rumput
      o.castShadow = !o.userData.noCast;
      o.receiveShadow = !o.isSkinnedMesh;
    });
    if (g.traffic) g.traffic.setNight(!on);
    // v0.16: kompilasi shader di latar belakang (hindari layar kosong/patah-patah saat siang↔malam)
    try { g.renderer.compileAsync ? g.renderer.compileAsync(g.scene, g.camera).catch(() => {}) : g.renderer.compile(g.scene, g.camera); } catch (e) { /* abaikan */ }
  }

  // =================================================================
  // Update per frame
  // =================================================================
  update(dt) {
    const g = this.g, h = this.hero;
    // ----- jam siang -----
    this.clock.hour += dt * this.clock.speed;
    if (this.clock.hour >= 17 && !this.flags.warned) { this.flags.warned = true; g.ui.toast('🌇 Jam 17.00 — sebentar lagi waktunya buka warung!', 'warn'); }
    if (this.clock.hour >= DAY.endHour) { this.clock.hour = DAY.endHour; this.eveningPrompt(); return; }

    // ----- gerak karakter (v0.19.2: percepatan/perlambatan halus, arah hadap dari input, langkah sesuai kecepatan) -----
    const j = this.joy.read();
    const mag = this.down || this.wake ? 0 : Math.min(1, Math.hypot(j.x, j.y));
    const p = h.group.position;
    const v = this.vel || (this.vel = { x: 0, z: 0 });
    if (!this.ride && !this.inRoom && this.zone && (p.x < this.zone.x0 || p.x >= this.zone.x1)) this.zone = this.zoneAt(p.x);   // selesai narik ojek di area lain
    if (this.sit && mag > 0.55) this.standUp();   // v0.27: geser joystick = berdiri
    if (this.wake) { this.updateWake(dt); v.x = v.z = 0; }
    else if (this.sit) { this.updateSit(dt); v.x = v.z = 0; }
    else if (this.down) { this.updateDown(dt); v.x = v.z = 0; }
    else {
      // v0.20.2: jalan terus beberapa saat → otomatis lari (atau tahan Shift di PC)
      const canRun = !this.ride && !this.escort && !this.inRoom;
      if (canRun && mag > 0.75) { this.runT = (this.runT || 0) + dt; if (this.shift || (autoRunOn() && this.runT > DAY.runAfter)) this.running = true; }
      if (mag < 0.35 || !canRun || (!this.shift && !autoRunOn())) { this.runT = mag < 0.35 || !canRun ? 0 : this.runT; this.running = false; }
      const top = this.ride ? DAY.rideSpeed : this.running ? DAY.runSpeed : DAY.walkSpeed;
      let wx = 0, wz = 0;
      if (mag > 0.05) {
        const s = top / Math.max(1, Math.hypot(j.x, j.y));     // |RIGHT·x + FWD·y| = |j| (≤ 1)
        wx = (RIGHT.x * j.x + FWD.x * j.y) * s;
        wz = (RIGHT.z * j.x + FWD.z * j.y) * s;
        h.setMoveYaw(Math.atan2(wx, wz));
      }
      const a = 1 - Math.exp(-dt * (mag > 0.05 ? (this.ride ? 4 : this.running ? 6 : 10) : (this.ride ? 3 : 14)));   // motor lebih "berat"
      v.x += (wx - v.x) * a; v.z += (wz - v.z) * a;
      const sp = Math.hypot(v.x, v.z);
      if (sp < 0.02) { v.x = v.z = 0; }
      else {
        const ox = p.x, oz = p.z;
        this.tryMove(p, v.x * dt, 0); this.tryMove(p, 0, v.z * dt);
        if (p.x === ox) v.x *= 0.5; if (p.z === oz) v.z *= 0.5;   // menabrak: jangan menumpuk kecepatan
      }
      if (!this.ride) {
        // histeresis: tidak berkedip jalan↔diam di kecepatan rendah
        if (this.running && sp > DAY.walkSpeed * 1.1) { h.setAnim('run'); h.setAnimSpeed(Math.max(0.8, Math.min(1.4, sp / (DAY.runSpeed * 0.9)))); }
        else if (sp > 0.45 || ((h.anim === 'walk' || h.anim === 'run') && sp > 0.2)) { h.setAnim('walk'); h.setAnimSpeed(Math.max(0.55, Math.min(1.5, sp / (DAY.walkSpeed * 0.85)))); }
        else { h.setAnim('idle'); h.setAnimSpeed(1); h.setMoveYaw(null); }
      }
    }
    h.update(dt);

    // ----- kamera mengikuti (halus, sedikit melihat ke arah gerak) -----
    this.camT.set(p.x + v.x * 0.22, 1.0, p.z + v.z * 0.22);
    if (this.zone && !this.ride && !this.inRoom) {   // v0.19.3: kamera tetap di dalam area
      const Z = this.zone, m = Math.min(6, (Z.x1 - Z.x0) / 2);
      this.camT.x = Math.max(Z.x0 + m, Math.min(Z.x1 - m, this.camT.x));
    }
    const cam = g.camera;
    const want = this._cw || (this._cw = new THREE.Vector3());
    want.copy(this.camT).addScaledVector(CAM_DIR, 30);
    cam.position.lerp(want, 1 - Math.exp(-dt * 7));
    cam.lookAt(cam.position.x - CAM_DIR.x * 30, cam.position.y - CAM_DIR.y * 30, cam.position.z - CAM_DIR.z * 30);
    // matahari mengikuti pemain supaya peta bayangan tetap tajam di sekitar layar
    const sun = g.world.moon;
    const sx = Math.round(p.x), sz = Math.round(p.z);
    sun.target.position.set(sx, 0, sz + 2); sun.position.set(sx - 9, 20, sz + 8);

    // ----- NPC -----
    for (const n of this.npcs) {
      const c = n.c, d2 = (c.group.position.x - p.x) ** 2 + (c.group.position.z - p.z) ** 2;
      if (d2 > 900) continue;                                   // jauh dari kamera: tidak dianimasikan
      if (n.wander) this.wander(n, dt);
      else if (!n.busy) {                                        // v0.17.1: NPC diam bergantian ngobrol/menoleh
        n.idleT = (n.idleT ?? Math.random() * 4) - dt;
        if (n.idleT <= 0) { n.idleT = 3 + Math.random() * 5; const r = Math.random(); c.setAnim(r < 0.4 ? 'talk' : r < 0.7 ? 'look' : 'idle'); }
      }
      c.update(dt);
    }
    if (this.ride) this.updateRide(dt);
    if (this.brosur) this.updateBrosur(dt);
    if (this.ayam) this.updateAyam(dt);
    this.updateNenek(dt);
    this.updateGuide();

    // ----- tombol aksi & nama tempat -----
    const it = this.nearest();
    this.current = it;
    const act = this.el.act;
    if (it) { const lbl = it.label; if (act._l !== lbl) { act._l = lbl; act.innerHTML = lbl; } act.hidden = false; }
    else act.hidden = true;
    this.updateHud();
  }

  tryMove(p, dx, dz) {
    const nx = p.x + dx, nz = p.z + dz;
    if (this.inRoom) {
      const B = this.room.bounds;
      if (nx < B.x0 || nx > B.x1 || nz < B.z0 || nz > B.z1) return;
      for (const o of this.room.obstacles) if (nx > o.x0 - R_BODY && nx < o.x1 + R_BODY && nz > o.z0 - R_BODY && nz < o.z1 + R_BODY) return;
      p.x = nx; p.z = nz; return;
    }
    const B = DAY.bounds;
    if (nx < B.x0 || nx > B.x1 || nz < B.z0 || nz > B.z1) return;
    // v0.19.3: batas area → pindah ke area sebelah (narik ojek bebas lewat seluruh jalan)
    if (!this.ride && this.zone) {
      const Z = this.zone, i = ZONES.indexOf(Z);
      // hanya saat bergerak KELUAR (kalau terlanjur di luar batas, tetap bisa jalan masuk)
      if (nx < Z.x0 + 0.4 && nx < p.x) { if (ZONES[i - 1] && !this.escort && !this.ayam) this.goZone(ZONES[i - 1], 'right'); return; }
      if (nx > Z.x1 - 0.4 && nx > p.x) { if (ZONES[i + 1] && !this.escort && !this.ayam) this.goZone(ZONES[i + 1], 'left'); return; }
    }
    for (const o of this.obstacles) {
      if (nx > o.x0 - R_BODY && nx < o.x1 + R_BODY && nz > o.z0 - R_BODY && nz < o.z1 + R_BODY) return;
    }
    if (this.g.econ.owns('tenda') && nx > 3.0 && nx < 6.0 && nz > 1.0 && nz < 2.1) return;   // meja tenda
    if (this.g.traffic && this.g.traffic.blocks(nx, nz, R_BODY * 0.8) && !this.g.traffic.blocks(p.x, p.z, R_BODY * 0.8)) {   // kendaraan
      // v0.19.5: naik motor ngebut lalu menabrak kendaraan → jatuh beneran
      const sp = this.vel ? Math.hypot(this.vel.x, this.vel.z) : 0;
      if (this.ride && sp > 2.5 && !this.down) { const v = this.g.traffic.vehicleAt(nx, nz, R_BODY * 0.8); if (v) this.knock(v, true); }
      return;
    }
    p.x = nx; p.z = nz;
  }

  wander(n, dt) {
    const c = n.c, t = TOWN.taman, p = c.group.position;
    n.t -= dt;
    if (!n.target || n.t <= 0) {
      n.target = { x: t.x0 + 1 + Math.random() * (t.x1 - t.x0 - 2), z: -1.2 + Math.random() * 5.5 };
      n.t = 3 + Math.random() * 5;
    }
    const dx = n.target.x - p.x, dz = n.target.z - p.z, d = Math.hypot(dx, dz);
    if (d > 0.1) { const s = Math.min(d, 1.3 * dt); p.x += dx / d * s; p.z += dz / d * s; c.setAnim('walk'); }
    else c.setAnim('idle');
  }

  // =================================================================
  // Interaksi
  // =================================================================
  interactables() {
    const f = this.flags, h = this.clock.hour, list = [];
    if (this.sit) { const p = this.hero.group.position; return [{ x: p.x, z: p.z, r: 9, label: '🚶 Berdiri', act: () => this.standUp() }]; }   // v0.27
    if (this.ride && this.ride.free && !this.down) {   // v0.21: turun dari motor sewaan kapan saja
      const p = this.hero.group.position;
      return [{ x: p.x, z: p.z, r: 9, label: '🛵 Turun & Kembalikan', act: () => this.endRide(true) }];
    }
    if (this.ride || this.wake || this.down) return list;
    if (this.inRoom) {
      const R = this.room;
      list.push({ x: R.door.x, z: R.door.z, r: 1.2, label: '🚪 Keluar Kamar', act: () => this.exitRoom() });
      list.push({ x: R.bed.x, z: R.bed.z, r: 1.2, label: '🛏️ Tidur', act: () => this.enterKos() });
      list.push({ x: R.karpet.x, z: R.karpet.z, r: 1.3, label: `🤸 Senam Pagi${this.plays && this.plays.senam ? ' 🔁' : ''}`, act: () => this.playSenam() });   // v0.19.5: bisa diulang
      list.push({ x: R.lemariFront.x, z: R.lemariFront.z, r: 1.1, label: `🧹 Rapikan Kamar${this.plays && this.plays.rapikan ? ' 🔁' : ''}`, act: () => this.playRapikan() });
      if (!f.minum) list.push({ x: R.dispenser.x, z: R.dispenser.z, r: 1.1, label: '💧 Minum Air', act: () => this.drinkWater() });
      list.push({ x: R.meja.x, z: R.meja.z, r: 1.1, label: '📱 Cek HP', act: () => this.checkPhone() });
      return list;
    }
    if (this.escort) return list;
    list.push({ x: TOWN.warung.x, z: TOWN.warung.z, r: 1.7, label: '🏪 Buka / Tutup Warung', act: () => this.askOpen() });
    // v0.14: minigame kota
    if (!this.ayam && this.chicken) list.push({ x: TOWN.pasar.x + 3, z: 1.6, r: 1.4, label: `🐔 Tangkap Ayam Lepas!${this.plays && this.plays.ayam ? ' 🔁' : ''}`, act: () => this.startAyam() });   // v0.22: bisa diulang
    list.push({ x: EMPANG.x, z: EMPANG.z + EMPANG.r + 0.6, r: 1.4, label: `🎣 Mancing${this.plays && this.plays.mancing ? ' 🔁' : ''}`, act: () => this.playMancing() });
    list.push({ x: MANGGA.x, z: MANGGA.z + 1.3, r: 1.3, label: `🥭 Petik Mangga${this.plays && this.plays.mangga ? ' 🔁' : ''}`, act: () => this.playMangga() });
    list.push({ x: TOWN.pasar.x - 1.6, z: 1.6, r: 1.2, label: `🥚 Bantu Pak Darto${this.plays && this.plays.telur ? ' 🔁' : ''}`, act: () => this.playTelur() });
    list.push({ x: TOWN.ojek.x + 2.2, z: TOWN.ojek.z + 1.4, r: 1.3, label: `🧽 Cuci Motor Ojek${this.plays && this.plays.cuci ? ' 🔁' : ''}`, act: () => this.playCuci() });
    list.push({ x: TOWN.taman.x + 4.5, z: -2.2, r: 1.4, label: `🪁 Adu Layangan${this.plays && this.plays.layangan ? ' 🔁' : ''}`, act: () => this.playLayangan() });
    if (this.nenekWaiting) list.push({ x: this.nenekAt.x, z: this.nenekAt.z, r: 1.4, label: '👵 Bantu Nenek Nyebrang', act: () => this.startEscort() });
    const bakso = this.g.traffic && this.g.traffic.vehicles.find(v => v.type === 'bakso');
    if (bakso) list.push({ x: bakso.x, z: bakso.z - 0.9, r: 1.9, label: `🍜 Beli Bakso (${rp(ACTIVITY.bakso.price)})`, act: () => this.buyBakso(bakso) });
    for (const s of this.sellers) {
      const L = s.lapak;
      list.push({ x: L.x + Math.sin(L.rot) * 1.0, z: L.z + Math.cos(L.rot) * 1.0, r: 1.3, label: `🛒 ${L.name.split(' ').slice(0, 2).join(' ')}`, act: () => this.openLapak(s) });
    }
    // v0.27: pasar — bantu timbang; nongkrong di pangkalan & pos kamling
    list.push({ x: -31.9, z: -1.2, r: 1.2, label: `⚖️ Bantu Timbang${this.plays && this.plays.timbang ? ' 🔁' : ''}`, act: () => this.playTimbang() });
    list.push({ x: SIT_SPOTS.pangkalan.standX, z: SIT_SPOTS.pangkalan.standZ, r: 1.0, label: '🪑 Duduk Nongkrong', act: () => this.startSit('pangkalan') });
    list.push({ x: SIT_SPOTS.kamling.standX, z: SIT_SPOTS.kamling.standZ, r: 1.4, label: '🛖 Nongkrong di Pos Kamling', act: () => this.startSit('kamling') });
    const jp = this.jago.c.group.position, gp = this.gosip.c.group.position;
    list.push({ x: jp.x, z: jp.z + 0.6, r: 1.4, label: '🛵 Narik Ojek', act: () => this.startRide() });
    list.push({ x: jp.x + 1.6, z: jp.z + 0.6, r: 1.0, label: `🛵 Sewa Motor (${rp(ACTIVITY.sewa.price)})`, act: () => this.rentMotor() });   // v0.21
    list.push({ x: gp.x, z: gp.z + 0.6, r: 1.3, label: '💬 Ngobrol', act: () => this.talkGosip() });
    list.push({ x: TOWN.kos.door.x, z: TOWN.kos.door.z, r: 1.4, label: '🏠 Masuk Kamar Kos', act: () => this.enterRoom(false) });
    list.push({ x: SASANA.x, z: SASANA.z + SASANA.d / 2 + 0.7, r: 1.4, label: `🥊 Tinju Kampung${this.plays && this.plays.tinju ? ' 🔁' : ''}`, act: () => this.playTinju() });   // v0.21
    list.push({ x: TOWN.taman.x, z: 0.9, r: 1.3, label: `⚽ Adu Penalti${this.plays && this.plays.penalti ? ' 🔁' : ''}`, act: () => this.penalty() });
    if (!this.brosur && h < 17) list.push({ x: TOWN.taman.x, z: TOWN.taman.z1 - 0.3, r: 1.6, label: `📄 Bagi Brosur (${rp(ACTIVITY.brosur.cost)})`, act: () => this.startBrosur() });
    return list;
  }

  nearest() {
    const p = this.hero.group.position;
    let best = null, bd = 1e9;
    for (const it of this.interactables()) {
      const d = Math.hypot(it.x - p.x, it.z - p.z);
      if (d < it.r && d < bd) { bd = d; best = it; }
    }
    return best;
  }

  doAction() {
    if (this.g.state !== 'explore' || !this.current) return;
    this.g.sfx.tap(); haptic('press');
    this.current.act();
  }

  /** Buka modal & jeda jam siang. */
  modal(html, buttons) {
    const g = this.g;
    g.state = 'exploreModal';
    this.hero.setAnim('idle');
    g.ui.modal(html, buttons.map(b => ({ ...b, onClick: () => b.onClick ? b.onClick() : (g.ui.closeModal(), this.resume()) })));
  }
  close() { this.g.ui.closeModal(); this.resume(); }

  needEnergy(n) {
    if (this.econ.energy >= n) return true;
    this.g.ui.toast('😮‍💨 Tenaga kurang! Istirahat dulu di kos', 'warn');
    return false;
  }
  useEnergy(n) { this.econ.energy = Math.max(0, this.econ.energy - n); }
  passHours(hh) { this.clock.hour = Math.min(DAY.endHour - 0.01, this.clock.hour + hh); }

  // ---------- Warung ----------
  askOpen() {
    const early = this.clock.hour < 17;
    if (this.guide === 'warung') this.guide = null;
    const btns = [{ label: '🏪 Buka warung', cls: 'primary', onClick: () => { this.g.ui.closeModal(); this.end(); this.g.startDay(); } }];
    if (!this.firstDay) btns.push({ label: '🔒 Tutup (libur malam ini)', onClick: () => { this.g.ui.closeModal(); this.end(); this.g.skipNight(); } });
    btns.push({ label: 'Jalan-jalan dulu' });
    this.modal(`<h2>🏪 ${this.g.econ.warungName}</h2>
      <p class="lead">${this.firstDay ? 'Gerobak sudah siap! Buka sekarang untuk mulai jualan malam pertama (ada panduannya).' : early ? `Sekarang jam ${this.clock.label}. Kalau buka sekarang, sisa siang dilewati dan warung langsung buka jam 18.00.` : 'Sudah sore, pelanggan mulai lapar!'}</p>
      ${this.g.townBuff > 0 ? `<div class="newsItem good">📣 Promosi hari ini: pelanggan malam <b>+${Math.round(this.g.townBuff * 100)}%</b></div>` : ''}
      ${!this.firstDay ? '<p class="hint2">Tutup = libur semalam: tidak ada pemasukan & pelanggan setia sedikit kecewa (rating −0,05).</p>' : ''}`, btns);
  }

  eveningPrompt() {
    if (this.g.state !== 'explore') return;
    this.endRide(false, true); this.stopBrosur(false);
    this.modal(`<h2>🌇 Jam 17.30</h2><p class="lead">Matahari mulai terbenam. Buka warung malam ini?</p>
      ${this.g.townBuff > 0 ? `<div class="newsItem good">📣 Promosi hari ini: pelanggan malam <b>+${Math.round(this.g.townBuff * 100)}%</b></div>` : ''}
      <p class="hint2">Kalau libur, warung tutup semalam: tidak ada pemasukan & pelanggan setia sedikit kecewa.</p>`, [
      { label: '🏪 Buka warung', cls: 'primary', onClick: () => { this.g.ui.closeModal(); this.end(); this.g.startDay(); } },
      ...(this.firstDay ? [] : [{ label: '😴 Libur malam ini', onClick: () => { this.g.ui.closeModal(); this.end(); this.g.skipNight(); } }]),
    ]);
  }

  // ---------- Pemandu hari pertama ----------
  updateGuide() {
    if (this.ride || this.escort) return;
    if (this.guide === 'keluar' && this.inRoom) { this.beacon.position.set(this.room.door.x + 0.2, 0, this.room.door.z); this.beacon.visible = true; this.beaconLabel.visible = false; }
    else if (this.guide === 'warung' && !this.inRoom) {
      // v0.19.3: beda area → tanda di batas area menuju warung
      const W = ZONES.find(z => z.id === 'warung'), i = ZONES.indexOf(this.zone), wi = ZONES.indexOf(W);
      if (this.zone === W) this.beacon.position.set(TOWN.warung.x + 1.0, 0, TOWN.warung.z + 0.3);
      else this.beacon.position.set(i > wi ? this.zone.x0 + 1.2 : this.zone.x1 - 1.2, 0, 3.6);
      this.beacon.visible = true; this.beaconLabel.visible = false;
    }
    else if (!this.guide && this.beacon.visible) { this.beacon.visible = false; this.beaconLabel.visible = true; }
  }

  // ---------- HUD jelajah ----------
  updateHud() {
    const e = this.econ, el = this.el;
    const k = Math.max(0, e.energy / DAY.energyMax);
    const w = (k * 100).toFixed(0) + '%';
    if (el.energy._w !== w) { el.energy._w = w; el.energy.style.width = w; el.energy.style.background = k > 0.5 ? '#3ecf6e' : k > 0.2 ? '#ffb020' : '#ff4d4d'; }
    const et = `⚡ ${Math.round(e.energy)}`;
    if (el.energyTxt._t !== et) { el.energyTxt._t = et; el.energyTxt.textContent = et; }
    const place = this.placeName();
    if (el.place._t !== place) { el.place._t = place; el.place.textContent = place; }
    let task = '';
    if (this.ride) task = this.ride.free ? `🛵 Motor sewaan · sisa ${Math.ceil(this.ride.t)} dtk` : `🛵 Antar ke ${this.ride.d.name} · ${Math.ceil(this.ride.t)} dtk`;
    else if (this.brosur) task = `📄 Brosur ${this.brosur.got.size}/${this.warga.length} · ${Math.ceil(this.brosur.t)} dtk`;
    else if (this.ayam) task = `🐔 Tangkap ayamnya! · ${Math.ceil(this.ayam.t)} dtk`;
    else if (this.escort) task = '👵 Seberangkan nenek ke trotoar seberang (tanda kuning)';
    else if (this.guide === 'keluar') task = '🎯 Keluar lewat pintu kamar';
    else if (this.guide === 'warung') task = '🎯 Jalan ke warung (tanda kuning) & buka';
    else if (this.g.townBuff > 0) task = `📣 Promosi: pelanggan malam +${Math.round(this.g.townBuff * 100)}%`;
    if (el.task._t !== task) { el.task._t = task; el.task.textContent = task; el.task.hidden = !task; }
  }

  /** v0.22: empang kecil berpagar batu + papan, dan pohon mangga berbuah. */
  buildEmpangMangga(scene) {
    const M = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
    // empang
    const P = new THREE.Group(), E = EMPANG;
    const water = new THREE.Mesh(new THREE.CylinderGeometry(E.r, E.r, 0.06, 28), M('#3d9db3', { emissive: '#0d3340' }));
    water.scale.z = 0.75; water.position.y = 0.04; water.receiveShadow = true; P.add(water);
    const rimGeo = new THREE.DodecahedronGeometry(0.2, 0);
    for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2; const s = new THREE.Mesh(rimGeo, M(i % 3 ? '#9e9e9e' : '#8d8478')); s.position.set(Math.cos(a) * E.r, 0.08, Math.sin(a) * E.r * 0.75); s.scale.set(1, 0.6, 1); s.rotation.y = a * 3; s.castShadow = true; P.add(s); }
    for (const [x, z] of [[-0.6, 0.2], [0.5, -0.3], [0.1, 0.5]]) { const lily = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.02, 10), M('#4caf50')); lily.position.set(x, 0.09, z); P.add(lily); }
    const sign = labelSprite('🎣 EMPANG PAK HAJI', '#1565c0'); sign.position.set(0, 1.5, -E.r * 0.75); sign.scale.set(1.5, 0.38, 1); P.add(sign); this.labels.push(sign);
    P.position.set(E.x, 0, E.z); scene.add(P);
    // pohon mangga
    const T = new THREE.Group(), G = MANGGA;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.9, 8), M('#6d4c33')); trunk.position.y = 0.95; trunk.castShadow = true; T.add(trunk);
    for (const [x, y, z, r, c] of [[0, 2.3, 0, 1.0, '#2e7d32'], [0.7, 2.0, 0.2, 0.75, '#388e3c'], [-0.7, 2.05, -0.1, 0.75, '#43a047'], [0.1, 2.75, -0.3, 0.7, '#388e3c']]) {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), M(c)); b.position.set(x, y, z); b.castShadow = true; T.add(b);
    }
    const mg = new THREE.SphereGeometry(0.09, 8, 6);
    for (let i = 0; i < 11; i++) { const a = i * 2.4, rr = 0.7 + (i % 3) * 0.2; const m = new THREE.Mesh(mg, M(i % 3 === 0 ? '#7cb342' : '#ffb300')); m.scale.y = 1.3; m.position.set(Math.cos(a) * rr, 1.6 + (i % 4) * 0.25, Math.sin(a) * rr * 0.8 + 0.3); T.add(m); }
    const sign2 = labelSprite('🥭 POHON MANGGA', '#2e7d32'); sign2.position.set(0, 3.5, 0); sign2.scale.set(1.4, 0.35, 1); T.add(sign2); this.labels.push(sign2);
    T.position.set(G.x, 0, G.z); scene.add(T);
  }

  /** v0.21: ring tinju sederhana (alas biru, 4 tiang, 3 tali, spanduk). */
  buildSasana(scene) {
    const G = new THREE.Group(), S = SASANA;
    const M = (c) => new THREE.MeshLambertMaterial({ color: c });
    const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; G.add(o); return o; };
    box(S.w, 0.3, S.d, M('#455a64'), 0, 0.15, 0);
    box(S.w - 0.08, 0.04, S.d - 0.08, M('#2f7fd1'), 0, 0.32, 0);
    const posts = [[-1, -1, '#e53935'], [1, -1, '#1e88e5'], [-1, 1, '#eceff1'], [1, 1, '#eceff1']];
    for (const [sx, sz, c] of posts) box(0.12, 1.25, 0.12, M(c), sx * (S.w / 2 - 0.08), 0.92, sz * (S.d / 2 - 0.08));
    const ropeCols = ['#e53935', '#fafafa', '#1e88e5'];
    ropeCols.forEach((c, i) => {
      const y = 0.62 + i * 0.25, m = M(c);
      box(S.w - 0.16, 0.035, 0.035, m, 0, y, -(S.d / 2 - 0.08)); box(S.w - 0.16, 0.035, 0.035, m, 0, y, S.d / 2 - 0.08);
      box(0.035, 0.035, S.d - 0.16, m, -(S.w / 2 - 0.08), y, 0); box(0.035, 0.035, S.d - 0.16, m, S.w / 2 - 0.08, y, 0);
    });
    const sign = labelSprite('🥊 SASANA TINJU', '#c62828'); sign.position.set(0, 2.05, -S.d / 2); sign.scale.set(1.5, 0.38, 1); G.add(sign);
    G.position.set(S.x, 0, S.z);
    scene.add(G); this.sasana = G;
    this.labels.push(sign);
  }

  // =================================================================
  // v0.19.3: peta terpisah per area
  // =================================================================
  zoneAt(x) { return ZONES.find(z => x >= z.x0 && x < z.x1) || (x < ZONES[0].x0 ? ZONES[0] : ZONES[ZONES.length - 1]); }

  /** Titik bebas tabrakan terdekat dari (x, z) — untuk mendarat setelah pindah area. */
  freeSpot(x, z) {
    const ok = (nx, nz) => !this.obstacles.some(o => nx > o.x0 - R_BODY && nx < o.x1 + R_BODY && nz > o.z0 - R_BODY && nz < o.z1 + R_BODY);
    for (let r = 0; r < 4; r += 0.35) for (let a = 0; a < 8; a++) {
      const nx = x + Math.cos(a * Math.PI / 4) * r, nz = Math.max(DAY.bounds.z0 + 0.5, Math.min(DAY.bounds.z1 - 0.5, z + Math.sin(a * Math.PI / 4) * r));
      if (ok(nx, nz)) return { x: nx, z: nz };
      if (r === 0) break;
    }
    return { x, z };
  }

  /** Pindah area dengan layar pudar singkat. side: datang dari sisi 'left'/'right' area tujuan, atau 'spawn'. */
  goZone(Z, side = 'spawn', after) {
    if (this.zoning) return;
    this.zoning = true;
    const g = this.g, f = this.el.fade;
    f.classList.add('on');
    g.sfx.tap && g.sfx.tap();
    setTimeout(() => {
      const p = this.hero.group.position;
      if (this.inRoom) this.exitRoom(true);
      const want = side === 'left' ? { x: Z.x0 + 1.4, z: p.z } : side === 'right' ? { x: Z.x1 - 1.4, z: p.z } : Z.spawn;
      const s = this.freeSpot(want.x, want.z);
      p.set(s.x, 0, s.z);
      this.zone = Z;
      track('zone_enter', { zone: Z.id, via: side === 'spawn' ? 'peta' : 'jalan' });
      const h = this.hero; h.lastX = p.x; h.lastZ = p.z;
      if (side === 'left') h.yaw = h.targetYaw = Math.PI / 2; else if (side === 'right') h.yaw = h.targetYaw = -Math.PI / 2;
      this.snapCamera();
      if (side === 'spawn') this.passHours(0.25);          // pindah cepat lewat peta memakan 15 menit
      f.classList.remove('on');
      g._wtN = Math.min(g._wtN || 0, 17);   // v0.30: pindai tekstur dunia lagi setelah pindah zona
      if (side === 'spawn') this.zoneCard(Z); else g.ui.toast(`📍 ${Z.icon} ${Z.name}`, 'good');
      this.zoning = false;
      after && after();
    }, 260);
  }

  /** v0.29: kartu judul bergambar (ilustrasi zona Gemini) saat pindah lewat peta. */
  zoneCard(Z) {
    let c = document.getElementById('zoneCard');
    if (!c) { c = document.createElement('div'); c.id = 'zoneCard'; document.getElementById('app').appendChild(c); }
    c.innerHTML = `<img src="assets/zones/${Z.id}.jpg" alt=""><b>${Z.icon} ${Z.name}</b>`;
    c.className = 'show'; clearTimeout(this.zoneCardT);
    this.zoneCardT = setTimeout(() => { c.className = ''; }, 1700);
  }

  /** 🗺️ Peta: pindah cepat ke area mana saja (atau pulang ke kamar). */
  openMap() {
    if (!this.active || this.g.state !== 'explore' || this.zoning) return;
    if (this.ride || this.escort || this.ayam || this.brosur || this.down || this.wake) { this.g.ui.toast('Selesaikan dulu kegiatanmu sekarang 🙂', 'warn'); return; }
    const cur = this.inRoom ? 'kamar' : this.zone && this.zone.id;
    const close = () => { this.g.ui.closeModal(); this.resume(); };
    const btns = ZONES.map(z => ({
      label: `<img class="zThumb" src="assets/zones/${z.id}.jpg" alt="">${z.icon} ${z.name}${z.id === cur ? ' · <small>kamu di sini</small>' : ''}${this.guide === 'warung' && z.id === 'warung' ? ' 🎯' : ''}`,
      cls: this.guide === 'warung' && z.id === 'warung' ? 'primary' : '',
      onClick: () => { close(); if (z.id !== cur) this.goZone(z); },
    }));
    btns.push({ label: `<img class="zThumb" src="assets/zones/kamar.jpg" alt="">🛏️ Kamar Kos${cur === 'kamar' ? ' · <small>kamu di sini</small>' : ''}`, onClick: () => { close(); if (cur !== 'kamar') this.goZone(ZONES.find(z => z.id === 'kos'), 'spawn', () => this.enterRoom()); } });
    btns.push({ label: 'Tutup', back: true, onClick: close });
    this.g.state = 'exploreModal';
    this.g.ui.modal(`<h2>🗺️ Peta Kampung</h2><div class="zoneMap"></div><p class="lead">Pilih tujuan. Pindah lewat peta memakan ±15 menit. Bisa juga jalan ke ujung area untuk pindah ke area sebelah.</p>`, btns);
  }

  placeName() {
    if (this.inRoom) return '🛏️ Kamar Kos';
    if (this.zone && !this.ride) return `${this.zone.icon} ${this.zone.name}`;   // v0.19.3
    const x = this.hero.group.position.x;
    if (x < -26) return `${TOWN.pasar.icon} ${TOWN.pasar.name}`;
    if (x < -11) return `${TOWN.ojek.icon} ${TOWN.ojek.name}`;
    if (x < 9) return `${TOWN.warung.icon} Depan Warung`;
    if (x < 27) return `${TOWN.kos.icon} ${TOWN.kos.name}`;
    if (x < 45) return `${TOWN.taman.icon} ${TOWN.taman.name}`;
    return '🛣️ Ujung Jalan';
  }
}

// v0.18: aktivitas (lapak, ojek, minigame, nenek, bakso, dst.) tinggal di explore-activities.js
for (const k of Object.getOwnPropertyNames(ExploreActivities.prototype)) {
  if (k !== 'constructor') Object.defineProperty(ExploreMode.prototype, k, Object.getOwnPropertyDescriptor(ExploreActivities.prototype, k));
}
