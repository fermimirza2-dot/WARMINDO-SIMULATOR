// =====================================================================
// staff.js — Abang Asisten (karyawan). Bergerak otomatis di sela
// gerobak & meja:
//   1) Prioritas: bersihkan meja kotor
//   2) Seduh & antar minuman pelanggan yang menunggu
// Gaji harian dipotong saat tutup buku (lihat Game.showSummary).
// =====================================================================
import { CharacterSprite } from './characters.js';
import { STAFF, DRINKS } from './config.js';
import { availToppings } from './orders.js';
import { market } from './recipes.js';

const BEHIND_TABLE_Z = 0.85;   // jalur kerja asisten: di belakang meja pelanggan
const DRINK_STATION = { x: -0.1, z: 0.75 };

export class Assistant {
  constructor(game) {
    this.g = game;
    this.char = new CharacterSprite({
      skin: '#c68b59', shirt: '#d62020', pants: '#2d3436', hair: 'cap', hairColor: '#1b1410', towel: true,
    }, game.shadowTex);
    this.char.setMood('happy');
    this.char.group.position.set(STAFF.home.x, 0, STAFF.home.z);
    game.scene.add(this.char.group);
    this.task = null;      // { kind:'clean'|'drink', seat|customer, phase, t }
    this.path = [];
    this.cooldown = 0.5;
  }

  dispose() {
    this.g.scene.remove(this.char.group);
    this.char.dispose();
  }

  /** Batalkan tugas (mis. saat hari baru). */
  reset() {
    this.task = null; this.path = [];
    this.char.group.position.set(STAFF.home.x, 0, STAFF.home.z);
    this.char.setAnim('idle'); this.char.setEmote(null);
  }

  walkTo(x, z) { this.path = [{ x, z: BEHIND_TABLE_Z }]; if (Math.abs(z - BEHIND_TABLE_Z) > 0.01) this.path.push({ x, z }); }

  update(dt, playing) {
    const ch = this.char;
    ch.update(dt);
    if (!playing) return;

    // ----- berjalan -----
    if (this.path.length) {
      ch.setAnim('walk');
      const p = ch.group.position, tgt = this.path[0];
      const dx = tgt.x - p.x, dz = tgt.z - p.z, d = Math.hypot(dx, dz), step = STAFF.speed * dt;
      if (d <= step) { p.x = tgt.x; p.z = tgt.z; this.path.shift(); if (!this.path.length) ch.setAnim('idle'); }
      else { p.x += dx / d * step; p.z += dz / d * step; }
      return;
    }

    const cm = this.g.customers;
    // ----- cari tugas baru -----
    if (!this.task) {
      this.cooldown -= dt;
      if (this.cooldown > 0) return;
      this.cooldown = 0.4;
      const dirty = cm.dirtySeats().filter(i => !this.g.cleaningSeats.has(i));
      if (dirty.length) {
        const seat = dirty[0];
        this.g.cleaningSeats.add(seat);
        this.task = { kind: 'clean', seat, phase: 'go', t: 0 };
        this.walkTo(cm.spots[seat].x, BEHIND_TABLE_Z);
        return;
      }
      const thirsty = cm.list.find(c => c.state === 'waiting' && c.order && c.order.drink && !c.drinkServed && !c.drinkClaimed);
      if (thirsty) {
        thirsty.drinkClaimed = true;
        this.task = { kind: 'drink', c: thirsty, phase: 'brew', t: 0 };
        this.walkTo(DRINK_STATION.x, DRINK_STATION.z);
        return;
      }
      // tidak ada kerjaan: kembali ke posisi standby
      const p = ch.group.position;
      if (Math.hypot(p.x - STAFF.home.x, p.z - STAFF.home.z) > 0.05) this.walkTo(STAFF.home.x, STAFF.home.z);
      return;
    }

    // ----- kerjakan tugas -----
    const t = this.task;
    if (t.kind === 'clean') {
      if (t.phase === 'go') { t.phase = 'work'; t.t = STAFF.cleanTime; ch.setAnim('cook'); this.g.sfx.scrub(); }
      t.t -= dt;
      if (t.t <= 0) {
        this.g.finishClean(t.seat, true);
        ch.setAnim('idle');
        this.task = null;
      }
    } else if (t.kind === 'drink') {
      const c = t.c;
      if (c.state !== 'waiting') { c.drinkClaimed = false; this.task = null; ch.setAnim('idle'); return; } // pelanggan sudah pergi/dilayani
      if (t.phase === 'brew') { t.phase = 'brewing'; t.t = STAFF.brewTime; ch.setAnim('cook'); this.g.sfx.stir(); }
      if (t.phase === 'brewing') {
        t.t -= dt;
        if (t.t <= 0) { t.phase = 'deliver'; ch.setAnim('idle'); this.walkTo(cm.spots[c.seat].x + 0.4, BEHIND_TABLE_Z); }
      } else if (t.phase === 'deliver') {
        this.g.kitchen.takeIng('drink', c.order.drink, DRINKS[c.order.drink].cost);   // pakai stok saset
        if (cm.deliverDrink(c)) {
          this.g.sfx.pop();
          this.g.ui.floatAt(c.char.group.position.clone().setY(2.3), `${DRINKS[c.order.drink].icon} diantar asisten`, 'tip', this.g.camera, this.g.w, this.g.h);
          this.g.onOrderChanged(c);
        }
        this.task = null;
      }
    }
  }
}

