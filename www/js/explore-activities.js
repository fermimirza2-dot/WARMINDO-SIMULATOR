// =====================================================================
// explore-activities.js — aktivitas & minigame mode jelajah siang (v0.18).
// Dipisah dari explore.js agar file utama fokus ke gerak, kamera, kamar.
// Metode di sini dipasang ke ExploreMode.prototype (lihat akhir explore.js),
// jadi `this` tetap instance ExploreMode.
// =====================================================================
import { porFor, porImg } from './icons.js';
import * as THREE from 'three';
import { DAY, TOWN, ACTIVITY, STOCK, WEATHER, ROOM, SIT_SPOTS } from './config.js';
import { buildRoom } from './kamar.js';
import { mancing, petikMangga, tinjuKampung, senamPagi, rapikanKamar, tangkapTelur, cuciMotor, penalti as penaltiGame, aduLayangan, timbangPas } from './minigames.js';
import { buildTown, labelSprite } from './town.js';
import { CharacterSprite, lookFor, playerLook, townLook } from './characters.js';
import { propModel, colorMat, hasProp } from './props3d.js';
import { Joystick } from './joystick.js';
import { rp } from './economy.js';
import { track } from './analytics.js';
import { haptic } from './haptics.js';
import { applyBranchTheme } from './branches.js';
import * as TX from './textures.js';


export class ExploreActivities {
  /**
   * v0.19.5: minigame bisa dimainkan berulang kali dalam sehari. Hadiah main ke-1 penuh,
   * berikutnya mengecil (50%, 30%, lalu 20%) dan bonus pelanggan malam hanya dari main pertama.
   */
  replay(key) {
    this.plays = this.plays || {};
    const n = this.plays[key] || 0;
    this.plays[key] = n + 1;
    this.flags[key] = true;
    track('minigame_end', { id: key, play: n + 1, day: this.econ.day });
    const G = this.g || this.game; if (G && G.jalur) G.jalur.onEvent('minigame');   // v0.37
    if (n === 0) setTimeout(() => this.active && this.tipOnce('ulang', '🔁 Minigame bisa <b>dimainkan lagi</b>! Hadiah main ulang makin kecil, tapi tetap seru buat latihan.'), 900);
    return { first: n === 0, mult: [1, 0.5, 0.3][n] ?? 0.2, n: n + 1 };
  }
  replayNote(R) { return R.first ? '' : `<br><small>Main ke-${R.n} hari ini: hadiah ${Math.round(R.mult * 100)}%.</small>`; }

  // ---------- Pasar ----------
  openLapak(s) {
    const L = s.lapak, g = this.g;
    g.state = 'exploreModal';
    s.c.setEmote('money'); s.c.setMood('happy');
    g.stock.open(() => { s.c.setEmote(null); this.resume(); }, {
      title: `🧺 ${L.name}`, items: L.items, mult: L.mult * (this.flags.diskonPasar ? 1 - ACTIVITY.timbang.diskon : 1), noHaggle: this.flags.haggled.has(L.id),   // v0.27: diskon dari bantu timbang
      onHaggle: () => this.flags.haggled.add(L.id),
      lead: 'Harga pasar lebih murah dari grosir pesan-antar. Bisa ditawar sekali per lapak.',
      skipLabel: 'Pergi',
    });
  }

  // ---------- Kos ----------
  enterKos() {
    const e = this.econ;
    this.modal(`<h2>🏠 Kamar Kos</h2><p class="lead">⚡ Tenaga ${Math.round(e.energy)}/${DAY.energyMax} · jam ${this.clock.label}</p>`, [
      { label: `😴 Tidur siang (+${DAY.napHours} jam, tenaga +${DAY.napEnergy})`, cls: 'primary', onClick: () => this.sleep(DAY.napHours, DAY.napEnergy) },
      { label: '🌇 Tidur sampai sore (jam 17.00, tenaga penuh)', onClick: () => this.sleep(Math.max(0, 17 - this.clock.hour), DAY.energyMax) },
      { label: 'Keluar' },
    ]);
  }

  sleep(hours, energy) {
    const g = this.g;
    g.ui.closeModal();
    this.passHours(hours);
    this.econ.energy = Math.min(DAY.energyMax, this.econ.energy + energy);
    const fx = document.getElementById('sleepFx');
    if (fx) { fx.classList.remove('on'); void fx.offsetWidth; fx.classList.add('on'); }
    g.ui.toast(`😴 Zzz… bangun jam ${this.clock.label}, tenaga ${Math.round(this.econ.energy)}`, 'good');
    this.resume();
  }

  // ---------- Pangkalan ojek ----------
  talkGosip() {
    const g = this.g, lines = [];
    const wx = { cerah: '🌙 Kata BMKG nanti malam cerah, rame yang nongkrong!', gerimis: '🌦️ Nanti malam katanya gerimis. Siapin kuah banyak!', deras: '⛈️ Awas, nanti malam hujan deras. Mending punya terpal samping.' };
    lines.push(wx[g.forcedWeather] || wx.cerah);
    const cu = g.critic.daysUntil(), nu = g.nobar.daysUntil();
    if (cu === 0) lines.push('🧐 Denger-denger kritikus kuliner galak mampir malam ini. Mie harus Al Dente!');
    else if (cu <= 2) lines.push(`🧐 Kritikus kuliner bakal muncul ${cu} hari lagi.`);
    if (nu === 0) lines.push('⚽ Malam ini nobar Timnas! Warung pasti penuh.');
    if (this.econ.bon.length) lines.push(`📒 Eh, ${this.econ.bon[0].name} masih punya utang di warungmu tuh.`);
    const fun = ['🛵 "Orderan sepi, mending mangkal di sini sambil ngopi."', '📱 "Aplikasi lagi bagi-bagi bonus, eh pas saya buka udah habis."',
      '🍜 "Mie dok-dok di warungmu paling mantap, Mas!"', '😅 "Motor saya mogok terus, kayak semangat saya tiap Senin."'];
    lines.push(fun[(this.flags.gosip++ + this.econ.day) % fun.length]);
    this.gosip.c.setEmote('happy');
    this.modal(`<h2>💬 Bang Ucok (ojek)</h2>${porImg('por_ucok')}${lines.map(l => `<div class="newsItem">${l}</div>`).join('')}`, [{ label: 'Makasih, Bang', cls: 'primary', onClick: () => { this.gosip.c.setEmote(null); this.close(); } }]);
  }

