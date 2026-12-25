// =====================================================================
// customers.js — Pelanggan: datang, antre, duduk, pesan, sabar/kesal,
// makan, bayar, lalu pergi. Berupa state machine sederhana:
//
//   arriving → (queued →) waiting → eating → leaving → (dihapus)
//                         └─ patience habis → leaving (marah)
// =====================================================================
import * as THREE from 'three';
import { CharacterSprite, lookFor, randomBuild } from './characters.js';
import { glowTexture } from './textures.js';
import { CUSTOMER, LAYOUT, RUSH_CURVE, ARCHETYPES, WEATHER, WIFI } from './config.js';
import { orderFor } from './orders.js';
import { PropPool } from './props.js';

let NEXT_ID = 1;
const SEAT_Y = 0.07; // offset sprite saat duduk agar pantat pas di atas kursi plastik

export class CustomerManager {
  /**
   * @param {THREE.Scene} scene
   * @param {THREE.Texture} shadowTex
   * @param {object} hooks  { onSeated(c), onLeaveAngry(c, fromQueue), onPay(c) -> false jika pembayaran ditahan (QRIS),
   *                          getDay(), getRating(), getHour(), getSpawnMult(), getDrainMult(),
   *                          getRain() -> 0 cerah | 1 gerimis | 2 deras, isCovered(seatIdx),
   *                          onLeaveWet(c), onDirty(seatIdx) }
   */
  constructor(scene, shadowTex, hooks) {
    this.scene = scene;
    this.shadowTex = shadowTex;
    this.hooks = hooks;
    this.list = [];
    this.spots = [...LAYOUT.seats];               // posisi kursi (bertambah dengan upgrade tenda)
    // isi kursi: null (bersih & kosong) | customer | { dirty:true, props:[] } (piring kotor)
    this.seats = this.spots.map(() => null);
    this.queue = [];                              // customer yang antre
    this.spawnTimer = 1.5;                        // pelanggan pertama cepat datang
    this.closing = false;
    // ----- OBJECT POOL (hindari new/dispose berulang → GC lag) -----
    this.charPool = [];                           // CharacterSprite yang menganggur
    this.props = new PropPool(scene);             // mangkuk & gelas
    this.aura = null;                             // sprite aura ungu (dipakai ulang)
    this.dirtyList = [];                          // cache indeks kursi kotor (diperbarui saat berubah)
    this.tmpList = [];                            // array kerja per-frame (tanpa alokasi baru)
  }

  /** Ambil karakter dari pool (atau buat baru jika kosong). */
  acquireChar(look) {
    const ch = this.charPool.pop();
    const build = look.hair === 'hood' || look.notebook ? 'normal' : randomBuild(false);   // v0.13: variasi tubuh
    if (ch) { ch.reset(look); ch.setBuild && ch.setBuild(build); this.scene.add(ch.group); return ch; }
    const fresh = new CharacterSprite(look, this.shadowTex);
    fresh.setBuild && fresh.setBuild(build);
    this.scene.add(fresh.group);
    return fresh;
  }

  /** Kembalikan karakter ke pool. */
  releaseChar(ch) {
    this.scene.remove(ch.group);
    if (this.charPool.length < 12) this.charPool.push(ch);
    else ch.dispose();
  }

  getAura() {
    if (!this.aura) {
      this.aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('170,90,255'), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
      this.aura.scale.set(2.2, 2.6, 1); this.aura.position.y = 0.95;
    }
    return this.aura;
  }

  refreshDirty() {
    this.dirtyList.length = 0;
    this.seats.forEach((s, i) => { if (s && s.dirty) this.dirtyList.push(i); });
  }

  get busyCount() { return this.list.length; }

  /** Tambah kursi (upgrade Tenda Terpal & Meja Tambahan). */
  setSeatSpots(spots) {
    this.spots = [...spots];
    while (this.seats.length < this.spots.length) this.seats.push(null);
  }

