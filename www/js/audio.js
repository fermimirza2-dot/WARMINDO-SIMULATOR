// =====================================================================
// audio.js — Musik, suasana, dan efek suara (Web Audio API).
// v0.39: efek memakai rekaman nyata dari satu paket (assets/audio/efek.json,
// dibuat scripts/pak-suara.py). Bila paket gagal dimuat, efek kembali ke
// nada sintetis lama, jadi game tidak pernah bisu.
// =====================================================================

export class SoundFX {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
    this.boil = null;      // node aktif untuk suara air mendidih
    this.noiseBuf = null;
  }

  /** Wajib dipanggil dari event sentuh/klik pertama (aturan autoplay browser). */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(this.ctx.destination);
    // Buffer white-noise 2 detik, dipakai ulang untuk mendidih & ambience
    const len = this.ctx.sampleRate * 2;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    if (this.rainLevel) this.setRain(this.rainLevel);
    this.loadPack();
    // v0.17.1: jalur musik & suasana (lewat master → ikut tombol suara)
    this.musicBus = this.ctx.createGain(); this.musicBus.gain.value = this.musicOn ? 1 : 0; this.musicBus.connect(this.master);
    if (this.wantScene) { const w = this.wantScene; this.wantScene = null; this.setScene(w); }
  }

  // ---------------- v0.39: paket efek nyata ----------------
  /** Muat paket sekali; efek pendek langsung didekode, suara panjang (loop) saat dipakai. */
  loadPack() {
    if (this.packP) return this.packP;
    this.bank = {}; this.bankN = 0;
    this.packP = (async () => {
      if (window.__noSfxPack) return false;
      try {
        const r = await fetch('assets/audio/efek.json'); if (!r.ok) return false;
        this.pack = await r.json();
        const LOOP = ['rebus', 'obrolan', 'jangkrik', 'hujan'];
        await Promise.all(Object.keys(this.pack).filter(n => !LOOP.includes(n)).map(n => this.unpack(n)));
        this.unpack('rebus');
        if (this.rainLevel) this.setRain(this.rainLevel);
        return true;
      } catch (e) { return false; }
    })();
    return this.packP;
  }
  unpack(name) {
    this.unp = this.unp || {};
    if (this.unp[name]) return this.unp[name];
    return (this.unp[name] = (async () => {
      const b64 = this.pack && this.pack[name]; if (!b64) return null;
      const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      delete this.pack[name];                       // teks base64 tak perlu disimpan lagi
      try { const b = await new Promise((res, rej) => this.ctx.decodeAudioData(u.buffer, res, rej)); this.bank[name] = b; return b; } catch (e) { return null; }
    })());
  }
  /** Putar rekaman; false bila belum ada → pemanggil memakai nada sintetis. `vary` = variasi nada agar tak monoton. */
  play(name, vol = 0.6, { delay = 0, rate = 1, vary = 0.05 } = {}) {
    if (!this.ok) return true;                       // suara mati: tak perlu nada pengganti
    const b = this.bank && this.bank[name]; if (!b) return false;
    const t = this.ctx.currentTime, L = this.lastPlay || (this.lastPlay = {});
    if (!delay && L[name] && t - L[name] < 0.035) return true;   // cegah tumpukan suara sama
    L[name] = t; this.bankN++;
    const src = this.ctx.createBufferSource(); src.buffer = b; src.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary);
    const g = this.ctx.createGain(); g.gain.value = vol; src.connect(g).connect(this.master); src.start(t + delay);
    return true;
  }

  // ---------------- v0.17.1: Musik latar & suasana kota ----------------
  get musicOn() { try { return localStorage.getItem('warmindo-music') !== '0'; } catch (e) { return true; } }
  setMusic(on) {
    try { localStorage.setItem('warmindo-music', on ? '1' : '0'); } catch (e) { /* abaikan */ }
    if (this.musicBus) this.musicBus.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.2);
  }
  /** Muat file OGG (fallback .ogg.json base64 untuk host yang tak menyajikan .ogg). */
  async loadTrack(name) {
    this.tracks = this.tracks || {};
    if (this.tracks[name]) return this.tracks[name];
    const p = (async () => {
      let buf = null;
      if (name.startsWith('efek:')) { await this.loadPack(); return this.unpack(name.slice(5)); }
      try { const r = await fetch(`assets/audio/${name}.ogg`); if (r.ok) buf = await r.arrayBuffer(); } catch (e) { /* coba cadangan */ }
      if (!buf) {
        try {
          const r = await fetch(`assets/audio/${name}.ogg.json`); const j = await r.json();
          const bin = atob(j.b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); buf = u.buffer;
        } catch (e) { return null; }
      }
      try { return await new Promise((res, rej) => this.ctx.decodeAudioData(buf, res, rej)); } catch (e) { return null; }
    })();
    this.tracks[name] = p;
    return p;
  }
  /** Lapisan audio (music / amb) dengan crossfade. */
  async playLayer(layer, name, vol) {
    this.layers = this.layers || {};
    const cur = this.layers[layer];
    if (cur && cur.name === name) return;
    const t = this.ctx.currentTime;
    if (cur && cur.gain) { cur.gain.gain.setTargetAtTime(0, t, 0.6); const s = cur.src; setTimeout(() => { try { s && s.stop(); } catch (e) { /* abaikan */ } }, 3000); }
    this.layers[layer] = { name, gain: null, src: null };
    if (!name) return;
    const buf = await this.loadTrack(name);
    if (!buf || this.layers[layer].name !== name) return;
    const g = this.ctx.createGain(); g.gain.value = 0; g.connect(this.musicBus);
    const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.connect(g); src.start();
    g.gain.setTargetAtTime(vol, this.ctx.currentTime, 0.8);
    Object.assign(this.layers[layer], { gain: g, src });
  }
  /** 'siang' (jelajah) · 'malam' (warung/menu). */
  setScene(key) {
    if (!this.ctx || !this.musicBus) { this.wantScene = key; return; }
    if (this.scene === key) return;
    this.scene = key;
    // v0.20: 7 suasana musik (berganti dengan crossfade)
    const S = {
      siang: ['siang', 0.34, 'kota', 0.5],
      pasar: ['pasar', 0.32, 'kota', 0.35],
      hujan: ['hujan', 0.36, null, 0],
      malam: ['malam', 0.3, 'efek:jangkrik', 0.22],
      ramai: ['ramai', 0.3, 'efek:obrolan', 0.5],
      minigame: ['minigame', 0.28, null, 0],
    }[key] || ['malam', 0.3, 'efek:jangkrik', 0.22];
    this.playLayer('music', S[0], S[1]); this.playLayer('amb', S[2], S[3]);
  }

  /** Aplikasi ke background: hentikan seluruh audio (hemat baterai). */
  suspend() {
    this.stopBoil();
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend();
  }
  /** Kembali ke depan. */
  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  setEnabled(on) {
    this.enabled = on;
    if (this.master) this.master.gain.value = on ? 0.55 : 0;
  }

  get ok() { return this.ctx && this.enabled; }

  /** Nada pendek dengan envelope sederhana. */
  tone(freq, dur, { type = 'sine', vol = 0.3, delay = 0, slideTo = null } = {}) {
    if (!this.ok) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  // ---------- Efek siap pakai ----------
  /** v0.13: klakson lalu-lintas (vol 0..1 sesuai jarak). */
  honk(kind = 'mobil', vol = 1) {
    const v = Math.max(0.0002, vol);
    if ((kind === 'motor' || kind === 'mobil') && this.play(kind, 0.32 * v, { vary: 0.08 })) return;
    if (kind === 'motor') { this.tone(520, 0.12, { type: 'square', vol: 0.07 * v }); this.tone(520, 0.16, { type: 'square', vol: 0.07 * v, delay: 0.16 }); }
    else if (kind === 'sepeda') { this.tone(2350, 0.12, { vol: 0.09 * v }); this.tone(2350, 0.18, { vol: 0.09 * v, delay: 0.14 }); }
    else if (kind === 'bakso') this.ting(vol);
    else { this.tone(392, 0.32, { type: 'sawtooth', vol: 0.06 * v }); this.tone(494, 0.32, { type: 'sawtooth', vol: 0.05 * v }); }
  }
  /** Tabrakan ringan: gedebuk + rem. */
  crash() { if (this.play('tabrak', 0.8)) return;
    this.noiseBurst(0.18, 900, 0.35);
    this.tone(90, 0.25, { type: 'square', vol: 0.12, slideTo: 45 });
    this.tone(1400, 0.35, { type: 'sawtooth', vol: 0.03, slideTo: 900, delay: 0.02 });
  }
  /** "ting-ting-ting" mangkuk tukang bakso. */
  ting(vol = 1) { if (this.play('ting', 0.5 * vol, { vary: 0.02 })) return;
    const v = Math.max(0.0002, vol);
    for (let i = 0; i < 3; i++) this.tone(2637, 0.18, { type: 'triangle', vol: 0.07 * v, delay: i * 0.16 });
  }
  tap()     { this.tone(660, 0.06, { type: 'triangle', vol: 0.15 }); }
  bell()    { if (this.play('bel', 0.5, { vary: 0.02 })) return; // bel pelanggan datang: "ting-ting"
    this.tone(1318, 0.5, { vol: 0.22 });
    this.tone(2637, 0.3, { vol: 0.06 });
    this.tone(1568, 0.6, { vol: 0.18, delay: 0.14 });
  }
  cash()    { if (this.play('kasir', 0.7, { vary: 0.03 })) return; // "ka-ching"
    this.tone(1046, 0.08, { type: 'square', vol: 0.12 });
    this.tone(1568, 0.08, { type: 'square', vol: 0.12, delay: 0.07 });
    this.tone(2093, 0.35, { type: 'triangle', vol: 0.18, delay: 0.14 });
  }
  good()    { this.tone(523, 0.12, { vol: 0.2 }); this.tone(784, 0.25, { vol: 0.2, delay: 0.1 }); }
  bad()     { this.tone(220, 0.35, { type: 'sawtooth', vol: 0.12, slideTo: 140 }); }
  pop()     { this.tone(400, 0.12, { type: 'sine', vol: 0.2, slideTo: 900 }); }
  stir()    { if (this.play('aduk', 0.7, { vary: 0.12 })) return; this.tone(300 + Math.random() * 200, 0.07, { type: 'triangle', vol: 0.12 }); }
  angry()   { if (this.play('kesal', 0.6, { vary: 0.15 })) return; this.tone(180, 0.25, { type: 'square', vol: 0.08 }); this.tone(150, 0.3, { type: 'square', vol: 0.08, delay: 0.15 }); }

  // ---------- Efek untuk event & arketipe ----------
  /** Genjrengan gitar pengamen: arpeggio akor C-G-Am-F bergiliran. */
  strum(i) {
    const chords = [[262, 330, 392], [196, 247, 294], [220, 262, 330], [175, 220, 262]];
    chords[i % 4].forEach((f, k) => this.tone(f, 0.5, { type: 'triangle', vol: 0.07, delay: k * 0.03 }));
  }
  viral() { [523, 659, 784, 1046].forEach((f, k) => this.tone(f, 0.25, { type: 'square', vol: 0.08, delay: k * 0.09 })); }
  shutter() { this.noiseBurst(0.06, 4000, 0.25); }
  spooky() { this.tone(110, 1.2, { vol: 0.12, slideTo: 90 }); this.tone(116, 1.2, { vol: 0.08, slideTo: 95 }); }
  ratchet() { this.tone(900, 0.03, { type: 'square', vol: 0.08 }); this.tone(600, 0.04, { type: 'square', vol: 0.08, delay: 0.04 }); }
  hiss() { this.noiseBurst(0.6, 3000, 0.12); }
  fwoosh() { if (this.play('api', 1.2)) return; this.noiseBurst(0.35, 600, 0.3); this.tone(120, 0.3, { vol: 0.1, slideTo: 60 }); }
  /** Notifikasi HP pesanan online: "tring-tring" dua kali. */
  ring() { [0, 0.16, 0.5, 0.66].forEach(d => this.tone(1760, 0.1, { type: 'square', vol: 0.07, delay: d })); }
  alarm() { this.tone(880, 0.12, { type: 'square', vol: 0.08 }); this.tone(660, 0.12, { type: 'square', vol: 0.08, delay: 0.14 }); }

  /** Suara hujan terus-menerus: level 0 = mati, 1 = gerimis, 2 = deras. */
  setRain(level) {
    this.rainLevel = level;
    if (!this.ctx) return;
    if (!this.rainNode) {
      const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
      const f = this.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1200;
      const g = this.ctx.createGain(); g.gain.value = 0;
      src.connect(f).connect(g).connect(this.master); src.start();
      this.rainNode = g;
    }
    const t = this.ctx.currentTime, real = this.rainReal;
    this.rainNode.gain.setTargetAtTime(real ? 0 : [0, 0.05, 0.13][level], t, 0.5);
    if (real) { real.gain.setTargetAtTime([0, 0.35, 0.85][level], t, 0.5); return; }
    if (level && this.pack && !this.rainWait) {      // rekaman hujan siap → menggantikan desis
      this.rainWait = true;
      this.unpack('hujan').then(b => {
        if (!b) return;
        const src = this.ctx.createBufferSource(); src.buffer = b; src.loop = true;
        const g = this.ctx.createGain(); g.gain.value = 0; src.connect(g).connect(this.master); src.start();
        this.rainReal = g; this.setRain(this.rainLevel);
      });
    }
  }
  thunder() { if (this.play('petir', 1)) return;
    if (!this.ok) return;
    this.noiseBurst(1.8, 90, 0.5);
    this.tone(55, 1.5, { type: 'sawtooth', vol: 0.06, slideTo: 35, delay: 0.1 });
  }
  /** Sorakan penonton: noise lebar + teriakan naik. */
  cheer() { if (this.play('sorak', 0.6)) return;
    if (!this.ok) return;
    this.noiseBurst(1.6, 1100, 0.22);
    [392, 523, 659].forEach((f, k) => this.tone(f, 0.6, { type: 'sawtooth', vol: 0.03, delay: 0.1 + k * 0.05, slideTo: f * 1.3 }));
  }
  // ---------- v0.39: bunyi makanan ----------
  /** Mangkuk mendarat di meja. */
  serve() { if (this.play('saji', 1)) return; this.tone(240, 0.08, { type: 'triangle', vol: 0.18 }); this.tone(1900, 0.12, { type: 'triangle', vol: 0.05, delay: 0.04 }); }
  /** Srupuuut. */
  slurp() { this.play('seruput', 0.6, { vary: 0.14 }); }
  /** Topping jatuh ke kuah. */
  plop() { if (this.play('topping', 0.8, { vary: 0.12 })) return; this.pop(); }
  // ---------- v0.38 ----------
  coin(i = 0) { if (this.play('koin', 0.32, { rate: 1 + (i % 6) * 0.04, vary: 0.02 })) return; this.tone(1320 + (i % 6) * 110, 0.07, { type: 'triangle', vol: 0.07 }); }
  /** Bintang ulasan: nada naik per bintang, akhir berkilau bila 5. */
  stars(n) { const N = [523, 587, 659, 784, 1046]; for (let i = 0; i < n; i++) this.tone(N[i], 0.16, { type: 'triangle', vol: 0.11, delay: i * 0.07 }); if (n === 5) { this.tone(1568, 0.5, { vol: 0.09, delay: 0.38 }); this.tone(2093, 0.6, { vol: 0.06, delay: 0.44 }); } }
  /** Beruntun: makin panjang makin tinggi. */
  combo(n) { const f = 440 * Math.pow(2, Math.min(12, n) / 12); this.tone(f, 0.1, { type: 'square', vol: 0.06 }); this.tone(f * 1.5, 0.18, { type: 'square', vol: 0.06, delay: 0.08 }); }
  comboLost() { this.tone(330, 0.14, { type: 'triangle', vol: 0.1, slideTo: 247 }); this.tone(220, 0.22, { type: 'triangle', vol: 0.1, delay: 0.12, slideTo: 165 }); }
  fanfare() { if (this.play('menang', 0.75, { vary: 0 })) return; [[523, 0], [523, 0.12], [523, 0.24], [698, 0.36], [880, 0.52], [1046, 0.68]].forEach(([f, d]) => { this.tone(f, 0.26, { type: 'square', vol: 0.06, delay: d }); this.tone(f / 2, 0.26, { type: 'triangle', vol: 0.09, delay: d }); }); }
  tick() { this.tone(1900, 0.025, { type: 'square', vol: 0.03 }); }
  achieve() { [659, 784, 988, 1319].forEach((f, k) => this.tone(f, 0.22, { type: 'triangle', vol: 0.12, delay: k * 0.08 })); }
  wifi() { this.tone(880, 0.08, { vol: 0.1 }); this.tone(1175, 0.08, { vol: 0.1, delay: 0.09 }); this.tone(1568, 0.15, { vol: 0.1, delay: 0.18 }); }

  scrub() { if (this.play('lap', 0.6, { vary: 0.1 })) return; for (let i = 0; i < 3; i++) setTimeout(() => this.noiseBurst(0.08, 2500, 0.15), i * 110); }
  meow() { if (this.play('meong', 0.5, { vary: 0.1 })) return; this.tone(700, 0.18, { type: 'triangle', vol: 0.12, slideTo: 1000 }); this.tone(1000, 0.3, { type: 'triangle', vol: 0.1, slideTo: 600, delay: 0.17 }); }
  purr() { if (this.play('dengkur', 0.7)) return; for (let i = 0; i < 6; i++) this.tone(48, 0.12, { type: 'sawtooth', vol: 0.05, delay: i * 0.13 }); }

  /** Semburan noise pendek (rana kamera, desis gas, api menyala). */
  noiseBurst(dur, freq, vol) {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.7;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t); src.stop(t + dur + 0.05);
  }

  /** Suara air mendidih: noise lewat bandpass + "gelembung" acak. */
  startBoil() {
    if (!this.ok || this.boil) return;
    if (this.bank && this.bank.rebus) {
      const src = this.ctx.createBufferSource(); src.buffer = this.bank.rebus; src.loop = true;
      const g = this.ctx.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(0.55, this.ctx.currentTime + 0.4);
      src.connect(g).connect(this.master); src.start();
      this.boil = { src, g, bubbles: 0 };
      return;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf; src.loop = true;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.8;
    const g = this.ctx.createGain(); g.gain.value = 0.0;
    g.gain.linearRampToValueAtTime(0.16, this.ctx.currentTime + 0.4);
    src.connect(bp).connect(g).connect(this.master);
    src.start();
    // gelembung: blip frekuensi naik secara acak
    const bubbles = setInterval(() => {
      if (Math.random() < 0.7) this.tone(200 + Math.random() * 500, 0.05, { vol: 0.07, slideTo: 900 });
    }, 90);
    this.boil = { src, g, bubbles };
  }

  stopBoil() {
    if (!this.boil) return;
    const { src, g, bubbles } = this.boil;
    clearInterval(bubbles);
    if (this.ctx) {
      g.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.2);
      src.stop(this.ctx.currentTime + 0.25);
    }
    this.boil = null;
  }

  /** Suara jangkrik malam, dipanggil berkala oleh game loop. */
  cricket() { if (this.pack) return;
    if (!this.ok) return;
    for (let i = 0; i < 3; i++) this.tone(4200, 0.04, { vol: 0.025, delay: i * 0.07 });
  }
}