// =====================================================================
// v0.10 — Mbak Koki & Mas Pelayan
// =====================================================================

/** Pesanan yang masih perlu mie (belum dimasak/diklaim Koki). */
function needsNoodle(g, c) {
  return c.state === 'waiting' && c.order && c.order.noodle && !c.kokiClaim && !c.waiterClaim && !c.noodleDone && !g.kitchen.kokiBowlFor(c)
    && !(g.selected === c && g.kitchen.tray.noodle);   // pemain sudah pegang mie untuk dia
}

/**
 * Mbak Koki: berdiri di sebelah kompor. Memakai tungku yang kosong untuk
 * merebus mie pelanggan paling tidak sabar, mengangkat di zona hijau
 * (peluang STAFF.cookSkill), lalu meracik topping sesuai pesanan.
 * Hasilnya disimpan di kitchen.kokiBowls, otomatis masuk nampan saat
 * pelanggan itu dipilih (atau diantar Mas Pelayan).
 */
export class Cook {
  constructor(game) {
    this.g = game;
    this.char = new CharacterSprite({ skin: '#e0a878', shirt: '#ffffff', pants: '#37474f', hair: 'hijab', hairColor: '#c2185b', towel: true }, game.shadowTex);
    this.char.setMood('happy');
    this.char.group.position.set(STAFF.cookPos.x, 0.5, STAFF.cookPos.z);
    game.scene.add(this.char.group);
    this.jobs = new Map();    // indeks tungku -> { c, target }
    this.cooldown = 0.6;
  }

  dispose() { this.release(); this.g.scene.remove(this.char.group); this.char.dispose(); }

  /** Hari baru / warung tutup: lepaskan klaim pelanggan. */
  release() { for (const j of this.jobs.values()) if (j.c) j.c.kokiClaim = false; this.jobs.clear(); }
  reset() { this.release(); this.char.setAnim('idle'); this.char.setEmote(null); }

  update(dt, playing) {
    const ch = this.char, k = this.g.kitchen;
    ch.update(dt);
    if (!playing) return;
    // ----- pantau rebusan -----
    for (const [i, j] of this.jobs) {
      const b = k.burners[i];
      if (!b || !b.busy || b.koki !== j.c) { this.jobs.delete(i); continue; }
      if (b.t >= j.target) {
        const noodle = k.kokiLift(i);
        this.jobs.delete(i);
        // racik topping sesuai pesanan
        const toppings = new Set();
        const avail = new Set(availToppings().map(t => t.id));
        for (const id of j.c.order.toppings || []) if (avail.has(id)) { toppings.add(id); k.takeIng('topping', id, market.toppingCost(id)); }
        k.kokiBowls.push({ c: j.c, noodle, toppings });
        j.c.noodleDone = true;   // satu pelanggan = satu masakan Koki
        j.c.kokiClaim = false;
        this.g.onKokiDone(j.c, noodle);
      }
    }
    ch.setAnim(this.jobs.size ? 'cook' : 'idle');

    // ----- cari pesanan baru -----
    this.cooldown -= dt;
    if (this.cooldown > 0 || k.gasOut) return;
    this.cooldown = 0.35;
    const free = k.burners.findIndex(b => !b.busy);
    if (free < 0) return;
    const g = this.g;
    const cands = g.customers.list.filter(c => needsNoodle(g, c));
    if (g.online.active && needsNoodle(g, g.online.active)) cands.push(g.online.active);
    // jangan rebutan dengan pesanan yang sedang dipegang pemain (nampan berisi mie untuk dia)
    const mine = g.selected && k.tray.noodle ? g.selected : null;
    const list = cands.filter(c => c !== mine).sort((a, b) => a.patience / a.maxPatience - b.patience / b.maxPatience);
    const c = list[0];
    if (!c) return;
    if (!k.startBoil(free, c.order.noodle, c)) return;
    c.kokiClaim = true;
    const z = k.zone();
    let target;
    if (Math.random() < STAFF.cookSkill) target = z.greenStart + 0.04 + Math.random() * Math.max(0.02, z.greenEnd - z.greenStart - 0.08);
    else target = Math.random() < 0.5 ? z.greenStart * (0.7 + Math.random() * 0.25) : Math.min(0.98, z.greenEnd + 0.04 + Math.random() * 0.12);
    this.jobs.set(free, { c, target });
  }
}

/**
 * Mas Pelayan: mengambil masakan Koki, menyeduh minuman yang belum ada,
 * lalu mengantar & menyajikan ke meja. Tidak menangani camilan & online.
 */
