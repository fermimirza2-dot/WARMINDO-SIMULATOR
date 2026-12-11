// =====================================================================
// online.js — Pesanan Ojol Online (v0.9).
//
//   HP di gerobak berbunyi → pemain TERIMA pesanan → masak seperti biasa
//   → SAJIKAN (otomatis dibungkus styrofoam) → driver ojol yang menunggu
//   di pinggir jalan mengambil pesanan. Ada batas waktu; makin cepat,
//   makin besar tip driver. Potongan aplikasi 10%.
//
// Pesanan online memakai objek "pelanggan semu" { online:true, state:'waiting',
// order, patience, maxPatience } sehingga Dapur, panel pesanan, dan
// tombol Sajikan bekerja tanpa diubah.
// =====================================================================
import { ONLINE, LAYOUT, UNLOCK } from './config.js';
import { orderFor, orderPrice, evaluate, effectiveOrder } from './orders.js';
import { CharacterSprite, lookFor } from './characters.js';
import { rp } from './economy.js';
import { haptic } from './haptics.js';

const NAMES = ['Kak Rani', 'Mas Dodi', 'Bu Sari', 'Kak Bima', 'Mbak Lia', 'Om Hendra', 'Kak Yuda', 'Teh Nisa'];
let NEXT = 1;

export class OnlineOrders {
  constructor(game) {
    this.g = game;
    this.driverChar = null;
    this.reset();
  }

  /** Fitur terbuka setelah tutorial (pemain sudah paham dasar memasak). */
  get enabled() { return this.g.econ.tutorialDone && !this.g.tutorial.active && this.g.econ.day >= UNLOCK.online; }

  reset() {
    this.timer = ONLINE.firstDelay;
    this.ringing = null;      // pesanan masuk yang belum diterima
    this.active = null;       // pesanan yang sedang disiapkan
    this.hideDriver();
  }

  update(dt) {
    const g = this.g;
    if (!this.enabled) return;
    // ----- driver menunggu: animasi -----
    if (this.driver) this.updateDriver(dt);

    // ----- pesanan berjalan: hitung mundur -----
    if (this.active) {
      const a = this.active;
      a.patience -= dt;
      if (a.patience <= 0) this.cancel(a);
    }
    if (this.ringing) {
      this.ringing.ring -= dt;
      if (this.ringing.ring <= 0) { this.ringing = null; g.ui.toast('📱 Pesanan online terlewat', 'warn'); }
    }

    // ----- pesanan baru -----
    if (g.state !== 'playing' || this.ringing || this.active || !g.clock.acceptingCustomers || g.customers.shut) return;
    this.timer -= dt;
    if (this.timer <= 0) {
      const h = g.clock.hour, [r0, r1] = ONLINE.rushHours;
      const rush = h >= r0 && h < r1 ? 0.7 : 1;
      this.timer = (ONLINE.gap[0] + Math.random() * (ONLINE.gap[1] - ONLINE.gap[0])) * rush;
      this.ring();
    }
  }

  ring() {
    const g = this.g;
    let order = orderFor('reguler', g.econ.day);
    if (!order.noodle) order = { ...order, noodle: Math.random() < 0.5 ? 'goreng' : 'kuah' };   // online selalu pesan mie
    const id = NEXT++;
    this.ringing = {
      id: 'on' + id, num: id, online: true, type: 'online', state: 'ringing',
      arch: { label: 'Pesanan Online', badge: '📱' }, name: NAMES[Math.floor(Math.random() * NAMES.length)],
      order, ring: ONLINE.ringTime, patience: ONLINE.deadline, maxPatience: ONLINE.deadline, seat: -1,
    };
    g.sfx.ring ? g.sfx.ring() : g.sfx.bell();
    haptic('press');
  }

  /** Pemain menerima pesanan: driver datang & pesanan bisa dipilih. */
  accept() {
    const r = this.ringing;
    if (!r) return;
    this.ringing = null;
    r.state = 'waiting';
    this.active = r;
    this.showDriver();
    this.g.sfx.good();
    this.g.ui.toast(`📦 Pesanan ${r.name} diterima. Driver menunggu!`, 'good');
    this.g.select(r);
  }