  startRide() {
    if (this.clock.hour > 16.5) return this.g.ui.toast('Sudah sore, orderan sepi. Siap-siap buka warung!', 'warn');
    if (!this.needEnergy(ACTIVITY.ojek.energy)) return;
    const p = this.hero.group.position;
    const dests = [
      { name: 'Pasar', x: TOWN.pasar.gate.x, z: TOWN.pasar.gate.z + 1.4 }, { name: 'Rumah Kos', x: TOWN.kos.door.x, z: TOWN.kos.door.z + 0.8 },
      { name: 'Taman', x: TOWN.taman.x, z: TOWN.taman.z1 + 0.6 }, { name: 'Ujung Timur', x: 44, z: 6.5 }, { name: 'Ujung Barat', x: -44, z: 6.5 },
      { name: 'Depan Ruko', x: 8, z: 3.6 }, { name: 'Halte', x: -26, z: 6.2 },
    ].filter(d => Math.hypot(d.x - p.x, d.z - p.z) > 14);
    const d = dests[Math.floor(Math.random() * dests.length)];
    const dist = Math.hypot(d.x - p.x, d.z - p.z);
    const A = ACTIVITY.ojek;
    const pay = Math.round((A.base + dist * A.perUnit) / 500) * 500;
    const limit = Math.max(A.timeLimit, dist / DAY.rideSpeed * 2.2 + 8);
    this.modal(`<h2>🛵 Orderan masuk!</h2><p class="lead">Penumpang minta diantar ke <b>${d.name}</b> (±${Math.round(dist * 10)} m).</p>
      <div class="newsItem good">💰 Ongkos ${rp(pay)} · ⏱️ ${Math.round(limit)} detik · bonus kalau cepat</div>
      <p class="hint2">⚡ Tenaga −${A.energy}</p>`, [
      { label: 'Gas, berangkat!', cls: 'primary', onClick: () => { this.g.ui.closeModal(); this.beginRide(d, pay, limit); this.resume(); } },
      { label: 'Nggak dulu' },
    ]);
  }

  beginRide(d, pay, limit) {
    this.useEnergy(ACTIVITY.ojek.energy);
    const h = this.hero;
    this.motor.visible = true;
    h.setAnim('ride'); h.lift = 0.3;
    // penumpang membonceng di belakang
    if (!this.passenger) { this.passenger = new CharacterSprite(lookFor('reguler'), this.g.shadowTex); this.passenger.freeFacing = true; this.passenger.shadow.visible = false; }
    else this.passenger.reset(lookFor(Math.random() < 0.5 ? 'mahasiswa' : 'reguler'));
    this.passenger.freeFacing = true; this.passenger.shadow.visible = false;
    this.passenger.group.position.set(0, 0.28, -0.42);
    this.passenger.setAnim('ride');
    h.model.add(this.passenger.group);
    this.ride = { d, pay, limit, t: limit };
    this.tipOnce('tabrak', '⚠️ <b>Hati-hati!</b> Nabrak atau ditabrak kendaraan saat ngojek = jatuh, order batal & ganti spion.');
    this.beacon.position.set(d.x, 0, d.z); this.beacon.visible = true;
    this.jago.c.setEmote('happy');
    this.g.sfx.fwoosh && this.g.sfx.fwoosh();
  }

  updateRide(dt) {
    const r = this.ride;
    r.t -= dt;
    if (r.free) { if (r.t <= 0) this.endRide(true); return; }   // v0.21: motor sewaan
    this.passenger.update(dt);
    this.beacon.children[0].material.opacity = 0.2 + Math.sin(performance.now() / 200) * 0.08;
    const p = this.hero.group.position;
    if (Math.hypot(r.d.x - p.x, r.d.z - p.z) < 1.6) return this.endRide(true);
    if (r.t <= 0) this.endRide(false);
  }