  // ------------------------------------------------------------------
  update(dt, clock) {
    // v0.35: meja kotor yang dibiarkan CUSTOMER.autoCleanAfter detik dilap sendiri (ibu kos/tetangga bantu) —
    // pemain yang rajin ngelap tetap untung (tak ada penalti kenyamanan, kursi cepat terisi lagi)
    for (const i of [...this.dirtyList]) { const d = this.seats[i]; if (!d || !d.dirty) continue; d.t = (d.t || 0) + dt; if (d.t >= CUSTOMER.autoCleanAfter) { this.cleanSeat(i); this.hooks.onAutoClean && this.hooks.onAutoClean(i); } }
    // ----- Kemunculan pelanggan baru -----
    this.closing = !clock.acceptingCustomers;
    if (!this.closing && !this.shut) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.trySpawn();
        // jeda ke pelanggan berikutnya = 1 / (laju dasar × jam ramai × pengaruh rating), diacak ±40%
        const hour = Math.min(26, Math.floor(clock.hour));
        const rush = RUSH_CURVE[hour] ?? 1;
        const ratingBoost = 0.6 + (this.hooks.getRating() / 5) * 0.8;
        const rate = CUSTOMER.baseSpawnPerSec * rush * ratingBoost * this.hooks.getSpawnMult();
        this.spawnTimer = (1 / rate) * (0.6 + Math.random() * 0.8);
      }
    }

    // ----- Antrean masuk ke kursi yang bersih & aman dari hujan -----
    this.assignQueue();

    // ----- Update tiap pelanggan (salin ke array kerja, tanpa alokasi) -----
    const arr = this.tmpList; arr.length = 0;
    for (const c of this.list) arr.push(c);
    for (const c of arr) this.updateCustomer(c, dt);
  }

  /** Pilih arketipe pelanggan berdasarkan bobot, jam, dan batas jumlah. */
  pickType() {
    const hour = this.hooks.getHour();
    // v0.19: bobot × ciri cabang × event mingguan; arketipe khusus cabang memakai branchWeight
    const w = (a) => (a.weight || (a.branchWeight || 0) * (this.hooks.getWeightMult ? (this.hooks.getWeightMult(a.id, true)) : 0)) *
      (this.hooks.getWeightMult ? this.hooks.getWeightMult(a.id) : 1);
    const opts = Object.values(ARCHETYPES).filter(a => w(a) > 0 &&   // weight 0 = hanya lewat event/cabang (kritikus)
      (a.fromHour === undefined || hour >= a.fromHour) &&
      (a.max === undefined || this.list.filter(c => c.type === a.id).length < a.max));
    let r = Math.random() * opts.reduce((t, a) => t + w(a), 0);
    for (const a of opts) { r -= w(a); if (r <= 0) return a.id; }
    return 'reguler';
  }

  /** Kursi bersih & kosong; saat hujan deras hanya kursi yang teduh. */
  freeSeat() {
    const deras = this.hooks.getRain() === 2;
    return this.seats.findIndex((s, i) => s === null && (!deras || this.hooks.isCovered(i)));
  }

  trySpawn(forceType) {
    const type = forceType || this.pickType();
    const freeSeat = this.freeSeat();
    if (freeSeat < 0 && this.queue.length >= CUSTOMER.maxQueue) return; // penuh: pelanggan lewat saja

    const fromLeft = Math.random() < 0.5;
    const start = fromLeft ? LAYOUT.spawnLeft : LAYOUT.spawnRight;
    const char = this.acquireChar(this.forceLook || lookFor(type));   // v0.24: langganan punya wajah tetap
    this.forceLook = null;
    char.group.position.set(start.x, 0, start.z);

    const c = {
      id: NEXT_ID++, type, arch: ARCHETYPES[type], char, state: 'arriving', seat: -1, path: [], order: null,
      patience: 0, maxPatience: 1, eatTimer: 0, props: [], payout: null, fromLeft, aura: null,
    };
    if (type === 'misterius') { // aura ungu berdenyut di belakang karakter
      const aura = this.getAura();
      char.group.add(aura); c.aura = aura;
      this.hooks.onMystery && this.hooks.onMystery(c);
    }

    if (freeSeat >= 0) {
      this.seats[freeSeat] = c; c.seat = freeSeat;
      const s = this.spots[freeSeat];
      c.path = [{ x: s.x, z: 3.4 }, { x: s.x, z: s.z }];
    } else {
      this.queue.push(c);
      const q = LAYOUT.queue[this.queue.length - 1];
      c.path = [{ x: q.x, z: q.z }];
      c.state = 'toQueue';
    }
    this.list.push(c);
  }

  assignQueue() {
    while (this.queue.length) {
      const i = this.freeSeat();
      if (i < 0) return;
      const next = this.queue.shift();
      this.seats[i] = next; next.seat = i;
      const s = this.spots[i];
      next.state = 'arriving';
      next.path = [{ x: s.x, z: 3.4 }, { x: s.x, z: s.z }];
      next.char.setEmote(null);
      this.reflowQueue();
    }
  }

  /** Daftar indeks kursi yang masih ada piring kotor. */
  dirtySeats() { return this.dirtyList; } // cache: jangan diubah oleh pemanggil
  get dirtyCount() { return this.dirtyList.length; }

  /** Bersihkan meja kotor (oleh pemain atau asisten). */
  cleanSeat(i) {
    const d = this.seats[i];
    if (!d || !d.dirty) return false;
    for (const pr of d.props) this.props.release(pr);
    this.seats[i] = null;
    this.refreshDirty();
    return true;
  }

  /** Abang Asisten mengantar minuman lebih dulu. */
  deliverDrink(c) {
    if (c.state !== 'waiting' || !c.order || !c.order.drink || c.drinkServed) return false;
    const s = this.spots[c.seat];
    const glass = this.props.glass(c.order.drink);
    glass.position.set(s.x + 0.55, 0.95, 1.32);
    c.props.push(glass);
    c.drinkServed = true;
    c.patience = Math.min(c.maxPatience, c.patience + c.maxPatience * 0.15); // senang dapat minum duluan
    return true;
  }

  // ------------------------------------------------------------------
  updateCustomer(c, dt) {
    c.char.update(dt);
    if (c.aura) c.aura.material.opacity = 0.55 + Math.sin(c.char.t * 3) * 0.25;
    let drain = this.hooks.getDrainMult();

    // ----- Kehujanan di meja luar -----
    const rain = this.hooks.getRain();
    const exposed = (c.state === 'waiting' || c.state === 'eating') && c.seat >= 0 && rain > 0 && !this.hooks.isCovered(c.seat);
    if (exposed) {
      if (rain === 1) drain *= WEATHER.types.gerimis.drain;
      else {
        c.wet = (c.wet || 0) + dt;
        c.char.setEmote('wet'); c.char.setMood('annoyed');
        if (c.wet > WEATHER.wetLeave) { this.leaveWet(c); return; }
      }
    } else if (c.wet) c.wet = Math.max(0, c.wet - dt);
    const moving = c.path.length > 0;
    if (moving) this.walk(c, dt);

    switch (c.state) {
      case 'arriving':
        if (!moving) this.sitDown(c);
        break;

      case 'toQueue':
        if (!moving) { c.state = 'queued'; c.patience = c.maxPatience = CUSTOMER.queuePatience * (this.hooks.getDay() <= CUSTOMER.rookieDays ? CUSTOMER.rookiePatience : 1); c.char.setAnim('idle'); c.char.setEmote('wait'); }   // v0.35: bonus pemula juga di antrean
        break;

      case 'queued':
        c.patience -= dt * drain;
        c.char.setMood(c.patience / c.maxPatience < 0.35 ? 'annoyed' : 'neutral');
        if (c.patience <= 0) this.leaveAngry(c, true);
        break;

      case 'waiting': {
        // anak skripsi tanpa Wi-Fi cepat bete
        c.patience -= dt * drain * (c.order && c.order.wantsWifi && !c.wifi ? WIFI.noWifiDrain : 1);
        const k = c.patience / c.maxPatience;
        if (exposed && rain === 2) { /* emote basah sudah diatur di atas */ }
        else if (c.order && c.order.wantsWifi && !c.wifi) { c.char.setEmote('wifi'); c.char.setMood(k > 0.4 ? 'neutral' : 'annoyed'); }
        else if (k > 0.6) { c.char.setMood('neutral'); c.char.setEmote('wait'); }
        else if (k > 0.3) { c.char.setMood('annoyed'); c.char.setEmote('impatient'); }
        else { c.char.setMood('angry'); c.char.setEmote('angry'); }
        if (c.patience <= 0) this.leaveAngry(c, false);
        break;
      }

      case 'eating':
        c.eatTimer -= dt;
        if ((c.slurpAt -= dt) <= 0) { c.slurpAt = 3.5 + Math.random() * 3; this.hooks.onSound && this.hooks.onSound('slurp'); }
        if (c.eatTimer <= 0) {
          // game menghitung uang & rating; false = ditahan (cek bukti QRIS)
          const r = this.hooks.onPay(c);
          if (r === 'continue') { /* kritikus: lanjut ke hidangan berikutnya (state diatur critic.js) */ }
          else if (r === false) { c.state = 'paying'; c.char.setAnim('idle'); c.char.setEmote('money'); }
          else this.finishPay(c);
        }
        break;

      case 'paying': // menunggu pemain memeriksa bukti QRIS
        break;

      case 'pausing': // jeda singkat sebelum berjalan pergi
        c.eatTimer -= dt;
        if (c.eatTimer <= 0) this.goAway(c);
        break;

      case 'leaving':
        if (!moving) this.remove(c);
        break;
    }

    if (!moving && (c.state === 'waiting' || c.state === 'eating')) {
      c.char.group.position.y = SEAT_Y;
    }
  }

  /** Jalan mengikuti waypoint di c.path. */
  walk(c, dt) {
    const p = c.char.group.position;
    const tgt = c.path[0];
    const dx = tgt.x - p.x, dz = tgt.z - p.z;
    const d = Math.hypot(dx, dz);
    const step = CUSTOMER.walkSpeed * dt;
    c.char.setAnim('walk');
    p.y = 0;
    if (d <= step) { p.x = tgt.x; p.z = tgt.z; c.path.shift(); if (!c.path.length) c.char.setAnim('idle'); }
    else { p.x += dx / d * step; p.z += dz / d * step; }
  }

  /** Setelah pembayaran beres: tampilkan reaksi lalu pergi. */
  finishPay(c) {
    const st = c.payout ? c.payout.stars : 3;
    c.char.setAnim('idle');
    c.char.setEmote(st >= 4 ? 'love' : st >= 3 ? 'happy' : st >= 2 ? 'angry' : 'broken');   // v0.28: ★1 = patah hati
    c.char.setMood(st >= 3 ? 'happy' : 'annoyed');
    this.startLeaving(c, 0.9);
  }

  sitDown(c) {
    c.state = 'waiting';
    c.order = this.forceOrder ? { ...this.forceOrder, toppings: [...this.forceOrder.toppings] } : orderFor(c.type, this.hooks.getDay());
    this.forceOrder = null;   // pesanan paksa hanya untuk pelanggan tutorial
    // v0.35: pemain baru (hari 1–7) dapat kesabaran +20%; penalti hari baru mulai hari ke-8
    const day = this.hooks.getDay(), dayPenalty = Math.min(12, Math.max(0, day - 7) * 1.5), rookie = day <= CUSTOMER.rookieDays ? CUSTOMER.rookiePatience : 1;
    c.patience = c.maxPatience = (CUSTOMER.basePatience - dayPenalty) * c.arch.patience * this.hooks.getPatienceMult() * rookie;
    c.char.setAnim('sit');
    c.char.setEmote('wait');
    this.hooks.onSeated(c);
  }

  /** Dipanggil game saat pemain menyajikan nampan ke pelanggan ini. */
  /** Pemain memberi password Wi-Fi ke anak skripsi / mabar. */
  giveWifi(c) {
    if (c.wifi || c.state !== 'waiting') return false;
    c.wifi = true;
    c.maxPatience *= 1.3;
    c.patience = c.maxPatience;   // betah!
    c.char.setEmote('happy'); c.char.setMood('happy');
    return true;
  }

  serve(c, tray) {
    c.state = 'eating'; c.slurpAt = tray.noodle ? 1.1 + Math.random() : Infinity;   // v0.39: srupuut
    this.hooks.onSound && this.hooks.onSound('serve');
    c.eatTimer = CUSTOMER.eatTime * (c.wifi ? WIFI.stayMult : 1); // dapat Wi-Fi = nongkrong lama
    c.char.setAnim('eat');
    c.char.setMood('happy');
    c.char.setEmote('yum');
    // letakkan mangkuk & gelas di meja depan pelanggan
    const s = this.spots[c.seat];
    if (tray.noodle) {
      const bowl = this.props.bowl(tray.noodle.type === 'kuah');
      bowl.position.set(s.x + 0.2, 0.9, 1.42);
      c.props.push(bowl);
    }
    if (tray.drink) {
      const glass = this.props.glass(tray.drink);
      glass.position.set(s.x + 0.55, 0.95, 1.32);
      c.props.push(glass);
    }
  }

  /** Kehujanan: pergi tanpa bayar (kalau sedang makan, piring tetap kotor). */
  leaveWet(c) {
    this.hooks.onLeaveWet(c);
    c.char.setEmote('wet');
    this.startLeaving(c, 0.3);
  }

  leaveAngry(c, fromQueue) {
    this.hooks.onLeaveAngry(c, fromQueue);
    c.char.setMood('angry');
    c.char.setEmote('broken');   // v0.28: kabur kesal = patah hati
    this.startLeaving(c, 0.6);
  }

  /** Kosongkan kursi/antrean lalu beri jeda sebelum pergi. */
  startLeaving(c, pause) {
    this.freeSpot(c);
    c.char.group.position.y = 0;
    if (c.char.anim !== 'walk') c.char.setAnim('idle');
    c.state = 'pausing';
    c.eatTimer = pause;
    c.path = [];
  }

  goAway(c) {
    c.state = 'leaving';
    c.char.group.position.y = 0;
    const p = c.char.group.position;
    const end = p.x < 0 ? LAYOUT.spawnLeft : LAYOUT.spawnRight;
    c.path = [{ x: p.x, z: 3.5 }, { x: p.x + (end.x > 0 ? 1 : -1), z: end.z }, { x: end.x, z: end.z }];
  }

  freeSpot(c) {
    if (c.seat >= 0 && this.seats[c.seat] === c) {
      const idx = c.seat;
      c.seat = -1;
      if (c.props.length) {
        // piring & gelas kotor tertinggal: meja harus dibersihkan dulu
        for (const pr of c.props) this.props.setDirty(pr, true); // tukar material, tanpa clone
        this.seats[idx] = { dirty: true, props: c.props };
        c.props = [];
        this.refreshDirty();
        this.hooks.onDirty(idx);
      } else {
        this.seats[idx] = null;
      }
    }
    const qi = this.queue.indexOf(c);
    if (qi >= 0) { this.queue.splice(qi, 1); this.reflowQueue(); }
  }

  /** Geser antrean maju setelah ada yang keluar. */
  reflowQueue() {
    this.queue.forEach((q, i) => {
      const spot = LAYOUT.queue[i];
      q.path = [{ x: spot.x, z: spot.z }];
      if (q.state === 'queued') q.state = 'toQueue';
    });
  }

  remove(c) {
    if (c.aura) { c.char.group.remove(c.aura); c.aura = null; }
    this.releaseChar(c.char);                       // kembali ke pool, bukan dispose
    for (const pr of c.props) this.props.release(pr);
    c.props.length = 0;
    const i = this.list.indexOf(c);
    if (i >= 0) this.list.splice(i, 1);
  }

  /** Warung tutup: semua yang belum dilayani pulang tanpa penalti. */
  closeShop() {
    for (const c of [...this.list]) {
      if (c.state === 'waiting' || c.state === 'queued' || c.state === 'toQueue' || c.state === 'arriving') {
        c.char.setEmote(null);
        this.startLeaving(c, 0.2);
      }
    }
  }

  /** Cari pelanggan dari sprite hasil raycast. */
  fromSprite(sprite) {
    return this.list.find(c => c.char.sprite === sprite) || null;
  }

  clearAll() {
    for (const c of [...this.list]) this.remove(c);
    this.seats.forEach((d, i) => d && d.dirty && this.cleanSeat(i));
    this.seats = this.spots.map(() => null);
    this.queue = [];
    this.spawnTimer = 1.5;
    this.shut = false;
    this.refreshDirty();
  }
}