export class Waiter {
  constructor(game) {
    this.g = game;
    this.char = new CharacterSprite({ skin: '#b07a4f', shirt: '#1e88e5', pants: '#263238', hair: 'short', hairColor: '#1b1410', towel: true, hd: 'dek_yusuf_pelayan' }, game.shadowTex);
    this.char.setMood('happy');
    this.char.group.position.set(STAFF.waiterHome.x, 0, STAFF.waiterHome.z);
    game.scene.add(this.char.group);
    this.task = null; this.path = []; this.cooldown = 0.5;
  }

  dispose() { this.drop(); this.g.scene.remove(this.char.group); this.char.dispose(); }
  reset() {
    this.drop();
    this.char.group.position.set(STAFF.waiterHome.x, 0, STAFF.waiterHome.z);
    this.char.setAnim('idle'); this.char.setEmote(null);
  }

  /** Batalkan tugas; mangkuk yang dibawa kembali ke dapur. */
  drop() {
    const t = this.task;
    if (t) {
      if (t.bowl) this.g.kitchen.ready.push({ noodle: t.bowl.noodle, toppings: t.bowl.toppings });
      if (t.c) { t.c.waiterClaim = false; if (t.claimedDrink) t.c.drinkClaimed = false; }
      this.g.kitchen.onTrayChange();
    }
    this.task = null; this.path = [];
  }

  walkTo(x, z) { this.path = [{ x, z: BEHIND_TABLE_Z }]; if (Math.abs(z - BEHIND_TABLE_Z) > 0.01) this.path.push({ x, z }); }

  update(dt, playing) {
    const ch = this.char, g = this.g, k = g.kitchen, cm = g.customers;
    ch.update(dt);
    if (!playing) return;
    if (this.path.length) {
      ch.setAnim(this.task && this.task.phase === 'deliver' ? 'carry' : 'walk');   // v0.17.1: bawa mangkuk
      const p = ch.group.position, tgt = this.path[0];
      const dx = tgt.x - p.x, dz = tgt.z - p.z, d = Math.hypot(dx, dz), step = STAFF.speed * dt;
      if (d <= step) { p.x = tgt.x; p.z = tgt.z; this.path.shift(); if (!this.path.length) ch.setAnim('idle'); }
      else { p.x += dx / d * step; p.z += dz / d * step; }
      return;
    }
    const t = this.task;
    if (!t) {
      this.cooldown -= dt;
      if (this.cooldown > 0) return;
      this.cooldown = 0.3;
      // pesanan yang masakannya sudah siap, tanpa camilan, bukan sedang dipegang pemain
      const kb = k.kokiBowls.find(b => !b.c.online && b.c.state === 'waiting' && !b.c.waiterClaim && !b.c.order.snack);
      if (kb) {
        const c = kb.c;
        c.waiterClaim = true;
        k.kokiBowls.splice(k.kokiBowls.indexOf(kb), 1);
        this.task = { c, bowl: kb, phase: 'pickup', t: 0 };
        this.walkTo(DRINK_STATION.x, DRINK_STATION.z);
        return;
      }
      const p = ch.group.position;
      if (Math.hypot(p.x - STAFF.waiterHome.x, p.z - STAFF.waiterHome.z) > 0.05) this.walkTo(STAFF.waiterHome.x, STAFF.waiterHome.z);
      return;
    }
    const c = t.c;
    if (c.state !== 'waiting') { this.drop(); ch.setAnim('idle'); return; }   // pelanggan sudah pergi
    if (t.phase === 'pickup') {
      // minuman belum ada & tidak sedang dibuat asisten → seduh sendiri
      if (c.order.drink && !c.drinkServed && !c.drinkClaimed) {
        c.drinkClaimed = true; t.claimedDrink = true;
        t.phase = 'brew'; t.t = STAFF.waiterBrew; ch.setAnim('cook'); g.sfx.stir();
        return;
      }
      t.phase = 'deliver'; this.walkTo(cm.spots[c.seat].x + 0.3, BEHIND_TABLE_Z);
      return;
    }
    if (t.phase === 'brew') {
      t.t -= dt;
      if (t.t <= 0) {
        k.takeIng('drink', c.order.drink, DRINKS[c.order.drink].cost);
        t.drink = c.order.drink;
        t.phase = 'deliver'; ch.setAnim('idle'); this.walkTo(cm.spots[c.seat].x + 0.3, BEHIND_TABLE_Z);
      }
      return;
    }
    if (t.phase === 'deliver') {
      // minuman dari asisten mungkin belum sampai: tunggu sebentar
      if (c.order.drink && !c.drinkServed && !t.drink) {
        t.wait = (t.wait || 0) + dt;
        if (t.wait < 4) return;
      }
      const tray = { noodle: t.bowl.noodle, toppings: t.bowl.toppings, drink: t.drink || null, snack: null };
      t.bowl = null;
      c.waiterClaim = false;
      this.task = null;
      g.serveTray(c, tray, 'pelayan');
    }
  }
}