  endRide(ok, silent = false) {
    const r = this.ride, g = this.g;
    this.ride = null;
    this.motor.visible = false;
    this.hero.lift = 0;
    this.hero.setAnim('idle');
    this.beacon.visible = false;
    if (this.passenger && this.passenger.group.parent) this.passenger.group.parent.remove(this.passenger.group);
    this.jago.c.setEmote(null);
    if (r && !silent) {   // v0.19.4: turun di dalam area yang benar (bukan di tengah jalan / di luar batas area)
      const p = this.hero.group.position, Z = this.zoneAt(p.x);
      const s = this.freeSpot(Math.max(Z.x0 + 1.5, Math.min(Z.x1 - 1.5, p.x)), Math.min(p.z, 4.2));
      p.set(s.x, 0, s.z); this.hero.lastX = p.x; this.hero.lastZ = p.z;
      this.snapCamera();
    }
    if (!r || silent) return;
    if (r.free) { g.ui.toast(r.t <= 0 ? '⏱️ Waktu sewa habis, motor dikembalikan' : '🛵 Motor dikembalikan. Makasih, Bang!', 'good'); this.econ.save(); return; }
    if (ok) {
      const fast = r.t > r.limit * 0.4;
      const tip = fast ? ACTIVITY.ojek.fastTip : 0;
      this.econ.earn(r.pay, tip);
      this.econ.bump('ojek');
      g.sfx.cash(); haptic('money');
      g.ui.floatAt(this.hero.group.position.clone().setY(2.4), `+${rp(r.pay + tip)}`, 'money', g.camera, g.w, g.h);
      g.ui.toast(fast ? `🛵 Sampai ${r.d.name}! Penumpang puas, kasih tip ${rp(tip)}` : `🛵 Sampai ${r.d.name}. Ongkos ${rp(r.pay)}`, 'good');
    } else {
      g.sfx.bad(); haptic('bad');
      g.ui.toast('⏱️ Kelamaan! Penumpang turun & batal bayar', 'warn');
    }
    this.econ.save();
  }

  // ---------- Taman: adu penalti ----------
  penalty() {
    const A = ACTIVITY.penalti;
    if (!this.needEnergy(A.energy)) return;
    this.overlay(penaltiGame, (r) => {
      const goals = r.goals;
      const R = this.replay('penalti');
      this.useEnergy(A.energy); this.passHours(A.gameHours);
      const prize = Math.round(goals * A.prizePerGoal * R.mult / 500) * 500;
      let msg = `${goals}/${A.shots} gol.`;
      if (prize) { this.econ.earn(prize, 0); msg += ` Hadiah taruhan warga ${rp(prize)}.`; }
      if (goals >= 2 && R.first) { this.addBuff(A.buffWin); msg += ` Warga kagum: pelanggan malam ini +${Math.round(A.buffWin * 100)}%!`; }
      this.result(goals >= 2 ? '🏆 Menang!' : '😅 Kalah tipis', msg + this.replayNote(R), goals >= 2);
    });
  }

  addBuff(v) { this.g.townBuff = Math.min(ACTIVITY.maxTownBuff, (this.g.townBuff || 0) + v); }

  // ---------- Taman: bagi brosur ----------
  startBrosur() {
    const A = ACTIVITY.brosur;
    if (!this.needEnergy(A.energy)) return;
    if (this.econ.money < A.cost) return this.g.ui.toast('Uang kurang untuk cetak brosur', 'warn');
    this.modal(`<h2>📄 Bagi Brosur Warung</h2><p class="lead">Cetak brosur ${rp(A.cost)}, lalu dekati <b>${A.people} warga</b> di taman dalam ${A.time} detik. Tiap warga = pelanggan malam ini <b>+${Math.round(A.buffEach * 100)}%</b>.</p>`, [
      { label: 'Mulai!', cls: 'primary', onClick: () => {
        this.g.ui.closeModal();
        this.econ.spend(A.cost);
        this.useEnergy(A.energy);
        this.brosur = { t: A.time, got: new Set() };
        this.warga.forEach(w => w.c.setEmote('wait'));
        this.resume();
      } },
      { label: 'Nanti' },
    ]);
  }

  updateBrosur(dt) {
    const b = this.brosur, p = this.hero.group.position;
    b.t -= dt;
    for (const w of this.warga) {
      if (b.got.has(w)) continue;
      const q = w.c.group.position;
      if (Math.hypot(q.x - p.x, q.z - p.z) < 1.3) {
        b.got.add(w);
        w.c.setEmote('love'); w.c.setMood('happy');
        this.g.sfx.pop(); haptic('press');
        this.g.ui.floatAt(q.clone().setY(2.3), '📄 Makasih!', 'tip', this.g.camera, this.g.w, this.g.h);
      }
    }
    if (b.got.size >= this.warga.length || b.t <= 0) this.stopBrosur(false);
  }

  stopBrosur(silent) {
    const b = this.brosur;
    if (!b) return;
    this.brosur = null;
    this.flags.brosur = true; this.plays = this.plays || {}; this.plays.brosur = (this.plays.brosur || 0) + (silent ? 0 : 1);
    this.warga.forEach(w => w.c.setEmote(null));
    if (silent) return;
    const A = ACTIVITY.brosur, n = b.got.size;
    this.addBuff(n * A.buffEach);
    this.passHours(A.gameHours);
    this.g.ui.toast(`📄 ${n} brosur terbagi! Pelanggan malam ini +${Math.round(this.g.townBuff * 100)}%`, n ? 'good' : 'warn');
  }

  // =================================================================
  // v0.14: Minigame & aktivitas baru
  // =================================================================
  /** Jalankan minigame layar; jeda jam & gerak selama main. */
  overlay(fn, after) {
    const g = this.g;
    g.state = 'exploreModal'; this.hero.setAnim('idle');
    fn(g, (res) => after(res));
  }
  result(title, msg, good = true) {
    if (this.g.sfx) good ? this.g.sfx.achieve() : this.g.sfx.bad();   // v0.19: jingle hasil minigame
    if (good) { this.hero.setAnim('happy'); setTimeout(() => this.active && this.hero.setAnim('idle'), 1400); }
    this.econ.save();
    this.modal(`<h2>${title}</h2><p class="lead">${msg}</p>`, [{ label: 'Oke', cls: 'primary' }]);
  }

