// =====================================================================
// events.js — "Chaos & Komedi Lokal": gangguan acak selama shift.
//   • Gas 3 kg habis   → kompor mati, mini-game putar regulator
//   • Pengamen jalanan → kenyamanan turun, pelanggan cepat kesal
//   • VIRAL            → dipicu Food Vlogger puas, pelanggan 2x lipat
// =====================================================================
import { CharacterSprite, lookFor } from './characters.js';
import { EVENTS, LAYOUT, NIGHT, UNLOCK } from './config.js';
import { rp } from './economy.js';

export class EventManager {
  constructor(game) {
    this.g = game;
    this.pengamen = null;
    this.reset();
  }

  reset() {
    this.timer = EVENTS.firstDelay;
    this.gasCount = 0;   // v0.35: gas habis maks EVENTS.gasMaxPerNight kali semalam
    this.comfort = 1;     // 0..1, kenyamanan pelanggan
    this.viral = 0;       // sisa detik status VIRAL
    if (this.pengamen) this.removePengamen();
    this.g.ui.hideEventCard();
  }

  /** Pengali kecepatan datangnya pelanggan. */
  get spawnMult() { return this.viral > 0 ? EVENTS.viralSpawnMult : 1; }
  /** Pengali habisnya kesabaran (makin tidak nyaman, makin cepat kesal). */
  get drainMult() { return 1 + (1 - this.comfort) * 1.2; }

  update(dt) {
    const g = this.g;

    // ----- VIRAL -----
    if (this.viral > 0) this.viral = Math.max(0, this.viral - dt);

    // ----- Kenyamanan -----
    if (this.pengamen && this.pengamen.state === 'play') this.comfort = Math.max(0.2, this.comfort - EVENTS.comfortDrop * dt);
    else this.comfort = Math.min(1, this.comfort + EVENTS.comfortRecover * dt);

    // ----- Pengamen -----
    if (this.pengamen) this.updatePengamen(dt);

    // ----- Penjadwal event acak -----
    if (g.state !== 'playing' || g.econ.day < UNLOCK.events) return;
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = EVENTS.minGap + Math.random() * (EVENTS.maxGap - EVENTS.minGap);
      const busy = g.customers.list.filter(c => c.state === 'waiting').length;
      const options = [];
      const n = g.night, h = g.clock.hour;
      const cardFree = !this.pengamen && !n.busy;          // kartu event hanya satu
      // v0.35: dulu bobot 2 saat ramai & tanpa batas → 5–6× semalam (±Rp110rb). Sekarang bobot tetap, maks 2×/malam.
      if (!g.kitchen.gasOut && (this.gasCount || 0) < EVENTS.gasMaxPerNight && busy < 4) options.push(['gas', 0.8]);
      if (cardFree) options.push(['pengamen', 1]);
      // v0.9: kejadian malam baru (maks sekali per malam)
      if (cardFree && !n.blackoutToday && h >= 19.5 && h < 26) options.push(['mati', 0.7]);
      if (cardFree && !n.raziaToday && g.econ.day >= NIGHT.raziaFromDay && h >= 20 && h < 25.5) options.push(['razia', 0.6]);
      let r = Math.random() * options.reduce((t, o) => t + o[1], 0);
      for (const [id, w] of options) {
        r -= w;
        if (r > 0) continue;
        if (id === 'gas') this.triggerGas();
        else if (id === 'pengamen') this.triggerPengamen();
        else if (id === 'mati') n.triggerBlackout();
        else n.triggerRazia();
        break;
      }
    }
  }

  // =================================================================
  // GAS HABIS
  // =================================================================
  triggerGas() {
    const g = this.g;
    this.gasCount = (this.gasCount || 0) + 1;
    g.kitchen.killGas();
    g.ui.toast('⛽ Gas 3 kg habis! Kompor mati', 'warn');
    g.sfx.alarm();
  }

  // =================================================================
  // PENGAMEN
  // =================================================================
  triggerPengamen() {
    const g = this.g;
    // satu sprite pengamen dipakai ulang setiap kali muncul (object pooling)
    if (!this.pengamenChar) this.pengamenChar = new CharacterSprite(lookFor('pengamen'), g.shadowTex);
    else this.pengamenChar.reset(lookFor('pengamen'));
    const char = this.pengamenChar;
    const fromLeft = Math.random() < 0.5;
    const start = fromLeft ? LAYOUT.spawnLeft : LAYOUT.spawnRight;
    char.group.position.set(start.x, 0, start.z);
    g.scene.add(char.group);
    this.pengamen = {
      char, state: 'arrive', stay: EVENTS.pengamenStay, strumT: 0, chord: 0,
      path: [{ x: 0.9, z: 4.25 }], exitX: start.x, // ngamen di tepi jalan depan warung
    };
    g.ui.showEventCard(
      `<b>🎸 Pengamen datang!</b><span>Nyanyinya fals, pelanggan jadi nggak betah.</span>`,
      [{ label: `Kasih ${rp(EVENTS.pengamenTip)}`, onClick: () => this.payPengamen() }]
    );
  }

  updatePengamen(dt) {
    const p = this.pengamen, ch = p.char;
    ch.update(dt);
    if (p.path.length) { // berjalan
      ch.setAnim('walk');
      const pos = ch.group.position, tgt = p.path[0];
      const dx = tgt.x - pos.x, dz = tgt.z - pos.z, d = Math.hypot(dx, dz), step = 2.4 * dt;
      if (d <= step) { pos.x = tgt.x; pos.z = tgt.z; p.path.shift(); }
      else { pos.x += dx / d * step; pos.z += dz / d * step; }
      if (!p.path.length) {
        if (p.state === 'arrive') { p.state = 'play'; ch.setAnim('play'); ch.setMood('happy'); }
        else if (p.state === 'leave') this.removePengamen();
      }
      return;
    }
    if (p.state === 'play') {
      // genjreng tiap ~0,55 detik
      p.strumT -= dt;
      if (p.strumT <= 0) { p.strumT = 0.55; this.g.sfx.strum(p.chord++); }
      p.stay -= dt;
      if (p.stay <= 0) this.sendAway('Ya udah deh…');
    }
  }

  payPengamen() {
    if (!this.pengamen || this.pengamen.state !== 'play') return;
    this.g.econ.spendOther('sawer', EVENTS.pengamenTip);
    this.g.econ.bump('sawer');
    this.g.sfx.cash();
    this.sendAway('Makasih, Bos! 🙏');
  }

  sendAway(text) {
    const p = this.pengamen, g = this.g;
    p.state = 'leave';
    p.char.setEmote(text.startsWith('Makasih') ? 'love' : 'wait');
    p.path = [{ x: p.exitX, z: 4.6 }];
    g.ui.floatAt(p.char.group.position.clone().setY(2.3), text, 'tip', g.camera, g.w, g.h);
    g.ui.hideEventCard();
  }

  removePengamen() {
    const p = this.pengamen;
    this.g.scene.remove(p.char.group); // tidak di-dispose: dipakai lagi nanti
    this.pengamen = null;
  }

  /** Apakah sprite hasil tap adalah pengamen? */
  isPengamen(sprite) { return this.pengamen && this.pengamen.char.sprite === sprite; }

  // =================================================================
  // VIRAL (dipicu dari Game saat Food Vlogger puas)
  // =================================================================
  startViral() {
    const g = this.g;
    this.viral = EVENTS.viralDuration;
    g.econ.stats.viral++;
    g.econ.bump('viral');
    g.customers.spawnTimer = Math.min(g.customers.spawnTimer, 0.8);
    g.sfx.viral();
  }
}