  /** Dipanggil Game.serve() saat yang terpilih adalah pesanan online. */
  serve(a, tray) {
    const g = this.g;
    const { score, notes } = evaluate(tray, effectiveOrder(a));
    const k = Math.max(0, a.patience / a.maxPatience);
    let stars = score >= 0.95 ? 5 : score >= 0.8 ? 4 : score >= 0.6 ? 3 : score >= 0.4 ? 2 : 1;
    if (k < 0.2 && stars > 1) stars--;
    const gross = orderPrice(a.order) * g.econ.priceMult * (1 + g.bonus.price);
    const amount = Math.round(gross * (1 - ONLINE.fee) * (0.5 + 0.5 * score) / 500) * 500;
    const [t0, t1] = ONLINE.fastTip;
    const tip = k > 0.5 && score >= 0.8 ? Math.round((t0 + Math.random() * (t1 - t0)) / 500) * 500 : 0;
    g.econ.spend(ONLINE.packCost);                    // styrofoam & plastik
    g.econ.earn(amount, tip);
    g.econ.addReview(stars);
    g.econ.stats.served++; g.econ.stats.online++;
    if (stars === 5) g.econ.stats.perfect++;
    g.econ.bump('served'); g.econ.bump('online'); g.econ.bump('earned', amount + tip);
    if (stars === 5) g.econ.bump('perfect');
    g.quests.track('serve', { c: a, tray, stars });
    g.quests.track('earn', { amount, tip });
    g.sfx.cash(); haptic('money');
    const pos = this.driver ? this.driver.group.position.clone().setY(2.2) : null;
    if (pos) {
      g.ui.floatAt(pos, `+${rp(amount)} (online)`, 'money', g.camera, g.w, g.h);
      if (tip) setTimeout(() => g.ui.floatAt(pos.clone().setY(2.7), `Tip driver +${rp(tip)}`, 'tip', g.camera, g.w, g.h), 300);
      setTimeout(() => g.ui.floatAt(pos.clone().setY(1.7), '★'.repeat(stars), 'stars', g.camera, g.w, g.h), 150);
    }
    g.ui.toast(notes.length ? `📦 Terkirim · ${notes.slice(0, 2).join(' · ')}` : '📦 Pesanan dibungkus & diantar! Mantap 👍', notes.length ? 'warn' : 'good');
    this.active = null;
    this.leaveDriver(true);
  }

  cancel(a) {
    const g = this.g;
    this.active = null;
    g.econ.addReview(1);
    g.econ.stats.onlineLost++; g.econ.stats.lost++;
    g.sfx.angry(); haptic('bad');
    g.ui.toast(`❌ Pesanan ${a.name} dibatalkan, kelamaan! Rating turun`, 'warn');
    if (g.selected === a) { g.selected = null; g.ui.showOrder(null); g.autoSelectNext(); }
    this.leaveDriver(false);
  }

  /** Warung tutup: batalkan tanpa penalti. */
  closeShop() {
    if (this.g.selected && this.g.selected.online) { this.g.selected = null; this.g.ui.showOrder(null); }
    this.ringing = null; this.active = null;
    if (this.driver) this.leaveDriver(false, true);
  }

  /** Tombol di zona jempol (dipanggil Game.ctxExtras). */
  ctxItems(out) {
    if (this.ringing) out.push(['online', 0, `📱 Pesanan Online! Terima (${Math.ceil(this.ringing.ring)})`]);
    else if (this.active && this.g.selected !== this.active) out.push(['online', 1, `📦 Online ${this.active.name} · ${this.timeLabel()}`]);
  }
  timeLabel() { const s = Math.max(0, Math.ceil(this.active.patience)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }

  ctx(arg) {
    if (arg === 0) this.accept();
    else if (this.active) this.g.select(this.active);
  }

  // ----- Driver ojol di pinggir jalan (satu sprite dipakai ulang) -----
  showDriver() {
    const g = this.g;
    if (!this.driverChar) this.driverChar = new CharacterSprite(lookFor('ojol'), g.shadowTex);
    else this.driverChar.reset(lookFor('ojol'));
    const ch = this.driverChar;
    const fromLeft = Math.random() < 0.5, start = fromLeft ? LAYOUT.spawnLeft : LAYOUT.spawnRight;
    ch.group.position.set(start.x, 0, start.z);
    g.scene.add(ch.group);
    this.driver = ch;
    this.dPath = [{ x: 2.5, z: 4.25 }];   // tunggu di pinggir jalan depan warung
    this.dExit = start.x;
    this.dLeaving = false;
  }

  updateDriver(dt) {
    const ch = this.driver;
    ch.update(dt);
    if (this.dPath.length) {
      ch.setAnim('walk');
      const p = ch.group.position, t = this.dPath[0];
      const dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz), step = 2.6 * dt;
      if (d <= step) { p.x = t.x; p.z = t.z; this.dPath.shift(); }
      else { p.x += dx / d * step; p.z += dz / d * step; }
      if (!this.dPath.length) {
        if (this.dLeaving) this.hideDriver();
        else { ch.setAnim('idle'); ch.setEmote('wait'); }
      }
      return;
    }
    if (this.active) {
      const k = this.active.patience / this.active.maxPatience;
      ch.setMood(k > 0.5 ? 'neutral' : k > 0.25 ? 'annoyed' : 'angry');
      ch.setEmote(k > 0.25 ? 'wait' : 'impatient');
    }
  }

  leaveDriver(happy, silent = false) {
    const ch = this.driver;
    if (!ch) return;
    if (!silent) { ch.setEmote(happy ? 'love' : 'angry'); ch.setMood(happy ? 'happy' : 'angry'); }
    this.dLeaving = true;
    this.dPath = [{ x: this.dExit, z: 4.6 }];
  }

  hideDriver() {
    if (this.driver) this.g.scene.remove(this.driver.group);
    this.driver = null;
  }
}