  // 🤸 kamar
  playSenam() {
    this.overlay(senamPagi, (r) => {
      const R = this.replay('senam');
      const before = this.econ.energy;
      this.econ.energy = Math.min(DAY.energyMax + 20, this.econ.energy + Math.round(r.energy * R.mult));
      this.passHours(0.25);
      const got = Math.round(this.econ.energy - before);
      this.result(r.hits >= r.total * 0.7 ? '💪 Badan Seger!' : '😅 Lumayan Keringetan', `${r.hits}/${r.total} gerakan pas. Tenaga <b>+${got} ⚡</b>${this.econ.energy > DAY.energyMax ? ' (bonus melebihi batas!)' : ''}.${this.replayNote(R)}`, r.hits >= 5);
    });
  }
  playRapikan() {
    const A = ACTIVITY.rapikan;
    this.overlay(rapikanKamar, (r) => {
      const R = this.replay('rapikan'); this.passHours(0.3);
      const ok = r.placed >= r.total;
      if (ok) { this.econ.energy = Math.min(DAY.energyMax, this.econ.energy + Math.round(A.energy * R.mult)); if (R.first) this.addBuff(A.buff); }
      this.result(ok ? '✨ Kamar Kinclong!' : '🧺 Masih Berantakan', ok
        ? `Semua barang rapi${r.wrong ? ` (salah taruh ${r.wrong}×)` : ''}. Pikiran fresh: tenaga <b>+${Math.round(A.energy * R.mult)} ⚡</b>${R.first ? ` & semangat jualan (pelanggan malam <b>+${Math.round(A.buff * 100)}%</b>)` : ''}.${this.replayNote(R)}`
        : `${r.placed}/${r.total} barang dirapikan. Coba lagi lebih cepat!`, ok);
    });
  }
  playTelur() {
    const A = ACTIVITY.telur;
    if (!this.needEnergy(A.energy)) return;
    this.overlay(tangkapTelur, (r) => {
      const R = this.replay('telur'); this.useEnergy(A.energy); this.passHours(0.4);
      const eggs = Math.floor(Math.min(A.maxEgg, Math.floor(r.caught / 2)) * R.mult), cash = Math.round(r.caught * A.perEgg * R.mult / 100) * 100;
      if (eggs) this.econ.stock.telur = (this.econ.stock.telur || 0) + eggs;
      if (cash) { this.econ.earn(cash, 0); this.g.sfx.cash(); }
      this.result(r.caught >= 15 ? '🥚 Jago Nangkep!' : '🥚 Lumayan', `Menangkap <b>${r.caught}</b> telur${r.bad ? ` (kena busuk/batu ${r.bad}×)` : ''}. Pak Darto kasih upah <b>${rp(cash)}</b>${eggs ? ` + <b>${eggs} 🥚</b> masuk stok` : ''}.${this.replayNote(R)}`, r.caught >= 8);
    });
  }
  // ⚖️ pasar — bantu Mbok Yem menimbang (v0.27)
  playTimbang() {
    const A = ACTIVITY.timbang;
    if (!this.needEnergy(A.energy)) return;
    this.overlay(timbangPas, (r) => {
      const R = this.replay('timbang'); this.useEnergy(A.energy); this.passHours(0.4);
      const cash = Math.round((r.perfect * A.perPerfect + r.good * A.perGood) * R.mult / 100) * 100;
      if (cash) { this.econ.earn(cash, 0); this.g.sfx.cash(); }
      const ok = r.perfect + r.good >= 4;
      if (ok && !this.flags.diskonPasar) this.flags.diskonPasar = true;
      if (ok && R.first) this.addBuff(A.buff);
      this.result(r.perfect >= 5 ? '⚖️ Timbangan Emas!' : ok ? '⚖️ Mantap, Pas!' : '⚖️ Masih Meleset',
        porImg('por_mbokyem') + `<b>${r.perfect}</b> pas tepat, <b>${r.good}</b> hampir pas${r.miss ? `, ${r.miss} meleset` : ''}. Mbok Yem kasih upah <b>${rp(cash)}</b>${ok ? ` & <b>diskon ${Math.round(A.diskon * 100)}%</b> belanja di semua lapak hari ini` : ''}.${this.replayNote(R)}`, ok);
    });
  }

  // 🪑 nongkrong di pangkalan ojek / pos kamling (v0.27)
  startSit(id) {
    const S = SIT_SPOTS[id]; if (!S) return;
    const h = this.hero;
    this.sit = { id, t: 0, n: 0, S };
    h.group.position.set(S.x, S.lift || 0, S.z);
    this.vel && (this.vel.x = this.vel.z = 0);
    h.setMoveYaw(null); h.face(S.yaw); h.setAnim('sit');
    this.g.sfx.pop();
    const first = !(this.flags.nongkrong || (this.flags.nongkrong = {}))[id];
    this.flags.nongkrong[id] = true;
    if (first) this.addBuff(ACTIVITY.nongkrong.buff);
    this.g.ui.toast(`${S.icon} Duduk santai di ${S.name}… waktu berjalan lebih cepat, tenaga pulih.${first ? ` Kabar warungmu ikut tersebar: pelanggan malam +${Math.round(ACTIVITY.nongkrong.buff * 100)}%` : ''}`, 'good');
    this.sitLines = this.nongkrongLines(id);
  }
  nongkrongLines(id) {
    const g = this.g, L = [];
    if (id === 'pangkalan') {
      const wx = { cerah: 'Kata BMKG nanti malam cerah, rame yang nongkrong!', gerimis: 'Nanti malam katanya gerimis. Siapin kuah banyak!', deras: 'Awas, nanti malam hujan deras. Mending punya terpal.' };
      L.push(['🛵 Bang Ucok', wx[g.forcedWeather] || wx.cerah]);
      const cu = g.critic.daysUntil(), nu = g.nobar.daysUntil();
      if (cu <= 2) L.push(['🛵 Bang Jago', cu === 0 ? 'Kritikus kuliner galak mampir malam ini. Mie harus Al Dente!' : `Kritikus kuliner bakal muncul ${cu} hari lagi.`]);
      if (nu <= 1) L.push(['🛵 Bang Ucok', nu === 0 ? 'Malam ini nobar Timnas! Warung pasti penuh.' : 'Besok nobar Timnas, siapin TV!']);
      L.push(['🛵 Bang Jago', 'Orderan lagi sepi, mending mangkal sambil ngopi.'], ['🛵 Bang Ucok', 'Aplikasi bagi-bagi bonus, pas saya buka udah habis. 😅'],
        ['🛵 Bang Jago', 'Mie dok-dok di warungmu paling mantap!'], ['🛵 Bang Ucok', 'Motor saya mogok terus, kayak semangat saya tiap Senin.'],
        ['🛵 Bang Jago', 'Kalau mau ngojek, ambil orderan di saya ya. Cepet sampai, bayaran lumayan.']);
    } else {
      const R = g.rival && g.rival.st, k = R ? R.next - this.econ.day : 99;
      if (g.rival && g.rival.active) L.push(['🧓 Pak Darto', 'Warung Mas Bro lagi buka di sebelahmu. Layani yang cepat, warga pasti balik ke kamu!']);
      else if (k > 0 && k <= 3) L.push(['🧓 Pak Darto', `Katanya ada yang mau buka warung baru dekat situ ${k} hari lagi…`]);
      const s = g.seasons && g.seasons.cur; if (s) L.push(['👨 Pak Bejo', `${s.icon} ${s.name}: ${s.desc}`]);
      L.push(['🧓 Pak Darto', 'Malam Jumat jadwal ronda saya. Mampir bawain kopi ya!'], ['👨 Pak Bejo', 'Kemarin ada kucing nyolong ikan asin, satu RT heboh.'],
        ['🧓 Pak Darto', 'Warga sini suka mie kuah pakai telor. Jangan lupa stok telor!'], ['👨 Pak Bejo', 'Kentongan ini umurnya lebih tua dari saya. 😄'],
        ['🧓 Pak Darto', 'Kalau listrik padam, warungmu tetap rame asal ada lampu cadangan.']);
    }
    return L;
  }
  updateSit(dt) {
    const s = this.sit, A = ACTIVITY.nongkrong;
    if (this.clock.hour >= DAY.endHour - 0.4) { this.standUp(); return; }
    s.t += dt;
    if (s.t >= A.tick) {
      s.t = 0;
      this.passHours(A.hours);
      const gained = this.flags.nongkrongGain || 0;
      if (gained < A.maxGain && this.econ.energy < DAY.energyMax) {
        const e = Math.min(A.energy, A.maxGain - gained, DAY.energyMax - this.econ.energy);
        this.econ.energy += e; this.flags.nongkrongGain = gained + e;
      }
      const L = this.sitLines[s.n++ % this.sitLines.length];
      this.g.ui.toast(`${porFor(L[0])}<b>${L[0]}:</b> ${L[1]}`, 'html talk');
    }
  }
  standUp() {
    const s = this.sit; if (!s) return;
    this.sit = null;
    const h = this.hero; h.group.position.set(s.S.standX, 0, s.S.standZ); h.setAnim('idle');
    this.g.ui.toast('🚶 Lanjut jalan-jalan!');
  }

  drinkWater() {
    this.flags.minum = true;
    this.econ.energy = Math.min(DAY.energyMax, this.econ.energy + ACTIVITY.minum.energy);
    this.g.sfx.pop(); this.g.ui.toast(`💧 Glek glek… segar! +${ACTIVITY.minum.energy} ⚡`, 'good');
  }
  checkPhone() {
    const g = this.g, w = WEATHER.types ? (WEATHER.types[g.forcedWeather] || {}) : {};
    const low = g.stock.items().filter(([id]) => g.stock.count(id) <= STOCK.lowWarn).map(([, it]) => it.icon + ' ' + it.name);
    const done = Object.entries({ senam: '🤸', rapikan: '🧹', telur: '🥚', ayam: '🐔', cuci: '🧽', nenek: '👵', layangan: '🪁', penalti: '⚽', brosur: '📄' }).map(([k, ic]) => `${ic}${this.flags[k] ? '✅' : '⬜'}`).join(' ');
    this.modal(`<h2>📱 HP Juragan</h2>
      <div class="newsItem">🌦️ Prakiraan malam ini: <b>${w.icon || ''} ${w.label || g.forcedWeather}</b></div>
      <div class="newsItem ${low.length ? 'bad' : ''}">📦 Stok: ${g.stock.items().map(([id, it]) => `${it.icon}${g.stock.count(id)}`).join(' ')}${low.length ? `<br><b>Menipis: ${low.join(', ')}</b> → belanja di 🧺 Pasar` : ''}</div>
      <div class="newsItem">🎮 Minigame hari ini: ${done}</div>
      <div class="newsItem">💰 Saldo ${rp(this.econ.money)} · ★ ${this.econ.rating.toFixed(1)}</div>`, [{ label: 'Tutup HP', cls: 'primary' }]);
  }

  // 🧽 pangkalan ojek
  playCuci() {
    if (!this.needEnergy(ACTIVITY.cuci.energy)) return;
    this.overlay(cuciMotor, (r) => {
      const R = this.replay('cuci'); this.useEnergy(ACTIVITY.cuci.energy); this.passHours(0.5);
      const pay = Math.round(ACTIVITY.cuci.maxPay * r.clean * R.mult / 500) * 500;
      if (pay) { this.econ.earn(pay, 0); this.g.sfx.cash(); }
      this.result(r.clean >= 0.95 ? '✨ Kinclong!' : r.clean >= 0.5 ? '🧽 Lumayan bersih' : '😬 Masih belepotan', `Motor bersih ${Math.round(r.clean * 100)}%. Abang ojek bayar <b>${rp(pay)}</b>.${this.replayNote(R)}`, r.clean >= 0.5);
    });
  }

  // 🪁 taman
  playLayangan() {
    if (!this.needEnergy(ACTIVITY.layangan.energy)) return;
    const A = ACTIVITY.layangan;
    this.overlay(aduLayangan, (r) => {
      const R = this.replay('layangan'); this.useEnergy(A.energy); this.passHours(0.5);
      const prize = Math.round(A.prize * R.mult / 500) * 500;
      if (r.win) { this.econ.earn(prize, 0); if (R.first) this.addBuff(A.buff); this.g.sfx.cash(); }
      this.result(r.win ? '🪁 Juara Adu Layangan!' : '🧵 Kalah Adu…', r.win
        ? `${r.cuts} layangan lawan putus! Hadiah taruhan ${rp(prize)}${R.first ? ` & warung jadi omongan: pelanggan malam ini <b>+${Math.round(A.buff * 100)}%</b>` : ''}.${this.replayNote(R)}`
        : `Baru ${r.cuts}/${A.need} layangan lawan yang putus. Ayo coba lagi!`, r.win);
    });
  }

  // 🥊 taman — tinju kampung di sasana (v0.21, latihan tanding gaya kartun)
  playTinju() {
    const A = ACTIVITY.tinju;
    if (!this.needEnergy(A.energy)) return;
    this.overlay(tinjuKampung, (r) => {
      const R = this.replay('tinju'); this.useEnergy(A.energy); this.passHours(0.5);
      const prize = Math.round(A.prize * R.mult / 500) * 500;
      if (r.win) { this.econ.earn(prize, 0); if (R.first) this.addBuff(A.buff); this.g.sfx.cash(); }
      this.result(r.ko ? '🥊 K.O.! Juara Sasana!' : r.win ? '🏆 Menang Angka!' : '😅 Kalah Latihan', '<img class="porIc" src="assets/ui/por_pelatih.png" alt="">' + (r.win
        ? `${r.hits} pukulan masuk, ${r.dodges} hindaran jitu. Bang Kumis salut: hadiah ${rp(prize)}${R.first ? ` & warga ramai cerita — pelanggan malam <b>+${Math.round(A.buff * 100)}%</b>` : ''}.${this.replayNote(R)}`
        : `Tenagamu tinggal ${r.me}. Tips: tunggu tanda ❗, hindar ke arah <b>berlawanan</b>, lalu pukul saat lawan pusing ⭐.`), r.win);
    });
  }

  // 🎣 empang Pak Haji (dekat pangkalan) — v0.22
  playMancing() {
    const A = ACTIVITY.mancing;
    if (!this.needEnergy(A.energy)) return;
    this.overlay(mancing, (r) => {
      const R = this.replay('mancing'); this.useEnergy(A.energy); this.passHours(0.6);
      const cash = Math.round(r.value * R.mult / 500) * 500;
      if (cash) { this.econ.earn(cash, 0); this.g.sfx.cash(); }
      if (r.fish >= 3 && R.first) this.addBuff(A.buff);
      this.result(r.fish ? `🎣 Dapat ${r.fish} Ekor!` : '🎣 Belum Rezeki…', r.fish
        ? `Tangkapan terbaik: <b>${r.best}</b>${r.junk ? ` (plus ${r.junk} sepatu bot 🥾)` : ''}. Dijual ke Pak Haji <b>${rp(cash)}</b>.${r.fish >= 3 && R.first ? ` Warga ngobrolin hasil pancinganmu — pelanggan malam <b>+${Math.round(A.buff * 100)}%</b>.` : ''}${this.replayNote(R)}`
        : 'Tips: tap begitu pelampung tenggelam ❗, lalu tahan-lepas supaya jarum tetap di zona hijau.', r.fish > 0);
    });
  }

  // 🥭 pohon mangga halaman kos — v0.22
  playMangga() {
    const A = ACTIVITY.mangga;
    if (!this.needEnergy(A.energy)) return;
    this.overlay(petikMangga, (r) => {
      const R = this.replay('mangga'); this.useEnergy(A.energy); this.passHours(0.4);
      const cash = Math.round(r.picked * A.price * R.mult / 500) * 500;
      if (cash) { this.econ.earn(cash, 0); this.g.sfx.cash(); }
      if (r.picked >= 5) this.econ.energy = Math.min(DAY.energyMax, this.econ.energy + Math.round(A.energy_gain * R.mult));
      this.result(r.picked >= 5 ? '🥭 Panen Mangga!' : '🥭 Dapat Sedikit', `${r.picked} mangga matang${r.unripe ? `, ${r.unripe} kepetik mentah` : ''}${r.stung ? `, ${r.stung}× disengat tawon 🐝` : ''}. Ibu kos beli <b>${rp(cash)}</b>${r.picked >= 5 ? ` & kasih sepotong — tenaga <b>+${Math.round(A.energy_gain * R.mult)} ⚡</b>` : ''}.${this.replayNote(R)}`, r.picked >= 5);
    });
  }

  // 🛵 pangkalan — sewa motor buat keliling bebas (v0.21, pengganti "rebut motor")
  rentMotor() {
    const A = ACTIVITY.sewa;
    this.modal(`<h2>🛵 Sewa Motor</h2><p class="lead">Keliling kota bebas pakai motor Bang Jago selama <b>${A.minutes} detik</b>, tembus semua area tanpa pindah peta. Biaya <b>${rp(A.price)}</b>. Hati-hati, nabrak = jatuh & motor dikembalikan.</p>`, [
      { label: `Sewa ${rp(A.price)}`, cls: 'primary', onClick: () => {
        this.g.ui.closeModal(); this.resume();
        if (this.econ.money < A.price) { this.g.ui.toast('Uangnya kurang 😅', 'warn'); return; }
        this.econ.spend(A.price);
        const h = this.hero;
        this.motor.visible = true; h.setAnim('ride'); h.lift = 0.3;
        this.ride = { free: true, t: A.minutes, limit: A.minutes, d: { name: 'keliling', x: 0, z: 0 } };
        this.jago.c.setEmote('happy');
        this.g.sfx.fwoosh && this.g.sfx.fwoosh();
        this.g.ui.toast('🛵 Motor siap! Tekan aksi untuk turun & kembalikan', 'good');
      } },
      { label: 'Nanti', onClick: () => { this.g.ui.closeModal(); this.resume(); } },
    ]);
  }

  // 🐔 pasar — kejar ayam di peta 3D
  startAyam() {
    const A = ACTIVITY.ayam;
    if (!this.needEnergy(A.energy)) return;
    this.modal(`<h2>🐔 Ayam Bu Sri Lepas!</h2><p class="lead">Ayamnya kabur keliling pasar. Kejar & tangkap dalam <b>${A.time} detik</b>! Hadiah ${rp(A.cash)} + ${A.telur} 🥚 telur.</p>
      <p class="hint2">Tips: giring ayam ke pojok atau ke dekat lapak supaya tidak bisa kabur.</p>`, [
      { label: 'Kejar! 🏃', cls: 'primary', onClick: () => {
        this.g.ui.closeModal(); this.useEnergy(A.energy);
        const c = this.chicken, P = TOWN.pasar;
        c.position.set(P.x + (Math.random() - 0.5) * 8, 0, -1 + Math.random() * 2.5); c.visible = true;
        this.ayam = { t: A.time, hop: 0, peck: 0, dir: Math.random() * 6.28 };
        this.resume();
      } },
      { label: 'Nanti' },
    ]);
  }
  updateAyam(dt) {
    const a = this.ayam, c = this.chicken, A = ACTIVITY.ayam, p = this.hero.group.position, P = TOWN.pasar;
    a.t -= dt;
    const dx = c.position.x - p.x, dz = c.position.z - p.z, d = Math.hypot(dx, dz);
    if (d < 0.75) return this.stopAyam(true);
    if (a.t <= 0) return this.stopAyam(false);
    let sp = 0;
    if (a.peck > 0) a.peck -= dt;
    else if (d < 4.2) { a.dir = Math.atan2(dz, dx) + (Math.random() - 0.5) * 1.4 * dt * 10; sp = A.flee; if (Math.random() < dt * 0.35) a.peck = 0.6; }
    else if (Math.random() < dt * 0.8) a.dir += (Math.random() - 0.5) * 2;
    else sp = 0.8;
    if (sp > 0) {
      const nx = c.position.x + Math.cos(a.dir) * sp * dt, nz = c.position.z + Math.sin(a.dir) * sp * dt;
      const inPasar = nx > P.x - 7.6 && nx < P.x + 7.6 && nz > -4.2 && nz < 3.4;
      const hit = this.obstacles.some(o => nx > o.x0 - 0.2 && nx < o.x1 + 0.2 && nz > o.z0 - 0.2 && nz < o.z1 + 0.2);
      if (inPasar && !hit) { c.position.x = nx; c.position.z = nz; }
      else a.dir += Math.PI * (0.5 + Math.random());          // mentok: belok
      c.rotation.y = -a.dir;
    }
    a.hop += dt * (sp > 0 ? 16 : 3);
    c.position.y = sp > 0 ? Math.abs(Math.sin(a.hop)) * 0.18 : 0;
    c.rotation.z = a.peck > 0 ? -0.5 * Math.abs(Math.sin(a.hop * 3)) : 0;
    if (Math.random() < dt * 0.5) this.g.sfx.tone && this.g.sfx.tone(900 + Math.random() * 300, 0.08, { type: 'square', vol: 0.04 });
  }
  stopAyam(won) {
    const A = ACTIVITY.ayam;
    this.ayam = null; this.chicken.visible = false;
    const R = this.replay('ayam');   // v0.22: bisa diulang (ayamnya kabur lagi 😄)
    this.passHours(0.4);
    if (won) {
      const cash = Math.round(A.cash * R.mult / 500) * 500, telur = Math.max(1, Math.round(A.telur * R.mult));
      this.econ.earn(cash, 0);
      this.econ.stock.telur = (this.econ.stock.telur || 0) + telur;
      this.g.sfx.cash(); haptic('perfect');
      this.result('🐔 Ketangkep!', `Bu Sri girang: "Makasih, Mas!" Hadiah <b>${rp(cash)}</b> + <b>${telur} 🥚</b> masuk stok.${this.replayNote(R)}`);
    } else { this.g.sfx.bad(); this.result('🐔 Ayamnya kabur…', 'Ayam ngumpet di kolong lapak. Coba kejar lagi!', false); }
  }

  // 👵 depan warung — antar nenek menyeberang di antara lalu-lintas
  get nenekWaiting() { return !this.flags.nenek && !this.escort && !this.inRoom && this.clock.hour >= this.nenekAt.hour && this.clock.hour < ACTIVITY.nenek.to; }
  startEscort() {
    this.modal(`<h2>👵 Nenek Mau Nyebrang</h2>${porImg('por_nenek')}<p class="lead">"Nak, tolong seberangkan nenek ya… matanya sudah rabun." Jalan pelan ke <b>trotoar seberang</b>, nenek mengikuti di belakangmu. Awas kendaraan!</p>`, [
      { label: 'Ayo, Nek 🤝', cls: 'primary', onClick: () => {
        this.g.ui.closeModal();
        this.escort = { goalZ: 11.05 };
        this.nenek.setAnim('walk'); this.nenek.setEmote('love');
        if (this.g.traffic) this.g.traffic.peds = [this.nenek.group.position];
        this.beacon.position.set(this.nenekAt.x, 0, 11.6); this.beacon.visible = true; this.beaconLabel.visible = false;
        this.resume();
      } },
      { label: 'Nanti' },
    ]);
  }
  updateNenek(dt) {
    const n = this.nenek, np = n.group.position, h = this.clock.hour;
    const show = !this.inRoom && (this.escort || this.nenekWaiting || this.nenekLeaving);
    n.group.visible = !!show;
    if (!show) return;
    if (this.nenekWaiting) {
      np.set(this.nenekAt.x, 0, this.nenekAt.z); n.face(0.25); n.setAnim('idle');
      if (!n.emoteKind) n.setEmote('wait');
    } else if (this.escort) {
      const p = this.hero.group.position, e = this.escort;
      if (!e.final && p.z >= 10.7 && Math.hypot(p.x - np.x, p.z - np.z) < 2.2) e.final = true;   // pemain sudah di seberang
      const tx = e.final ? p.x - 0.7 : p.x, tz = e.final ? e.goalZ + 0.25 : p.z;
      const dx = tx - np.x, dz = tz - np.z, d = Math.hypot(dx, dz), keep = e.final ? 0.05 : 0.85;
      if (d > keep) { const s = Math.min(d - keep, (e.final ? 1.6 : 3.0) * dt); np.x += dx / d * s; np.z += dz / d * s; n.setAnim('walk'); } else n.setAnim('idle');
      if (e.final && np.z >= e.goalZ) this.finishEscort(true);
    } else if (this.nenekLeaving) {
      np.z += 0.9 * dt; n.setAnim('walk');
      if (np.z > 14.2) { this.nenekLeaving = false; n.group.visible = false; }
    }
    if (Math.hypot(np.x - this.hero.group.position.x, np.z - this.hero.group.position.z) < 30) n.update(dt);
  }
  finishEscort(ok) {
    const A = ACTIVITY.nenek, g = this.g;
    this.escort = null; this.flags.nenek = true; this.beacon.visible = false; this.beaconLabel.visible = true;
    if (g.traffic) g.traffic.peds = [];
    this.nenekLeaving = true; this.nenek.face(0);
    if (ok) {
      this.econ.earn(A.cash, 0); this.econ.rating = Math.min(5, this.econ.rating + A.rating); this.addBuff(A.buff);
      this.nenek.setEmote('love'); g.sfx.cash(); haptic('perfect');
      this.result('👵 Makasih, Nak!', `${porImg('por_nenek')}"Semoga warungnya laris!" Nenek kasih uang jajan <b>${rp(A.cash)}</b>. Rating +${A.rating} & cerita kebaikanmu menyebar: pelanggan malam ini <b>+${Math.round(A.buff * 100)}%</b>.`);
    } else {
      this.nenek.setEmote('angry');
      g.ui.toast('👵 "Aduh nak, hati-hati!" Nenek nyebrang sendiri…', 'warn');
    }
  }

  // 🍜 bakso keliling
  buyBakso(v) {
    const A = ACTIVITY.bakso, g = this.g;
    v.stopT = Math.max(v.stopT, 5);
    if (this.econ.money < A.price) return g.ui.toast('Uang kurang buat beli bakso 😢', 'warn');
    this.modal(`<h2>🍜 Bakso Keliling</h2><p class="lead">Ting ting! Semangkuk bakso urat panas ${rp(A.price)}. Tenaga <b>+${A.energy} ⚡</b>.</p>`, [
      { label: `Beli (${rp(A.price)})`, cls: 'primary', onClick: () => {
        g.ui.closeModal(); this.econ.spend(A.price);
        this.econ.energy = Math.min(DAY.energyMax, this.econ.energy + A.energy);
        this.hero.setEmote('yum'); setTimeout(() => this.active && this.hero.setEmote(null), 1600);
        g.sfx.cash(); g.ui.toast(`🍜 Slurrp! +${A.energy} ⚡`, 'good'); this.passHours(0.25); this.resume();
      } },
      { label: 'Nggak dulu' },
    ]);
  }

  // 🎯 panduan hari pertama: tanda kuning ke tujuan
}
