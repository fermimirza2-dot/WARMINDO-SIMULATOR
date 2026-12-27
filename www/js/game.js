// =====================================================================
// game.js — Orkestrator: renderer, kamera isometrik, game loop,
// input sentuh (raycast), alur melayani, dan pergantian hari.
// =====================================================================
import { applyWorldTex } from './worldtex.js';
import { installHudIcons } from './icons.js';
import * as THREE from 'three';
import { buildWorld } from './world.js';
import { Steam } from './particles.js';
import { CharacterSprite, playerLook } from './characters.js';
import { CustomerManager } from './customers.js';
import { Kitchen } from './kitchen.js';
import { UI } from './ui.js';
import { GameClock } from './clock.js';
import { Economy, rp } from './economy.js';
import { SoundFX } from './audio.js';
import { evaluate, orderPrice, trayIsEmpty } from './orders.js';
import { shadowTexture } from './textures.js';
import { LAYOUT, EVENTS, SHOP, FACILITY, ECONOMY, STAFF, CLEAN, CAT, WIFI, TOPPINGS, NOODLES, DRINKS, PERF, GFX, UNLOCK_NEWS } from './config.js';
import { haptic } from './haptics.js';
import { NobarSystem } from './nobar.js';
import { RECIPES, matchNoodleRecipe, recipeAvailable, market, SACHETS } from './recipes.js';
import { ACHIEVEMENTS, checkAchievements } from './achievements.js';
import { WeatherSystem } from './weather.js';
import { Cat } from './cat.js';
import { Assistant, Cook, Waiter } from './staff.js';
import { Facilities } from './facilities.js';
import { setUnlocked, effectiveOrder, setDiscovered, isAvail } from './orders.js';
import { EventManager } from './events.js';
import { makeReceipt, receiptHTML, flawText } from './qris.js';
// --- Tahap 7 ---
import { Tutorial } from './tutorial.js';
import { QuestSystem } from './quests.js';
import { branchInfo, nextBranch, prestigeProgress, canExpand, expand, applyBranchTheme, MAX_BRANCH, daysLeftAtBranch, needFor } from './branches.js';
import { showRewardedAd, setAdHooks, adLeft } from './ads.js';
import { startMenu, pauseMenu, goalsScreen, shopHTML } from './menus.js';   // v0.37
import { Tur } from './tur.js';
import { Jalur } from './jalur.js';
import { goalCard, nextGoal, recommend } from './goals.js';
import { Fx } from './fx.js';   // v0.38
import { paintedPlace } from './bg.js';
import { flush, nativeBackup } from './simpan.js';
import { scheduleNotif, cancelNotif } from './notif.js';
import { COMBO, NIGHT_SPEED, UNLOCK } from './config.js';
import { ADS, PRESTIGE, BRANCHES, omzetFor, BRANCH_MIX, ARCHETYPES } from './config.js';
import { WeeklyEvent } from './weekly.js';
import { track, summaryText } from './analytics.js';
import { makeBackupCode, readBackupCode, restoreBackup } from './backup.js';
import { endingReady, showEnding, challengeNewsHTML, evaluateChallenge } from './ending.js';
const BRANCH_NEWS = {
  1: '🎓 Pelanggan di sini kebanyakan <b>mahasiswa & anak skripsi</b>. Upgrade <b>Gerobak Kaca</b> & <b>Freezer</b> terbuka di Toko.',
  2: '🚆 Pelanggan baru: <b>Penumpang Kereta Terakhir</b> — buru-buru tapi royal tip. Upgrade <b>Kios Modern</b> terbuka.',
  3: '💼 Pelanggan baru: <b>Karyawan Lembur</b> — pesan menu lengkap & kopi, tip besar, tapi tidak sabaran.',
};
// --- Tahap 8 ---
import { LoginCalendar } from './login.js';
import { Gacha, bonuses } from './gacha.js';
import { CriticSystem } from './critic.js';
import { applySkin, activeSkin } from './skins.js';
import { SKINS, CRITIC, COLLECTION } from './config.js';
// --- v0.9: variasi gameplay ---
import { StockSystem } from './stock.js';
import { OnlineOrders } from './online.js';
import { NightEvents } from './night.js';
import { setSnackTools } from './orders.js';
// --- v0.12: jelajah kota siang hari ---
import { ExploreMode } from './explore.js';
import { modelReady } from './characters3d.js';
import { propsReady, hasProp } from './props3d.js';
import { Traffic } from './traffic.js';
import { errLog, APP_VERSION } from './errlog.js';
import { SNACKS, STOCK } from './config.js';
import { Pricing, Regulars, Rival, Seasons, Skills, REGULAR } from './juragan.js';   // v0.24
import { setFeatured } from './orders.js';
import { savedGfx, autoGfxOn } from './gfxmode.js';
import { Vendors } from './vendors.js';
import { PaintedBackdrop } from './bg.js';   // v0.26: latar malam bergaya lukisan   // v0.25: pedagang kaki lima sekitar warung
import { Vfx } from './vfx.js';   // v0.41: pantulan, bayangan malam, AO lantai, bloom

// Arah kamera isometrik (dari depan-kanan-atas) & titik fokus
const CAM_DIR = new THREE.Vector3(0.62, 0.72, 1).normalize();
const CAM_TARGET = new THREE.Vector3(0.4, 1.0, 0.7);

const NIGHT_SHUT_SPEED = 3;     // v0.23: waktu dipercepat saat warung tutup sementara

/** v0.35: koran pagi ringkas — 3 berita terpenting (penting/buruk dulu), sisanya dilipat di "Selengkapnya". */
function newsDigest(html, top = 3) {
  const parts = html.split(/(?=<div class="newsItem)/).map(x => x.trim()).filter(x => x.startsWith('<div class="newsItem'));
  const rank = (x) => /newsItem[^"]*\bhot\b/.test(x) ? 0 : /newsItem[^"]*\bbad\b/.test(x) ? 1 : /newsItem[^"]*\bgood\b/.test(x) ? 2 : 3;
  const sorted = parts.map((x, i) => [rank(x), i, x]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(r => r[2]);
  const head = sorted.slice(0, top), rest = sorted.slice(top);
  return `<div class="newsGrid">${head.join('')}</div>` + (rest.length ? `<details class="newsMore"><summary>📰 Selengkapnya (${rest.length} berita lagi)</summary><div class="newsGrid">${rest.join('')}</div></details>` : '');
}

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.state = 'menu';         // menu | playing | paused | closing | summary
    this.selected = null;        // pelanggan yang sedang dilayani

    // ---------- Renderer (dioptimasi untuk HP) ----------
    const dpr = window.devicePixelRatio || 1;
    // Layar DPI tinggi (≥2) sudah tajam: MSAA dimatikan untuk menghemat GPU
    // v0.16: MSAA selalu aktif → tepi objek halus (tidak bergerigi); ketajaman diatur lewat kualitas grafis
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
    if (window.__qaPR) { const set = this.renderer.setPixelRatio.bind(this.renderer); this.renderer.setPixelRatio = () => set(window.__qaPR); }   // hanya uji otomatis (tests/_cepat)
    this.renderer.shadowMap.enabled = true;      // v0.13: hanya matahari siang yang memakai shadow map (malam: blob)
    this.gfx = savedGfx();
    this.applyGfx(this.gfx, true);
    this.perf = { acc: 0, n: 0, lastFrame: 0 };
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.35;

    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-5, 5, 5, -5, 0.1, 100);

    // ---------- Sistem ----------
    this.sfx = new SoundFX();
    this.ui = new UI();
    this.econ = new Economy();
    this.clock = new GameClock();
    this.world = buildWorld(this.scene);
    this.steam = new Steam(this.scene, this.world.steamOrigin);
    this.steams = [this.steam];               // satu sumber uap per tungku
    this.facilities = new Facilities(this.scene, this.world);
    this.facilities.onGoal = () => { if (this.playing) { this.sfx.viral(); this.ui.toast('📺 GOOOL! Penonton nobar heboh', 'good'); } };

    const shadowTex = shadowTexture();
    this.shadowTex = shadowTex;
    this.player = new CharacterSprite(playerLook(true), shadowTex);
    this.player.group.position.set(LAYOUT.player.x, 0.5, LAYOUT.player.z);
    this.player.setMood('happy');
    this.scene.add(this.player.group);

    this.customers = new CustomerManager(this.scene, shadowTex, {
      onSeated: (c) => this.onSeated(c),
      onSound: (n) => { const t = performance.now(); if (n !== 'slurp') this.sfx[n](); else if (t - (this._slurpT || 0) > 1600) { this._slurpT = t; this.sfx.slurp(); } },   // warung ramai: srupuut tidak bertumpuk
      onLeaveAngry: (c, q) => this.onLeaveAngry(c, q),
      onPay: (c) => this.onPay(c),
      getDay: () => this.econ.day,
      getRating: () => this.econ.rating,
      getHour: () => this.clock.hour,
      getSpawnMult: () => this.events.spawnMult * this.nobar.spawnMult *
        (this.econ.owns('tv') && !this.nobar.active && this.clock.hour >= FACILITY.tvFromHour ? FACILITY.tvSpawnMult : 1) *
        (1 + this.bonus.spawn) *                                   // koleksi: Radio, TV Tabung
        (this.viralToday ? CRITIC.viralSpawnMult : 1) *           // hadiah kritikus
        this.night.spawnMult *                                    // razia / mati lampu
        (1 + (this.townBuff || 0)) *                              // v0.12: promosi siang (brosur, penalti)
        (this.econ.owns('neon') ? FACILITY.neonSpawn : 1) *        // v0.19: papan neon
        this.weekly.spawnMult *                                   // v0.19: event mingguan
        (this.pricing ? this.pricing.spawnMult * this.rival.spawnMult * this.seasons.spawnMult(this.clock.hour) * this.skills.spawnMult : 1),   // v0.24
      getDrainMult: () => this.events.drainMult * this.night.drainMult * (1 + this.customers.dirtySeats().length * CLEAN.dirtyDrain),
      getRain: () => this.weather.rainLevel,
      isCovered: (i) => i >= LAYOUT.seats.length || this.econ.owns('terpalsamping'),
      onLeaveWet: (c) => this.onLeaveWet(c),
      onDirty: () => this.onDirty(),
      // v0.19: base=true → apakah arketipe khusus cabang aktif (0/1); selain itu pengali bobot cabang × event mingguan
      getWeightMult: (id, base) => {
        const mix = BRANCH_MIX[this.econ.branch] || {};
        if (base) return mix[id] ? 1 : 0;
        return (mix[id] && ARCHETYPES[id] && ARCHETYPES[id].weight ? mix[id] : 1) * this.weekly.weight(id) * ((this.tur.mods.mix || {})[id] || 1);
      },
      getPatienceMult: () => (this.econ.owns('kipas2') ? FACILITY.kipas2Patience : this.econ.owns('kipas') ? FACILITY.kipasPatience : 1) * (1 + this.bonus.patience) *
        (this.pricing ? this.pricing.patienceMult * this.skills.patienceMult : 1),
      onMystery: () => { this.sfx.spooky(); this.ui.toast('✨ Hawa dingin… ada pelanggan misterius', 'warn'); },
    });

    this.kitchen = new Kitchen({
      ui: this.ui, sfx: this.sfx, econ: this.econ, steams: this.steams,
      getSelected: () => this.selected,
      onTrayChange: () => { this.ui.renderTray(this.kitchen.tray, this.kitchen.ready); this.checkRecipe(this.kitchen.tray); },
      onCooking: (on) => this.player.setAnim(on ? 'cook' : 'idle'),
      setFlame: (on) => { this.world.flame.visible = on; this.facilities.setFlames(on); },
    });
    this.ui.onSwap = (i) => this.kitchen.swapReady(i);
    this.autosaveT = 0;
    this.events = new EventManager(this);
    this.weather = new WeatherSystem(this);
    this.cat = new Cat(this.scene);
    this.catBuff = 0;            // sisa detik buff "Hoki +15% Tip"
    this.staff = null;           // Abang Asisten (jika direkrut)
    this.cleaningSeats = new Set();
    this.pendingCleans = [];     // { seat, t } dibersihkan pemain
    this.qrisQueue = [];         // pelanggan yang menunggu dicek bukti QRIS-nya
    this.dirtyHintShown = false;
    this.ui.onClean = (i) => this.cleanTable(i);
    this.ui.onWifi = (c) => this.giveWifi(c);
    this.ui.onAchSound = () => { this.sfx.achieve(); haptic('achieve'); };
    this.ui.onCtx = (kind, arg) => this.ctxAction(kind, arg);

    this.fx = new Fx(this); this.combo = 0;   // v0.38
    this.trackTut = (step) => track('tutorial_end', { step });
    // ----- Tahap 7: tutorial, misi harian, iklan berhadiah -----
    this.tutorial = new Tutorial(this);
    this.quests = new QuestSystem(this.econ);
    this.quests.onChange = () => this.ui.renderQuests(this.quests);
    // ----- Tahap 8: absen, gacha, kritikus, tema -----
    this.tur = new Tur(this); this.jalur = new Jalur(this);   // v0.37
    this.quests.tap = (ev, d) => { this.tur.onEvent(ev, d); this.jalur.onEvent(ev, d); this.seasons && this.seasons.onEvent(ev, d); };
    this.login = new LoginCalendar(this);
    this.gacha = new Gacha(this);
    this.critic = new CriticSystem(this);
    this.viralToday = false;
    // ----- v0.9: stok & grosir, pesanan online, kejadian malam -----
    this.stock = new StockSystem(this);
    this.kitchen.stock = this.stock;
    this.online = new OnlineOrders(this);
    this.night = new NightEvents(this);
    this.refreshBonuses();
    this.quests.onDone = (q) => { this.sfx.good(); haptic('press'); this.ui.toast(`🎯 Misi selesai: ${q.text}. Klaim hadiahnya!`, 'good'); };
    this.ui.onClaim = (i) => {
      const r = this.quests.claim(i);
      if (r) { this.sfx.cash(); haptic('money'); this.econ.bump('quests'); this.jalur.onEvent('quest'); this.ui.shout(`+${rp(r)}`); this.checkAch(); }
    };
    this.kitchen.onLift = (q) => {
      if (q !== 'pas') return;
      this.quests.track('aldente');
      const s = document.getElementById('sheet').getBoundingClientRect();   // v0.38
      if (s.width) { this.fx.burst(s.left + s.width / 2, s.top + s.height * 0.45, 18, ['#ffffff', '#ffe37a', '#9cff6b']); this.ui.pop('PAS! 👌', s.left + s.width / 2, s.top + s.height * 0.3); }
    };
    // selama iklan: jeda game & bisukan audio
    setAdHooks({
      onStart: () => { this.adResume = this.state; if (this.playing) this.state = 'ad'; this.sfx.suspend(); },
      onEnd: () => { if (this.state === 'ad') { this.state = this.adResume; this.last = performance.now(); } this.sfx.resume(); },
      onFail: () => this.ui.toast('📺 Iklan belum tersedia. Coba lagi nanti ya', 'warn'),
    });
    this.nobar = new NobarSystem(this);
    this.weekly = new WeeklyEvent(this);   // v0.19
    // v0.24: harga, langganan, saingan, musim, skill
    this.pricing = new Pricing(this); this.regulars = new Regulars(this); this.rival = new Rival(this);
    this.seasons = new Seasons(this); this.skills = new Skills(this);
    this.refreshBonuses(); this.applyFeatured();
    this.backdrop = new PaintedBackdrop(this);
    this.vfx = new Vfx(this);                       // v0.41
    this.achT = 0;

    this.ui.onSelect = (c) => this.select(c);
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.cricketTimer = 3;
    this.closeTimer = 0;

    // v0.12: kota & karakter utama untuk jelajah siang (butuh model Blender)
    this.townBuff = 0;
    this.explore = modelReady() && propsReady() ? new ExploreMode(this) : null;
    // v0.13: lalu-lintas & pejalan kaki (butuh model 3D)
    this.traffic = this.explore && hasProp('mobil') && !window.__noTraffic ? new Traffic(this) : null;
    this.applyGfx(this.gfx, true);                 // v0.16: ukuran peta bayangan sesuai kualitas
    if (this.traffic) {
      this.traffic.setNight(true);
      this.traffic.onHonk = () => { if (this.explore && this.explore.active && !this._honkTip) { this._honkTip = true; this.ui.toast('📣 Tiiin! Awas, jangan bengong di tengah jalan 😅', 'warn'); } };
    }

    this.bindInput();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.applyUpgrades();
    this.ui.renderTray(this.kitchen.tray, this.kitchen.ready);
    this.ui.updateHUD(this.econ, this.clock);

    this.last = performance.now();
    this.renderer.setAnimationLoop(() => this.loop());
    this.showStartMenu();
  }

  /** v0.23: buka/tutup warung kapan saja selama malam. */
  setShut(on, silent = false) {
    this.customers.shut = !!on;
    const b = document.getElementById('btnOpenClose');
    if (b) { b.innerHTML = `<img class="hudIc" src="assets/ui/${on ? 'ic_buka' : 'ic_tutup'}.png" alt="${on ? '🔓' : '🔒'}">`; b.classList.toggle('shutOn', !!on); b.setAttribute('aria-label', on ? 'Buka warung lagi' : 'Tutup warung'); }
    document.body.classList.toggle('shopShut', !!on);
    if (silent) return;
    if (on) this.ui.toast('🔒 Warung tutup sementara — tidak ada pelanggan baru. Waktu jalan lebih cepat ⏩', 'good');
    else { this.customers.spawnTimer = 1.2; this.ui.toast('🔓 Warung buka lagi!', 'good'); }
    track('shop_toggle', { open: !on, hour: Math.floor(this.clock.hour) });
  }

  toggleShop() {
    if (this.state !== 'playing') return;
    if (this.tutorial && this.tutorial.active) { this.ui.toast('Selesaikan tutorial dulu ya 🙂'); return; }
    if (this.customers.shut) { this.setShut(false); return; }
    const waiting = this.customers.list.filter(c => ['waiting', 'queued', 'toQueue', 'arriving'].includes(c.state)).length;
    this.state = 'paused';
    const back = () => { this.ui.closeModal(); this.state = 'playing'; this.last = performance.now(); };
    this.ui.modal(`<h2>🔒 Tutup warung?</h2><p class="lead">Jam ${this.clock.label} WIB${waiting ? ` · <b>${waiting} pelanggan</b> masih menunggu` : ''}.</p>
      <div class="newsItem">⏸️ <b>Tutup sementara</b>: tidak ada pelanggan baru, yang sudah ada tetap dilayani. Waktu jalan ${NIGHT_SHUT_SPEED}× lebih cepat. Bisa buka lagi kapan saja lewat tombol 🔓.</div>
      <div class="newsItem">🌙 <b>Selesai jualan</b>: langsung tutup & lihat rekap malam ini. Pelanggan yang menunggu pulang tanpa penalti.</div>`, [
      { label: '⏸️ Tutup sementara', cls: 'primary', onClick: () => { back(); this.setShut(true); } },
      { label: '🌙 Selesai jualan', onClick: () => { back(); this.closeNight(true); } },
      { label: 'Batal', back: true, onClick: back },
    ]);
  }

  /** Tutup malam (jam 03.00, atau lebih awal atas pilihan pemain). */
  closeNight(early) {
    if (this.state !== 'playing') return;
    this.state = 'closing';
    this.setShut(false, true);
    this.customers.closeShop();
    this.kitchen.reset();
    this.selected = null; this.ui.showOrder(null);
    this.ui.toast(early ? `🌙 Warung tutup lebih awal (${this.clock.label})` : 'Jam 03.00 — warung tutup!', 'good');
    if (this.events.pengamen && this.events.pengamen.state === 'play') this.events.sendAway('Udah tutup ya…');
    this.events.viral = 0;
    this.online.closeShop();
    if (this.night.razia || this.night.blackout > 0) this.ui.hideEventCard();
    this.night.reset();
    this.closeTimer = 0;
    if (early) { this.econ.stats.closedEarly = this.clock.label; track('close_early', { hour: Math.floor(this.clock.hour) }); }
  }

  // =================================================================
  // Kamera ortografis isometrik yang menyesuaikan layar HP (portrait)
  // =================================================================
  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.w = w; this.h = h;
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    // Portrait: pastikan lebar dunia ~10 unit terlihat; landscape (v0.15): tinggi ~8.4 unit, lebih lega
    const land = aspect > 1.2;
    // v0.27: sedikit zoom out (orang tidak terlalu besar) — latar lukisan dirender 26 × 21 unit
    // v0.38: di kota Tur Nusantara kamera sedikit lebih lebar & tinggi supaya bangunan khas terlihat utuh
    const kota = land && this.econ && paintedPlace(this) && !(this.explore && this.explore.active);
    const viewH = kota ? Math.max(10.2, Math.min(10.9, 25.6 / aspect)) : land ? 10.2 : Math.max(7.8, 8.2 / aspect);
    const viewW = viewH * aspect;
    Object.assign(this.camera, { left: -viewW / 2, right: viewW / 2, top: viewH / 2, bottom: -viewH / 2 });
    // geser fokus sedikit agar warung berada di antara HUD atas & tombol bawah
    const shift = aspect < 0.75 ? viewH * 0.03 : land ? -viewH * 0.07 : 0;
    const target = this._camT || (this._camT = new THREE.Vector3());
    target.copy(CAM_TARGET); target.y -= shift; if (kota) target.y += 0.9;
    this.camera.position.copy(target).addScaledVector(CAM_DIR, 30);
    this.camera.lookAt(target);
    this.camera.updateProjectionMatrix();
  }

  /** v0.16: terapkan preset kualitas grafis (rendah/sedang/tinggi). */
  applyGfx(key, init = false) {
    const Q = GFX[key] || GFX.sedang, dpr = window.devicePixelRatio || 1;
    this.gfx = key;
    try { localStorage.setItem('warmindo-gfx', key); } catch (e) { /* abaikan */ }
    this.gfxMaxPR = Math.max(1, Math.min(dpr, Q.pr));
    this.pixelRatio = this.gfxMaxPR;
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.shadowMap.type = Q.soft ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    const sun = this.world && this.world.moon;
    if (sun) {
      sun.shadow.mapSize.set(Q.shadow, Q.shadow);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
      sun.shadow.radius = Q.soft ? 3 : 1;
    }
    if (this.weather) this.weather.setQuality(key === 'rendah' ? 0.5 : key === 'sedang' ? 0.75 : 1);
    if (this.traffic) this.traffic.setDensity(key === 'rendah' ? 0.5 : key === 'sedang' ? 0.8 : 1);
    if (!init && this.explore && this.explore.active) this.explore.setShadows(this.explore.dayLit);
    if (this.vfx) this.vfx.setGfx(key);
    if (!init) this.resize();
  }

  // =================================================================
  // Kualitas adaptif: jika rata-rata frame lambat, turunkan pixel ratio
  // (dan jumlah tetes hujan) supaya tetap mulus di HP kelas bawah.
  // =================================================================
  trackPerf(now) {
    const p = this.perf;
    if (p.lastFrame) { p.acc += now - p.lastFrame; p.n++; }
    p.lastFrame = now;
    if (p.n < PERF.sampleFrames) return;
    const avg = p.acc / p.n;
    p.acc = 0; p.n = 0;
    if (document.hidden || this.state === 'paused') return;
    const slow = GFX[this.gfx].fps ? 1000 / GFX[this.gfx].fps + 8 : PERF.slowFrameMs;
    // v0.36: resolusi sudah minimum tapi tetap berat 4× berturut-turut (±10–20 dtk) → turunkan satu tingkat mutu
    this.slowRuns = avg > 34 && this.pixelRatio <= PERF.minPixelRatio + 0.01 && this.gfx !== 'rendah' ? (this.slowRuns || 0) + 1 : 0;
    if (this.slowRuns >= 4 && autoGfxOn()) {
      this.slowRuns = 0; this.applyGfx(this.gfx === 'tinggi' ? 'sedang' : 'rendah');
      this.ui.toast(`🎨 Grafis diturunkan ke ${GFX[this.gfx].label} supaya lebih lancar`, 'good');
    }
    if (avg > slow && this.vfx && this.vfx.degrade()) { /* v0.41: lepas pantulan, lalu bloom, sebelum ketajaman turun */ }
    else if (avg > slow && this.pixelRatio > PERF.minPixelRatio) {
      this.pixelRatio = Math.max(PERF.minPixelRatio, this.pixelRatio - 0.25);   // otomatis turun bila HP kewalahan
      this.renderer.setPixelRatio(this.pixelRatio);
      this.resize();
      this.weather && this.weather.setQuality(this.pixelRatio <= 1.25 ? 0.5 : 0.75);
    }
    this.fps = Math.round(1000 / avg);
  }

  // =================================================================
  // Input: tombol UI + tap di dunia 3D
  // =================================================================
  bindInput() {
    const on = (id, fn) => document.getElementById(id).addEventListener('click', () => { this.sfx.unlock(); fn(); });
    on('btnKompor', () => this.playing && this.kitchen.open('kompor'));
    on('btnRacik', () => this.playing && this.kitchen.open('racik'));
    on('btnMinum', () => this.playing && this.kitchen.open('minum'));
    on('btnCamilan', () => this.playing && this.kitchen.open('camilan'));
    on('btnSaji', () => this.playing && this.serve());
    on('btnBuang', () => {
      if (trayIsEmpty(this.kitchen.tray)) return;
      this.kitchen.discard(); this.sfx.bad(); this.ui.toast('Nampan dikosongkan');
    });
    on('sheetClose', () => this.kitchen.close());
    installHudIcons();   // v0.29: ikon HUD HD
    on('btnPause', () => this.pause());
    on('btnShop', () => this.openShop());
    on('btnBook', () => this.openBook());
    on('btnPhoto', () => this.photoMode());
    on('btnQuest', () => this.ui.toggleQuests());
    on('btnOpenClose', () => this.toggleShop());

    // Tap di canvas -> raycast ke pelanggan atau stasiun dapur
    this.canvas.addEventListener('pointerdown', (e) => {
      this.sfx.unlock();
      if (!this.playing) return;
      const r = this.canvas.getBoundingClientRect();
      this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      this.raycaster.setFromCamera(this.pointer, this.camera);

      // 0a) kucing oren: elus & kasih makan
      if (this.raycaster.intersectObject(this.cat.sprite, false)[0]) { this.petCat(); return; }
      // 0) pengamen: tap = kasih uang
      if (this.events.pengamen) {
        const hp = this.raycaster.intersectObject(this.events.pengamen.char.sprite, false)[0];
        if (hp) { this.events.payPengamen(); return; }
      }
      // 1) pelanggan (sprite)
      const sprites = this.customers.list.map(c => c.char.sprite);
      const hitC = this.raycaster.intersectObjects(sprites, false)[0];
      if (hitC) {
        const c = this.customers.fromSprite(hitC.object);
        if (c && c.state === 'waiting') { this.select(c); return; }
      }
      // 2) stasiun dapur (kompor / racik / minum)
      const hitS = this.raycaster.intersectObjects(this.world.tappables, true)[0];
      if (hitS && hitS.object.userData.action) this.kitchen.open(hitS.object.userData.action);
    });

    // Simpan saat aplikasi ke background (penting di Android)
    // ---------- Lifecycle: tombol Home / pindah aplikasi ----------
    const onHide = () => {
      this.econ.save();
      if (this.state === 'playing' || this.state === 'closing') this.pause();
      flush(); scheduleNotif(this);                // v0.39: salinan Google + pengingat
      this.sfx.suspend();                          // bisukan Web Audio
      this.renderer.setAnimationLoop(null);        // hentikan render: hemat baterai
    };
    cancelNotif();
    const onShow = () => {
      cancelNotif();
      this.sfx.resume();
      this.last = performance.now();
      this.renderer.setAnimationLoop(() => this.loop());
    };
    document.addEventListener('visibilitychange', () => (document.hidden ? onHide() : onShow()));
    window.addEventListener('pagehide', () => this.econ.save());
    // v0.19: Esc di PC = tombol Back Android
    window.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); this.handleBack(); } });
    // Capacitor (jika tersedia): event pause/resume aplikasi Android
    const capApp = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
    if (capApp && capApp.addListener) {
      capApp.addListener('pause', onHide);
      capApp.addListener('resume', onShow);
      // tombol Back Android: buka menu jeda alih-alih langsung keluar
      capApp.addListener('backButton', () => this.handleBack());
    }
  }

  /**
   * v0.19: tombol Back Android / Esc. Urutan: minigame → modal → panel dapur → jeda → konfirmasi keluar.
   * Tidak pernah diam: kalau modal wajib-pilih, beri tahu pemain.
   */
  handleBack() {
    const mg = document.getElementById('mg');
    if (mg && mg.classList.contains('show')) { const x = mg.querySelector('.mgX'); if (x && x.onclick) x.onclick(); return 'minigame'; }
    if (this.ui.modalOpen) {
      if (this.ui.modalBack) { const btn = this.ui.modalBackBtn; if (btn) btn.click(); else this.ui.modalBack(); return 'modal'; }
      if (this.state === 'menu') { this.confirmExit(); return 'exit?'; }
      this.ui.toast('Pilih salah satu dulu ya 👆', 'warn'); return 'locked';
    }
    if (this.ui.sheetOpen) { this.kitchen.close(); return 'sheet'; }
    if (this.state === 'playing' || this.state === 'closing' || this.state === 'explore') { this.pause(); return 'pause'; }
    if (this.state === 'menu') { this.confirmExit(); return 'exit?'; }
    return 'none';
  }

  confirmExit() {
    const capApp = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
    this.econ.save();
    this.ui.modal('<h2>Keluar dari game?</h2><p class="lead">Progres sudah tersimpan otomatis.</p>', [
      { label: 'Keluar', cls: 'primary', onClick: () => { this.econ.save(); if (capApp && capApp.exitApp) capApp.exitApp(); else { this.ui.closeModal(); this.showStartMenu(); } } },
      { label: 'Batal', back: true, onClick: () => { this.ui.closeModal(); this.showStartMenu(); } },
    ], true);
  }

  get playing() { return this.state === 'playing' || this.state === 'closing'; }

  /** Jelajah siang aktif setelah tutorial (dan model 3D berhasil dimuat). __noExplore: hook tes otomatis. */
  get exploreEnabled() { return !!this.explore && !window.__noExplore; }   // v0.14: hari pertama pun mulai di kamar kos

  /** Hari berikutnya: pagi jelajah kota, atau langsung shift malam (mode lama). */
  /** v0.38: pemain benar-benar baru → langsung masak, tanpa absen/koran/jalan-jalan dulu. */
  get firstNight() { const e = this.econ; return !e.tutorialDone && e.day === 1 && e.life.served === 0; }

  nextDay() {
    if (this.firstNight) return this.startDay();
    if (this.exploreEnabled) this.explore.start();
    else this.startDay();
  }

  /** Libur malam ini: tanpa pemasukan, pelanggan setia sedikit kecewa, langsung pagi berikutnya. */
  skipNight() {
    const e = this.econ;
    e.rating = Math.max(1, e.rating - 0.05);
    this.townBuff = 0;
    e.closeDay();
    this.state = 'summary';
    this.ui.modal(`<h2>😴 Warung libur semalam</h2>
      <p class="lead">Kamu istirahat penuh. Beberapa pelanggan setia kecewa warung tutup (rating −0,05).</p>
      <p class="saved">Saldo ${rp(e.money)} · ★ ${e.rating.toFixed(2)}</p>`, [
      { label: `🌅 Pagi Hari ke-${e.day}`, cls: 'primary', onClick: () => { this.ui.closeModal(); this.nextDay(); } },
    ]);
  }

  select(c) {
    if (!c || c.state !== 'waiting') return;
    this.selected = c;
    this.sfx.tap();
    if (!this.kitchen.tray.noodle) this.kitchen.loadKokiBowl(c);   // v0.10: masakan Koki untuk c → nampan
    this.ui.showOrder(c);
    // jika panel dapur terbuka, render ulang agar bahan yang diminta ditandai
    if (this.kitchen.mode && this.kitchen.mode !== 'kompor' && !this.kitchen.stir && !this.kitchen.gasOut) this.kitchen.open(this.kitchen.mode);
    else if (this.kitchen.mode === 'kompor' && !this.kitchen.gasOut) this.kitchen.renderKompor();
  }

  // =================================================================
  // Melayani
  // =================================================================
  serve() {
    const c = this.selected;
    if (!c || c.state !== 'waiting') return this.ui.toast('Tap balon pesanan pelanggan dulu', 'warn');
    if (trayIsEmpty(this.kitchen.tray)) return this.ui.toast('Nampan masih kosong', 'warn');

    const tray = this.kitchen.takeTray();
    this.serveTray(c, tray, null);
  }

  /**
   * Sajikan isi nampan ke pelanggan c. by = null (pemain) | 'pelayan'.
   * Dipakai pemain (tombol Sajikan) dan Mas Pelayan (v0.10).
   */
  serveTray(c, tray, by) {
    const staffServe = !!by;
    if (tray.snack) { this.econ.stats.snacks++; this.econ.bump('snacks'); }
    if (c.online) {   // v0.9: pesanan online dibungkus & diambil driver
      this.online.serve(c, tray);
      this.selected = null; this.ui.showOrder(null); this.autoSelectNext();
      return;
    }
    const { score, notes } = evaluate(tray, effectiveOrder(c));
    const patienceK = c.patience / c.maxPatience;

    // ----- Bintang dari kualitas + kecepatan -----
    let stars = score >= 0.95 ? 5 : score >= 0.8 ? 4 : score >= 0.6 ? 3 : score >= 0.4 ? 2 : 1;
    if (patienceK < 0.25 && stars > 1) stars -= 1;
    if (c.order.wantsWifi && !c.wifi && stars > 1) stars -= 1;   // minta Wi-Fi nggak dikasih

    // ----- Pembayaran: harga menu × kualitas, + tip jika puas -----
    // bonus permanen cabang (+30%/cabang) × bonus koleksi (Bakiak)
    const price = orderPrice(c.order) * this.econ.priceMult * (1 + this.bonus.price) * this.weekly.priceMult * this.pricing.priceMult;   // v0.19 festival · v0.24 atur harga
    const amount = Math.round(price * (0.5 + 0.5 * score) / 500) * 500;
    c.payout = { amount, tip: this.tipFor(c, stars, score, patienceK), stars, perfect: stars === 5 };
    if (!staffServe) {   // v0.38: beruntun ≥4★
      this.setCombo(stars >= 4 ? this.combo + 1 : 0);
      if (this.combo >= COMBO.from) c.payout.tip += Math.round(amount * COMBO.tip * Math.min(COMBO.max, this.combo) / 100) * 100;
    }
    const sp = this.screenPos(c.char.group.position, 2.5); this.fx.stars(sp.x, sp.y, stars); if (!staffServe) this.sfx.stars(stars);
    // v0.24: langganan hafal pesanan, XP skill, adu laris vs saingan
    if (c.regular) { c.regScore = score; if (c.biasa && score >= REGULAR.minScore) c.payout.tip += REGULAR.rememberTip; }
    if (!this.tutorial.active) this.skills.addXp(stars === 5 ? 2 : 1);
    if (stars === 5) this.rival.onFive();

    // Food Vlogger + mie Al Dente sempurna = VIRAL!
    let wentViral = false;
    if (c.type === 'vlogger') {
      this.ui.flash(); this.sfx.shutter();
      const alDente = tray.noodle && tray.noodle.quality === 'pas';
      if (alDente && score >= 0.95) {
        this.events.startViral();
        wentViral = true;
        this.ui.shout('VIRAL! 🔥');
        this.ui.toast('Video vlogger meledak! Pelanggan datang 2x lebih cepat', 'good');
        this.ui.el.toast.style.top = '58%';
        setTimeout(() => { this.ui.el.toast.style.top = ''; }, 2100);
      }
    }

    this.customers.serve(c, tray);
    this.quests.track('serve', { c, tray, stars });
    if (c.type === 'kritikus') this.critic.onServed(c, tray, score);
    if (wentViral) { /* toast VIRAL sudah tampil */ }
    else if (staffServe) {   // diantar pelayan: cukup tanda kecil, tidak menimpa toast lain
      this.sfx.pop();
      if (notes.length) this.ui.toast(`🧑‍💼 Meja ${c.seat + 1}: ${notes[0]}`, 'warn');
    }
    else if (notes.length === 0) { if (this.econ.day <= 2) this.ui.toast('Mantap, sesuai pesanan! 👍', 'good'); }   // v0.38: bintang & nada sudah cukup
    else { this.sfx.bad(); this.ui.toast(notes.slice(0, 2).join(' · '), 'warn'); }

    if (!staffServe || this.selected === c) {
      this.selected = null;
      this.ui.showOrder(null);
      this.autoSelectNext();
    }
  }

  /** v0.38: beruntun sajian bagus. */
  setCombo(n) {
    const was = this.combo; this.combo = n;
    if (n > (this.econ.life.comboBest || 0)) this.econ.life.comboBest = n;
    this.ui.setCombo(n, n >= COMBO.from ? (COMBO.tip * 100 * Math.min(COMBO.max, n)).toFixed(0) : 0);
    if (n >= 2) this.sfx.combo(n); else if (was >= COMBO.from && this.playing) this.sfx.comboLost();
    if (n && n % 10 === 0) { this.ui.shout(`${n}× BERUNTUN! 🔥`); this.fx.confetti(40); }
  }

  /** Mbak Koki selesai memasak untuk c. */
  onKokiDone(c, noodle) {
    // tanpa pelayan: kalau pelanggan ini sedang dipilih, masakan langsung ke nampan
    if (!this.waiter && this.selected === c && !this.kitchen.tray.noodle) this.kitchen.loadKokiBowl(c);
    const pos = c.online ? null : c.char.group.position.clone().setY(2.6);
    if (pos) this.ui.floatAt(pos, noodle.quality === 'pas' ? '👩‍🍳 siap!' : '👩‍🍳 siap (kurang pas)', 'tip', this.camera, this.w, this.h);
  }

  /** Tip sesuai arketipe pelanggan. */
  tipFor(c, stars, score, patienceK) {
    let tip = this.baseTip(c, stars, score, patienceK);
    if (this.econ.owns('speaker')) tip *= 1 + FACILITY.speakerTip;   // v0.19: speaker dangdut
    tip *= this.weekly.tipMult;                                      // v0.19: event mingguan
    tip *= this.pricing.tipMult * this.seasons.tipMult * this.skills.tipMult;   // v0.24
    tip *= 1 + this.bonus.tip;                        // koleksi: Kaleng Rengginang, Termos, Celengan
    if (this.catBuff > 0) tip *= CAT.tipBonus;        // kucing oren membawa hoki: +15%
    return tip ? Math.round(tip / 100) * 100 : 0;
  }

  baseTip(c, stars, score, patienceK) {
    const r500 = (v) => Math.round(v / 500) * 500;
    const base = 1000 + Math.random() * 2000 * (this.econ.rating / 5);
    switch (c.type) {
      case 'mahasiswa': return stars === 5 ? 500 : 0;                        // akhir bulan, maklum
      case 'ojol': return patienceK > 0.5 && score >= 0.8 ? r500(2000 + Math.random() * 2000) : 0; // cepat = tip
      case 'misterius': return score >= 0.8 ? r500(base * c.arch.tipMult) : 0; // 5x lipat!
      default: return stars === 5 ? r500(base * (c.arch ? c.arch.tipMult : 1)) : 0;
    }
  }

  // ----- Cuaca, kebersihan, kucing -----
  onLeaveWet(c) {
    haptic('bad');
    this.econ.addReview(2);
    this.econ.stats.lost++;
    this.econ.stats.wet++;
    this.econ.bump('wet');
    this.sfx.angry();
    this.ui.floatAt(c.char.group.position.clone().setY(2.2), 'Kehujanan! ☔', 'bad', this.camera, this.w, this.h);
    if (this.selected === c) { this.selected = null; this.ui.showOrder(null); this.autoSelectNext(c); }
  }

  onDirty() {
    if (!this.dirtyHintShown && !this.staff) { this.dirtyHintShown = true; this.ui.toast('Meja kotor! Tap 🧽 supaya pelanggan baru bisa duduk', 'warn'); }
  }

  /** Pemain tap tombol 🧽 di atas meja kotor. */
  cleanTable(i) {
    if (!this.playing || this.cleaningSeats.has(i)) return;
    this.sfx.unlock();
    this.cleaningSeats.add(i);
    this.pendingCleans.push({ seat: i, t: CLEAN.tapTime });
    this.sfx.scrub();
  }

  finishClean(seat, byStaff = false) {
    this.cleaningSeats.delete(seat);
    if (!this.customers.cleanSeat(seat)) return;
    this.econ.stats.cleaned++;
    this.econ.bump('cleaned');
    this.quests.track('clean');
    const s = this.customers.spots[seat];
    this.ui.floatAt(new THREE.Vector3(s.x, 1.4, 1.55), byStaff ? '✨ Dibersihkan asisten' : '✨ Bersih!', 'tip', this.camera, this.w, this.h);
  }

  petCat() {
    this.sfx.unlock();
    const res = this.cat.pet(this.catBuff > 0);
    this.sfx.meow(); this.sfx.purr();
    if (res === 'fed') {
      this.catBuff = CAT.buffDuration + this.bonus.cat;   // koleksi Kucing Oren Gemoy: +30 detik
      this.econ.bump('catFed'); this.checkAch();
      this.ui.toast('🐱 Si Oren kenyang! Hoki +15% tip selama 2 menit', 'good');
    } else {
      this.ui.toast('🐱 Meong~ (Hoki masih aktif)', '');
    }
  }

  // ----- Wi-Fi anak skripsi -----
  giveWifi(c) {
    if (!this.playing || !this.customers.giveWifi(c)) return;
    this.sfx.unlock(); this.sfx.wifi();
    this.econ.bump('wifi');
    this.quests.track('wifi');
    const pass = this.econ.warungName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10) + '123';
    this.ui.floatAt(c.char.group.position.clone().setY(2.4), `🔑 ${pass}`, 'tip', this.camera, this.w, this.h);
    this.ui.toast('Password Wi-Fi diberikan. Dia bakal nongkrong lama…', 'good');
    this.checkAch();
  }

  // ----- Resep rahasia -----
  checkRecipe(tray) {
    const r = matchNoodleRecipe(tray) || (tray.drink ? RECIPES.find(x => x.drink && x.drink === tray.drink) : null);   // v0.24: semua resep minuman
    if (r && !r.city && !this.econ.recipes.has(r.id)) this.discoverRecipe(r);
  }

  discoverRecipe(r) {
    this.econ.recipes.add(r.id);
    setDiscovered([...this.econ.recipes]);
    this.econ.save();
    this.ui.shout('RESEP RAHASIA!', 'purple');
    this.ui.achievement(r.img ? `<img src="${r.img}" alt="">` : r.icon, '📖 Resep rahasia terbuka', r.name, `Masuk menu permanen · harga jual ${rp(r.price)}`);
    this.checkAch();
  }

  /** Cek gelar baru dan tampilkan kartunya. */
  checkAch() {
    for (const a of checkAchievements(this.econ)) this.ui.achievement(a.icon, '🏆 Gelar baru', a.title, a.desc);
  }

  /** Posisi layar (px) dari posisi dunia + tinggi y. Tanpa alokasi. */
  screenPos(pos, dy = 0) {
    const v = this._sp || (this._sp = new THREE.Vector3());
    v.set(pos.x, pos.y + dy, pos.z).project(this.camera);
    const o = this._spo || (this._spo = { x: 0, y: 0 });
    o.x = (v.x + 1) / 2 * this.w; o.y = (1 - v.y) / 2 * this.h;
    return o;
  }
  priceLabel(c) { return c && c.payout ? rp(c.payout.amount + c.payout.tip) : ''; }

  /** Tombol kontekstual di zona jempol (bawah layar). */
  /** Tombol tambahan di zona jempol: Suntikan Modal Darurat (iklan) saat saldo menipis. */
  ctxExtras() {
    const x = this._ctxX || (this._ctxX = []);
    x.length = 0;
    if (this.state === 'playing') this.online.ctxItems(x);
    if (this.state === 'playing' && !this.tutorial.active && this.econ.money < ADS.emergencyBelow && this.econ.stats.emergency < ADS.emergencyPerDay && adLeft('darurat')) {
      x.push(['ad', 0, `📺 Modal Darurat +${rp(ADS.emergencyCash)}`]);
    }
    return x;
  }

  emergencyFund() {
    showRewardedAd(() => {
      this.econ.money += ADS.emergencyCash;
      this.econ.stats.emergency++;
      this.econ.bump('ads');
      this.econ.save();
      this.sfx.cash(); haptic('money');
      this.ui.shout(`+${rp(ADS.emergencyCash)}`);
      this.ui.toast('Suntikan modal masuk! Belanja bahan lagi 💪', 'good');
    }, { reason: `Suntikan Modal Darurat +${rp(ADS.emergencyCash)}`, place: 'darurat' });
  }

  ctxAction(kind, arg) {
    if (kind === 'ad') return this.emergencyFund();
    if (kind === 'online') return this.online.ctx(arg);
    if (kind === 'wifi') { const c = this.customers.list.find(x => x.id === arg); if (c) this.giveWifi(c); }
    else if (kind === 'clean') this.cleanTable(arg);
    else if (kind === 'pengamen') this.events.payPengamen();
  }

  /** Minuman diantar asisten: perbarui panel & balon pesanan. */
  onOrderChanged(c) {
    if (this.selected === c) this.ui.showOrder(c);
    if (this.kitchen.mode === 'minum' && this.selected === c) this.kitchen.open('minum');
  }

  autoSelectNext(exclude = null) {
    // pilih pelanggan menunggu yang paling tidak sabar (kecuali yang sedang pergi)
    const waiting = this.customers.list.filter(c => c.state === 'waiting' && c !== exclude);
    if (!waiting.length) return;
    waiting.sort((a, b) => a.patience / a.maxPatience - b.patience / b.maxPatience);
    this.selected = waiting[0];
    this.ui.showOrder(this.selected);
  }

  // ----- Hook dari CustomerManager -----
  onSeated(c) {
    this.sfx.bell();
    if (!this.selected) { this.selected = c; this.ui.showOrder(c); }
  }

  onLeaveAngry(c, fromQueue) {
    haptic('bad');
    if (c.type === 'kritikus') this.critic.onLeft(c);
    this.econ.addReview(fromQueue ? 2.5 : 1);   // v0.35: pergi dari antrean lebih ringan (belum dilayani sama sekali)
    this.econ.stats.lost++;
    if (!fromQueue && this.combo) this.setCombo(0);
    this.sfx.angry();
    this.ui.floatAt(c.char.group.position.clone().setY(2.2), fromQueue ? 'Kelamaan antre!' : 'Kabur! ★−', 'bad', this.camera, this.w, this.h);
    if (this.selected === c) { this.selected = null; this.ui.showOrder(null); this.autoSelectNext(c); }
  }

  onPay(c) {
    // 20% pelanggan bayar QRIS -> tahan & minta pemain cek bukti transfer
    if (this.tutorial.active) return false;   // tutorial: pemain tap "Ambil Uang" sendiri
    if (c.type === 'kritikus') {               // bos mingguan: hidangan berikutnya / hasil akhir
      if (this.critic.onFinishedEating(c) === 'continue') return 'continue';
      if (c.payout.amount) this.collect(c);
      return true;
    }
    // v0.24: pelanggan langganan → lanjut cerita (bayar tunai, tanpa QRIS/bon)
    if (c.regular) {
      this.regulars.onDone(c, c.regScore || 0);
      this.collect(c);
      if (this.story && this.state === 'playing') {
        this.state = 'story'; this.sfx.stopBoil();
        this.regulars.showStory(() => { this.state = 'playing'; this.last = performance.now(); if (this.kitchen.isBoiling && !this.kitchen.gasOut) this.sfx.startBoil(); });
      } else this.story = null;
      return true;
    }
    // v0.9: ngutang → catat di Buku Bon (game dijeda seperti cek QRIS)
    if (this.state === 'playing' && this.night.maybeBon(c, () => { this.collect(c); this.customers.finishPay(c); })) return false;
    if (c.type !== 'misterius' && this.econ.day >= UNLOCK.qris && Math.random() < EVENTS.qrisChance) {
      // satu bukti QRIS per layar; yang lain antre
      if (this.state === 'qris') this.qrisQueue.push(c); else this.openQris(c);
      return false;
    }
    this.collect(c);
    return true;
  }

  /** Tampilkan bukti transfer QRIS (game dijeda sampai pemain memutuskan). */
  openQris(c, prevState) {
    const prev = prevState || this.state;
    this.state = 'qris';
    this.sfx.stopBoil();
    this.sfx.alarm();
    const due = c.payout.amount;
    const name = this.econ.warungName;
    const rc = makeReceipt(due, Math.random() < EVENTS.qrisFakeChance, name);
    const done = (accept) => {
      this.ui.closeModal();
      this.state = prev; this.last = performance.now();
      if (this.kitchen.isBoiling && !this.kitchen.gasOut) this.sfx.startBoil();
      const pos = c.char.group.position.clone().setY(2.2);
      if (this.qrisQueue.length) setTimeout(() => this.openQris(this.qrisQueue.shift(), prev), 400);
      if (!rc.fake && accept) { this.collect(c); }
      else if (!rc.fake && !accept) { // salah tuduh
        c.payout.tip = 0; c.payout.stars = Math.min(c.payout.stars, 2);
        this.collect(c);
        this.ui.toast('Waduh, buktinya asli! Pelanggan tersinggung', 'warn');
      } else if (rc.fake && accept) { // kena tipu
        this.econ.stats.scam += due;
        this.econ.addReview(c.payout.stars);
        this.sfx.bad();
        this.ui.floatAt(pos, `Kena tipu −${rp(due)}`, 'bad', this.camera, this.w, this.h);
        this.ui.toast('QRIS palsu! ' + flawText(rc, due, name), 'warn');
      } else { // ketahuan
        this.econ.stats.scamCaught++;
        this.econ.bump('scamCaught');
        c.payout.tip = 0;
        this.collect(c);
        this.ui.toast('Ketahuan! ' + flawText(rc, due, name) + '. Akhirnya bayar tunai', 'good');
      }
      this.customers.finishPay(c);
    };
    this.ui.modal(receiptHTML(rc, due, c.seat + 1, this.clock.label, name), [
      { label: '✓ Terima', cls: 'okBtn', onClick: () => done(true) },
      { label: '✋ Tolak / Tegur', cls: 'primary', onClick: () => done(false) },
    ], true);
  }

  /** Terima uang (tunai/QRIS sah) + tampilkan teks melayang. */
  collect(c) {
    const p = c.payout;
    haptic('money');
    this.econ.bump('served'); this.econ.bump('earned', p.amount + p.tip);
    this.quests.track('earn', { amount: p.amount, tip: p.tip });
    if (p.perfect) this.econ.bump('perfect');
    // anak skripsi yang dapat Wi-Fi: 50% kasih Review Bintang 5
    if (c.wifi && Math.random() < WIFI.fiveStarChance) {
      this.econ.rating = Math.min(5, this.econ.rating + WIFI.fiveStarBoost);
      this.econ.bump('fiveStar');
      this.ui.shout('⭐⭐⭐⭐⭐', 'purple');
      this.ui.toast('Anak skripsi kasih Review Bintang 5! Rating naik drastis', 'good');
    }
    this.econ.earn(p.amount, p.tip);
    this.econ.addReview(p.stars);
    this.econ.stats.served++;
    if (p.perfect) this.econ.stats.perfect++;
    this.sfx.cash();
    if (c.type === 'misterius' && p.tip) { this.ui.shout('Tip 5x lipat ✨', 'purple'); }
    const pos = c.char.group.position.clone().setY(2.1);
    if (p.amount) { const q = this.screenPos(c.char.group.position, 1.6); this.fx.coins(q.x, q.y, Math.max(3, Math.min(9, p.amount / 5000))); }
    if (p.amount) this.ui.floatAt(pos, '+' + rp(p.amount), 'money', this.camera, this.w, this.h);
    if (p.tip) setTimeout(() => this.ui.floatAt(pos.clone().setY(2.6), `Tip +${rp(p.tip)}`, 'tip', this.camera, this.w, this.h), 300);
  }

  // =================================================================
  // Game loop
  // =================================================================
  loop() {
    const now = performance.now();
    // Batasi ~60 fps di layar 90/120 Hz. Semua gerakan memakai deltaTime,
    // jadi kecepatan game sama di layar mana pun.
    if (now - this.perf.lastFrame < 1000 / (GFX[this.gfx].fps || PERF.maxFps) - 2) return;
    this.trackPerf(now);
    // timeScale: alat bantu uji/debug (window.__game.timeScale = 3 mempercepat game)
    const dt = Math.min(0.05, (now - this.last) / 1000) * (this.timeScale || 1);
    this.last = now;
    const t = now / 1000;
    // v0.25: pedagang sekitar warung hanya malam (sembunyi saat jelajah siang)
    if (!this.vendors && !window.__noVendors && modelReady() && propsReady()) this.vendors = new Vendors(this);   // tunggu model .glb siap
    // v0.30: tekstur dunia Gemini — pindai material baru tiap ±2 dtk selama 40 dtk pertama & saat pindah zona
    this._wtT = (this._wtT || 0) - dt;
    if (this._wtT <= 0 && (this._wtN || 0) < 20 && propsReady()) { this._wtT = 2; this._wtN = (this._wtN || 0) + 1; applyWorldTex(this.scene); }
    if (this.vendors) { this.vendors.setVisible(!(this.explore && this.explore.active)); this.vendors.update(dt); }

    if (this.playing) {
      this.clock.update(dt * (this.customers.shut && this.state === 'playing' ? NIGHT_SHUT_SPEED : 1));
      this.customers.update(dt, this.clock);
      this.kitchen.update(dt);
      this.events.update(dt);
      if (this.catBuff > 0) this.catBuff = Math.max(0, this.catBuff - dt);
      this.nobar.update(dt);
      this.critic.update(dt);
      this.regulars.update();
      this.seasons.update(dt);
      this.online.update(dt);
      this.night.update(dt);
      this.achT += dt;
      if (this.achT > 1) { this.achT = 0; this.checkAch(); }
      for (const pc of [...this.pendingCleans]) {
        pc.t -= dt;
        if (pc.t <= 0) { this.pendingCleans.splice(this.pendingCleans.indexOf(pc), 1); this.finishClean(pc.seat); }
      }

      // simpan otomatis berkala (uang, hari, upgrade, nama warung)
      this.autosaveT += dt;
      if (this.autosaveT > ECONOMY.autosaveEvery) { this.autosaveT = 0; this.econ.save(); }

      // jangkrik sesekali
      this.cricketTimer -= dt;
      if (this.cricketTimer <= 0) { this.sfx.cricket(); this.cricketTimer = 2 + Math.random() * 5; }

      // akhir shift 03.00
      if (this.clock.closed && this.state === 'playing') this.closeNight(false);
      if (this.state === 'closing') {
        this.closeTimer += dt;
        const busy = this.customers.list.some(c => c.state === 'eating');
        if ((!busy && this.closeTimer > 2.5) || this.closeTimer > 9) this.showSummary();
      }
    } else if (this.state === 'explore') {
      this.explore.update(dt);                       // v0.12: jelajah siang
    } else if (this.state === 'menu' || this.state === 'summary') {
      // di menu, kamera tetap hidup: pelanggan tetap berjalan pelan
      this.customers.list.forEach(c => c.char.update(dt));
    }

    // ambience yang selalu berjalan (juga saat menu)
    if (this.state !== 'paused' && this.state !== 'shop' && this.state !== 'qris') {
      this.weather.update(dt, this.state === 'playing');
      this.cat.update(dt);
      if (this.staff) this.staff.update(dt, this.playing);
      if (this.cook) this.cook.update(dt, this.playing);
      if (this.waiter) this.waiter.update(dt, this.playing);
      if (this.cook || this.kitchen.kokiBowls.length) {
        this.kitchen.orphanKokiBowls();
        const ids = this.ui.readyIds || (this.ui.readyIds = new Set()); ids.clear();
        for (const kb of this.kitchen.kokiBowls) ids.add(kb.c.id);
      }
      this.world.updaters.forEach(fn => fn(dt));
      if (this.traffic) this.traffic.update(dt);
      this.sfx.setScene(this.musicScene());   // v0.20: musik mengikuti suasana
      this.steams.forEach(st => st.update(dt));
      this.facilities.update(dt);
      this.player.update(dt);
      this.world.flame.scale.y = 1 + Math.sin(t * 30) * 0.15;
      if (!(this.explore && this.explore.active)) this.world.bulbs.forEach(b => {
        // kedip mati sesaat ~0,25×/detik (berbasis deltaTime, bukan per-frame)
        if (Math.random() < dt * 0.25) b.dip = 0.08;
        b.dip = Math.max(0, (b.dip || 0) - dt);
        const f = 1 + Math.sin(t * 7 + b.phase) * 0.03 - (b.dip > 0 ? 0.4 : 0);
        const lk = this.night.lightK;                         // mati lampu: bohlam padam
        b.light.intensity = b.base * f * lk;
        b.glow.material.opacity = 0.8 * f * lk;
      });
    }

    this.ui.updateHUD(this.econ, this.explore && this.explore.active ? this.explore.clock : this.clock);
    this.ui.updateStatus(this.events, this.kitchen.gasOut, this.kitchen.burners.filter(b => b.busy).length);
    this.ui.updateExtras(this.weather, this.catBuff, this.customers.dirtySeats().length);
    this.ui.updateEventBadges(this.nobar.active, market.cabaiMult > 1, this.viralToday);
    this.ui.syncDirty(this.customers, this.cleaningSeats, this.camera, this.w, this.h);
    this.ui.syncCtx(this.playing ? this.customers : null, this.cleaningSeats, this.selected, this.ctxExtras());
    this.tutorial.update();
    this.ui.syncBubbles(this.customers.list, this.selected, this.camera, this.w, this.h);
    if (this.backdrop) this.backdrop.update();
    // v0.31: minigame 2D (#mg) menutup layar penuh & buram — jangan render dunia 3D di belakangnya
    // (hemat GPU/baterai, dan timer minigame tidak melambat di HP lemah).
    const mgEl = this._mgEl || (this._mgEl = document.getElementById('mg'));
    if (mgEl && mgEl.classList.contains('show')) return;
    this.vfx.update(dt); this.vfx.render();   // v0.41: pantulan → dunia → bloom
  }

  // =================================================================
  // Upgrade: terapkan semua yang sudah dibeli ke dunia & sistem
  // =================================================================
  applyUpgrades() {
    const e = this.econ;
    setUnlocked(e.unlockedMenu);                       // menu premium
    setDiscovered([...e.recipes]);                     // resep rahasia
    const n = e.burners;                               // tungku kompor
    this.kitchen.setBurnerCount(n);
    for (const b of this.facilities.setBurners(n)) this.steams.push(new Steam(this.scene, b.steamOrigin));
    this.facilities.setFlames(!this.kitchen.gasOut);
    if (e.owns('kipas')) this.facilities.setKipas();
    if (e.owns('tv')) { this.facilities.setTV(); this.facilities.setTVVisible(true); }
    if (e.owns('tenda')) this.facilities.setTenda();
    this.facilities.setTier(e.owns('gerobak4') ? 4 : e.owns('gerobak3') ? 3 : e.owns('gerobak2') ? 2 : 1);   // v0.19
    if (e.owns('terpalsamping')) this.facilities.setTerpalSamping();
    if (e.owns('asisten') && !this.staff) this.staff = new Assistant(this);
    if (!e.owns('asisten') && this.staff) { this.staff.dispose(); this.staff = null; }
    if (e.owns('koki') && !this.cook) this.cook = new Cook(this);
    if (!e.owns('koki') && this.cook) { this.cook.dispose(); this.cook = null; }
    if (e.owns('pelayan') && !this.waiter) this.waiter = new Waiter(this);
    if (!e.owns('pelayan') && this.waiter) { this.waiter.dispose(); this.waiter = null; }
    this.customers.setSeatSpots(e.owns('tenda') ? [...LAYOUT.seats, ...LAYOUT.extraSeats] : LAYOUT.seats);
    this.facilities.setBanner(e.warungName, e.owns('spanduk'));
    applyBranchTheme(this);                            // suasana malam sesuai cabang
    applySkin(this);                                   // tema warung (kosmetik)
    this.facilities.setDecor(e.decor);                 // dekorasi hadiah absen
    this.facilities.setPlaque(e.plaques.length);       // plakat kritikus
    // v0.9: alat camilan → tombol Camilan muncul di bar aksi
    const tools = SHOP.filter(it => it.kind === 'snack' && e.owns(it.id)).map(it => it.id);
    setSnackTools(tools);
    const cb = document.getElementById('btnCamilan');
    if (cb) { cb.hidden = !tools.length; document.getElementById('actions').classList.toggle('five', tools.length > 0); }
    this.ui.setBranchBadge(BRANCHES.slice(0, e.branch + 1), branchInfo(e));
  }

  // =================================================================
  // Toko upgrade
  // =================================================================
  /** @param {Function} [onClose] dipanggil saat toko ditutup (default: lanjut main) */
  openShop(onClose) {
    const resumeTo = this.state === 'playing' || this.state === 'closing' || this.state === 'explore' ? this.state : null;
    if (resumeTo) { this.state = 'shop'; this.sfx.stopBoil(); }
    const close = onClose || (() => {
      this.ui.closeModal();
      if (resumeTo) {
        this.state = resumeTo; this.last = performance.now();
        if (this.kitchen.isBoiling && !this.kitchen.gasOut) this.sfx.startBoil();
      }
    });
    let tab = 'saran';
    const render = () => {
      const e = this.econ;
      const card = (it) => {
        const st = e.shopStatus(it);
        const btn = st === 'owned' && it.kind === 'staff' ? `<button type="button" class="fireBtn" data-fire="${it.id}">Berhentikan</button>`
          : st === 'owned' ? '<span class="own">✓ Terpasang</span>'
          : st === 'locked' ? `<span class="lock">Butuh ${SHOP.find(x => x.id === it.requires)?.name || 'upgrade'}</span>`
          : st === 'branch' ? `<span class="lock">🔒 Buka cabang ${BRANCHES[it.minBranch].icon} dulu</span>`
          : `<button type="button" class="buyBtn" data-buy="${it.id}" ${st === 'poor' ? 'disabled' : ''}>${rp(it.price)}</button>`;
        const save = st === 'poor' ? `<span class="meter"><i style="width:${Math.max(0, e.money / it.price * 100).toFixed(0)}%"></i></span>` : '';
        return `<div class="shopItem ${st}"><span class="sIc">${it.img ? `<img src="${it.img}" alt="">` : it.icon}</span><div class="sTxt"><b>${it.name}</b><small>${it.desc}</small>${save}</div>${btn}</div>`;
      };
      const nameBox = e.owns('spanduk') ? `
        <div class="nameBox"><label for="warungName">Nama warung di spanduk</label>
          <div class="nameRow"><input id="warungName" maxlength="18" value="${e.warungName.replace(/"/g, '')}" autocomplete="off" spellcheck="false">
          <button type="button" class="buyBtn" id="saveName">Pasang</button></div></div>` : '';
      this.ui.modal(shopHTML(this, tab, card, nameBox), [{ label: 'Tutup toko', cls: 'primary', back: true, onClick: close }]);
      const mc = this.ui.el.modalCard;
      mc.className = 'wideCard';
      mc.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; render(); mc.scrollTop = 0; }));
      const gc = mc.querySelector('[data-goal]'); if (gc) gc.addEventListener('click', () => { const x = nextGoal(this); if (!x.shop) goalsScreen(this, () => render(), x.tab || 'utama'); });
      mc.querySelectorAll('[data-buy]').forEach(b => b.addEventListener('click', () => {
        const it = SHOP.find(x => x.id === b.dataset.buy);
        if (!this.econ.buy(it)) return;
        // bonus: bahan pertama untuk menu/alat baru (1 pak gratis)
        for (const [sid, st] of Object.entries(STOCK.items)) if (st.needs === it.id) this.econ.stock[sid] = (this.econ.stock[sid] || 0) + st.pack;
        this.econ.save();
        const br = b.getBoundingClientRect(); this.fx.burst(br.left + br.width / 2, br.top + br.height / 2, 20);
        this.sfx.cash(); track('shop_buy', { id: it.id, day: this.econ.day });
        this.applyUpgrades();
        this.ui.toast(`${it.icon} ${it.name} terpasang!`, 'good');
        render();
        if (it.id === 'spanduk') { tab = 'tema'; render(); } if (it.id === 'spanduk') setTimeout(() => { const inp = mc.querySelector('#warungName'); inp && inp.select(); }, 50);
      }));
      const ex = mc.querySelector('#btnExpand');
      if (ex) ex.addEventListener('click', () => this.confirmExpand(() => render()));
      // tema warung: ganti real-time
      mc.querySelectorAll('[data-skin]').forEach(b => b.addEventListener('click', () => {
        this.econ.skin = b.dataset.skin; this.econ.save(); applySkin(this); this.sfx.good();
        this.ui.toast(`🎨 Tema ${SKINS[b.dataset.skin].name} dipasang`, 'good'); render();
      }));
      mc.querySelectorAll('[data-skinbuy]').forEach(b => b.addEventListener('click', () => {
        const sk = SKINS[b.dataset.skinbuy];
        if (this.econ.money < sk.price) return;
        this.econ.money -= sk.price; this.econ.skinsOwned.add(sk.id); this.econ.skin = sk.id; this.econ.save();
        applySkin(this); this.sfx.cash(); haptic('money');
        this.ui.toast(`🎨 Tema ${sk.name} dibeli & dipasang!`, 'good'); render();
      }));
      mc.querySelectorAll('[data-fire]').forEach(b => b.addEventListener('click', () => {
        const who = SHOP.find(x => x.id === b.dataset.fire);
        this.econ.fire(b.dataset.fire);
        this.applyUpgrades();
        this.ui.toast(`${who ? who.name : 'Pegawai'} diberhentikan`, 'warn');
        render();
      }));
      const save = mc.querySelector('#saveName');
      if (save) save.addEventListener('click', () => {
        this.econ.setWarungName(mc.querySelector('#warungName').value);
        this.applyUpgrades();
        this.sfx.good();
        this.ui.toast(`Spanduk baru: ${this.econ.warungName}`, 'good');
        render();
      });
    };
    render();
  }

  // =================================================================
  // Menu, jeda, laporan harian
  // =================================================================
  showStartMenu() {
    // Absen harian: cek tanggal sistem sekali tiap game dibuka / hari baru
    if (this.login.isDue() && !this.firstNight && !this.loginShownFor && !window.__noLogin) { // __noLogin: hook untuk tes otomatis
      this.loginShownFor = true;
      this.state = 'menu';
      return this.login.show(() => { this.refreshBonuses(); this.showStartMenu(); });
    }
    this.state = 'menu';
    startMenu(this);
  }

  /** Hitung ulang bonus pasif koleksi (hanya saat koleksi berubah, bukan tiap frame). */
  refreshBonuses() {
    this.bonus = bonuses(this.econ.collection);
    // v0.24: bonus permanen dari cerita langganan yang tamat + skill juragan
    if (this.regulars) {
      const p = this.regulars.perks();
      this.bonus = { ...this.bonus, spawn: (this.bonus.spawn || 0) + p.spawn, patience: (this.bonus.patience || 0) + p.patience, tip: (this.bonus.tip || 0) + p.tip };
    }
    if (this.tur) {   // v0.37: sifat kota Tur Nusantara
      const m = this.tur.mods, b = this.bonus; this.tur.apply();
      this.bonus = { ...b, spawn: (b.spawn || 0) + (m.spawn || 0), patience: (b.patience || 0) + (m.patience || 0), tip: (b.tip || 0) + (m.tip || 0) };
    }
    this.econ.costMult = (1 - this.bonus.cost) * (this.skills ? this.skills.costMult : 1);
    this.kitchen.greenBonus = this.bonus.green;
    if (this.skills) { this.kitchen.boilSpeed = this.skills.boilSpeed; this.kitchen.gasMult = this.skills.gasMult; }
  }

  /** v0.24: topping andalan → lebih sering dipesan. */
  applyFeatured() { setFeatured(this.econ.featured || null); }

  /** Bagian "Tema Warung" di Toko. */
  skinsHTML() {
    const e = this.econ;
    return Object.values(SKINS).map(sk => {
      const owned = e.skinsOwned.has(sk.id), active = e.skin === sk.id;
      const btn = active ? '<span class="own">✓ Dipakai</span>'
        : !owned && sk.reward ? `<span class="lock">🏅 ${sk.reward}</span>`
        : owned ? `<button type="button" class="buyBtn" data-skin="${sk.id}">Pakai</button>`
        : `<button type="button" class="buyBtn" data-skinbuy="${sk.id}" ${e.money < sk.price ? 'disabled' : ''}>${rp(sk.price)}</button>`;
      return `<div class="shopItem skin ${active ? 'owned' : ''}"><span class="sw">${sk.swatch.map(c => `<i style="background:${c}"></i>`).join('')}</span>
        <div class="sTxt"><b>${sk.icon} ${sk.name}</b><small>${sk.desc}${sk.id === 'sultan' && !owned ? ' (gratis di absen hari ke-30)' : ''}</small></div>${btn}</div>`;
    }).join('');
  }

  // =================================================================
  // Ekspansi Cabang (prestige)
  // =================================================================
  expansionHTML() {
    const e = this.econ, cur = branchInfo(e), nx = nextBranch(e);
    const badges = BRANCHES.slice(0, e.branch + 1).map(b => b.icon).join(' ');
    if (!nx) return `<div class="expand done"><h4>🏆 Ekspansi Cabang</h4><p>Semua cabang sudah dibuka! ${badges}<br>Bonus harga jual permanen: <b>+${Math.round(e.branch * PRESTIGE.priceBonus * 100)}%</b></p>${e.ended ? `<p>👑 Juragan Warmindo sejak hari ke-${e.endDay} · 🔥 rekor beruntun ${e.bestStreak || 0}</p>` : endingBarHTML(e)}</div>`;
    const k = prestigeProgress(e), ok = canExpand(e);
    return `<div class="expand ${ok ? 'ready' : ''}">
      <h4>🏪 Ekspansi Cabang</h4>
      <p>Sekarang: <b>${cur.icon} ${cur.name}</b> ${e.branch ? `· bonus <b>+${Math.round(e.branch * PRESTIGE.priceBonus * 100)}%</b>` : ''}</p>
      <p>Berikutnya: <b>${nx.icon} ${nx.name}</b> → harga jual semua menu <b>+${Math.round((e.branch + 1) * PRESTIGE.priceBonus * 100)}%</b> permanen</p>
      <div class="meter lg"><i style="width:${(k * 100).toFixed(1)}%"></i></div>
      <small>Omzet di lokasi ini ${rp(e.branchOmzet)} / ${rp(needFor(e))}</small>
      ${daysLeftAtBranch(e) ? `<small>📅 Pemilik ruko baru mau menyewakan setelah warungmu stabil ${PRESTIGE.minDays} hari di sini — <b>${daysLeftAtBranch(e)} hari lagi</b>.</small>` : ''}
      <button type="button" class="buyBtn wide" id="btnExpand" ${ok ? '' : 'disabled'}>${ok ? `Buka Cabang ${nx.name}` : e.branchOmzet < needFor(e) ? `🔒 Butuh omzet ${rp(needFor(e))}` : `🔒 ${daysLeftAtBranch(e)} hari lagi`}</button>
    </div>`;
  }

  confirmExpand(back) {
    const e = this.econ, nx = nextBranch(e);
    if (!nx || !canExpand(e)) return;
    this.ui.modal(`<h2>${nx.icon} Buka Cabang ${nx.name}?</h2>
      <p class="lead">Kamu akan pindah ke lokasi baru.</p>
      <div class="newsItem bad">♻️ <b>Direset:</b> saldo kembali ke ${rp(ECONOMY.startMoney)} dan kompor kembali 1 tungku.</div>
      <div class="newsItem good">⭐ <b>Bonus permanen:</b> harga jual semua menu <b>+${Math.round((e.branch + 1) * PRESTIGE.priceBonus * 100)}%</b>. Upgrade lain, resep, gelar, dan nama warung tetap.</div>
      ${BRANCH_NEWS[nx.id] ? `<div class="newsItem hot">${BRANCH_NEWS[nx.id]}</div>` : ''}`, [
      { label: `Ya, buka cabang!`, cls: 'primary', onClick: () => this.doExpand() },
      { label: 'Nanti dulu', onClick: back },
    ]);
  }

  doExpand() {
    if (!expand(this.econ)) return;
    // tutup hari berjalan: pelanggan & dapur dikosongkan
    this.customers.clearAll(); this.kitchen.reset(); this.events.reset();
    this.applyUpgrades();
    this.checkAch();
    const b = branchInfo(this.econ);
    this.sfx.fanfare(); haptic('achieve'); this.fx.confetti(90);
    this.ui.shout(`${b.icon} CABANG BARU!`);
    this.ui.modal(`<h2>${b.icon} ${b.name}</h2>
      <p class="lead">Selamat! ${this.econ.warungName} resmi buka cabang. Harga jual semua menu sekarang <b>+${Math.round(this.econ.branch * PRESTIGE.priceBonus * 100)}%</b>.</p>`, [
      { label: 'Buka warung di lokasi baru', cls: 'primary', onClick: () => { this.ui.closeModal(); this.startDay(); } },
    ]);
  }

  confirmWipe() {
    this.ui.modal(`<h2>Mulai dari awal?</h2><p class="lead">Semua uang, hari, upgrade, dan nama warung akan dihapus.</p>`, [
      { label: 'Ya, hapus progres', cls: 'primary', onClick: () => { this.econ.wipe(); location.reload(); } },
      { label: 'Batal', onClick: () => this.showStartMenu() },
    ]);
  }

  startDay() {
    track('day_start', { day: this.econ.day, branch: this.econ.branch, money: Math.round(this.econ.money / 1000) });
    // pengaman: shift malam selalu menutup mode jelajah siang (mis. buka cabang dari Toko saat siang)
    if (this.explore && this.explore.active) this.explore.end();
    this.customers.clearAll();
    this.kitchen.reset();
    this.clock.reset(); this.clock.rate = NIGHT_SPEED[this.econ.day] || 1;
    if (!this.econ.tutorialDone && !this.firstNight) this.econ.tutorialDone = true;   // v0.38: keluar di tengah tutorial tidak mengunci fitur
    this.setCombo(0); this.resize();
    this.econ.resetDayStats();
    this.events.reset();
    this.weather.reset();
    this.cleaningSeats.clear();
    this.pendingCleans = [];
    this.qrisQueue = [];
    this.catBuff = 0;
    if (this.staff) this.staff.reset();
    if (this.cook) this.cook.reset();
    if (this.waiter) this.waiter.reset();
    this.nobar.reset();
    this.critic.reset();
    this.online.reset();
    this.night.reset();
    this.spoiled = this.stock.newDay();               // harga grosir baru + sayur layu
    // v0.24
    this.regulars.plan(this.econ.day);
    this.rival.beginDay();
    this.seasons.clear(); this.seasons.claimBonus();
    this.refreshBonuses(); this.applyFeatured();
    // buff "Warung Viral" dari kritikus: berlaku penuh beberapa hari
    this.viralToday = this.econ.viralDays > 0;
    if (this.viralToday) { this.econ.viralDays -= 1; this.econ.save(); }
    this.autosaveT = 0;
    this.selected = null; this.ui.showOrder(null);
    this.quests.ensureForDay(this.econ.day);           // 3 misi baru tiap hari
    this.ui.renderQuests(this.quests);
    if (this.firstNight) {
      this.econ.stock = { ...STOCK.starter }; this.spoiled = {}; market.cabaiMult = 1;
      return this.openWarung();
    }
    this.showNews();
  }

  /** Berita pagi sebelum warung buka: harga cabai & jadwal nobar. */
  showNews() {
    this.state = 'news';
    market.roll();
    const n = market.headline;
    const until = this.nobar.daysUntil();
    const nobarLine = until === 0
      ? '<div class="newsItem hot">⚽ <b>Malam ini Nobar Timnas!</b> Jam 21.00–01.00 warung bakal penuh. Siapkan kompor!</div>'
      : `<div class="newsItem">⚽ Nobar Timnas ${until} hari lagi (hari ke-${this.econ.day + until}).</div>`;
    const cu = this.critic.daysUntil();
    const criticLine = cu === 0
      ? '<div class="newsItem hot">🧐 <b>Kritikus Kuliner datang malam ini!</b> 2 hidangan beruntun, wajib Al Dente. Hadiah: plakat & Warung Viral 2 hari.</div>'
      : `<div class="newsItem">🧐 Kritikus Kuliner ${cu} hari lagi.</div>`;
    const viralLine = this.viralToday ? '<div class="newsItem good">🔥 <b>Warung Viral!</b> Review kritikus bikin pelanggan berdatangan hari ini.</div>' : '';
    const cabai = TOPPINGS.cabai;
    const priceLine = market.cabaiMult !== 1
      ? `<div class="newsItem ${n.kind === 'up' ? 'bad' : 'good'}">🌶️ Modal cabai: ${rp(cabai.cost)} → <b>${rp(market.toppingCost('cabai'))}</b> per porsi (harga jual tetap ${rp(cabai.price)})</div>` : '';
    // v0.9: tagihan bon, sayur layu
    const bonLines = this.night.collectBon();
    const sp = Object.entries(this.spoiled || {});
    const spoilLine = sp.length ? `<div class="newsItem bad">🥀 ${sp.map(([id, n]) => `${n} porsi ${STOCK.items[id].name.toLowerCase()}`).join(', ')} layu & dibuang.</div>` : '';
    this.newsHTML = `
      <div class="paper"><small>KORAN PAGI · Hari ke-${this.econ.day}</small>
        <h2>${n.kind === 'up' ? '📈 ' : n.kind === 'down' ? '📉 ' : '📰 '}${n.title}</h2>
        <p>${n.body}</p></div>
      ${newsDigest(`${UNLOCK_NEWS[this.econ.day] && this.econ.tutorialDone ? `<div class="newsItem good">${UNLOCK_NEWS[this.econ.day]}</div>` : ''}
      ${this.seasons.newsLine()}${this.rival.newsLine()}${this.regulars.newsLine()}${challengeNewsHTML(this.econ)}${viralLine}${this.weekly.newsLine()}${priceLine}${criticLine}${nobarLine}${bonLines}${spoilLine}${this.staffTip()}`)}`;
    this.econ.save();
    this.renderNews();
  }

  /** Tips pagi: tawarkan pegawai jika pemain masih kerja sendirian (v0.10). */
  staffTip() {
    const e = this.econ;
    if (!e.tutorialDone || e.day < 2) return '';
    if (!e.owns('koki')) return `<div class="newsItem">💡 Capek rebus & racik terus? Rekrut <b>👩‍🍳 Mbak Koki</b> di 🛒 Toko → Karyawan (Rp50.000, gaji Rp30.000/hari). Dia masak otomatis sesuai pesanan.</div>`;
    if (!e.owns('pelayan') && e.day >= 4) return `<div class="newsItem">💡 Mau lebih santai? <b>🧑‍💼 Mas Pelayan</b> bisa antar masakan Koki langsung ke meja.</div>`;
    return '';
  }

  /** Layar pagi: berita + ringkasan stok + tombol grosir. */
  renderNews() {
    this.state = 'news';
    const low = this.stock.items().filter(([id]) => this.stock.count(id) <= STOCK.lowWarn);
    const stockLine = `<div class="newsItem ${low.length ? 'bad' : ''}">📦 Stok: ${this.stock.items().map(([id, it]) => `${it.icon}${this.stock.count(id)}`).join(' ')}${low.length ? ` · <b>${low.map(([, it]) => it.name).join(', ')} menipis!</b>` : ''}</div>`;
    const tut = !this.econ.tutorialDone && this.econ.life.served === 0;
    const buttons = [{ label: `Buka ${this.econ.warungName}`, cls: 'primary', onClick: () => this.openWarung() }];
    // v0.24: atur harga & brosur lawan saingan
    if (!tut) {
      buttons.push({ label: `🏷️ Harga: ${this.pricing.cur.name}`, onClick: () => this.pricing.open(() => this.renderNews()) });
      const rb = this.rival.newsButton(); if (rb) buttons.push(rb);
    }
    if (!tut) buttons.unshift({ label: '🛒 Belanja ke Grosir', cls: low.length ? 'adBtn' : '', onClick: () => this.stock.open(() => this.renderNews()) });
    this.ui.modal(this.newsHTML + stockLine, buttons);
  }

  openWarung() {
    this.ui.closeModal(); this.state = 'playing'; this.last = performance.now();
    this.setShut(false, true);
    // pemain baru (belum pernah melayani & belum lewat tutorial): mulai onboarding
    if (!this.econ.tutorialDone && this.econ.life.served === 0) this.tutorial.start();
    else this.ui.toast(`Hari ke-${this.econ.day} — warung buka!`, 'good');
  }

  // =================================================================
  // Buku Resep & Gelar
  // =================================================================
  openBook() {
    const resumeTo = this.state === 'playing' || this.state === 'closing' ? this.state : null;
    const back = this.state; // menu / summary / dll
    if (resumeTo) { this.state = 'book'; this.sfx.stopBoil(); }
    const close = () => {
      this.ui.closeModal();
      if (resumeTo) { this.state = resumeTo; this.last = performance.now(); if (this.kitchen.isBoiling && !this.kitchen.gasOut) this.sfx.startBoil(); }
      else if (back === 'menu') this.showStartMenu();
      else if (back === 'summary') this.showSummaryAgain();
    };
    const e = this.econ;
    const comp = (r) => r.drink ? r.mix.map(m => `<span class="ing">${SACHETS[m].icon} ${SACHETS[m].name}</span>`).join('')
      : `<span class="ing">${r.noodle ? NOODLES[r.noodle].icon + ' ' + NOODLES[r.noodle].name : '🍜 Mie apa saja'}</span>` + r.toppings.map(t => `<span class="ing">${TOPPINGS[t].icon} ${TOPPINGS[t].name}</span>`).join('');
    const render = (tab) => {
      const recipes = RECIPES.map(r => {
        const found = e.recipes.has(r.id);
        const leak = !found && (e.hints || []).includes(r.id);   // v0.24: bocoran dari pelanggan langganan
        if (leak) return `<div class="rcp leak"><span class="rIc">🤫</span><div><b>${r.name} <small>(bocoran)</small></b><div class="ings">${comp(r)}</div></div><span class="rPrice">${rp(r.price)}</span></div>`;
        const missing = r.drink ? [] : r.toppings.filter(t => !isAvail(TOPPINGS[t])).map(t => TOPPINGS[t].name);
        return found
          ? `<div class="rcp found"><span class="rIc">${r.img ? `<img src="${r.img}" alt="">` : r.icon}</span><div><b>${r.name}</b><div class="ings">${comp(r)}</div></div><span class="rPrice">${rp(r.price)}</span></div>`
          : `<div class="rcp"><span class="rIc">❓</span><div><b>??? Resep Rahasia</b><small>${r.hint}</small>${missing.length ? `<small class="need">Butuh: ${missing.join(', ')} (beli di Toko)</small>` : ''}</div></div>`;
      }).join('');
      const ach = ACHIEVEMENTS.map(a => `<div class="achRow ${e.achievements.has(a.id) ? 'got' : ''}"><span>${e.achievements.has(a.id) ? a.icon : '🔒'}</span><div><b>${a.title}</b><small>${a.desc}</small></div></div>`).join('');
      this.ui.modal(`
        <h2>📖 Buku Warung</h2>
        <div class="tabs"><button type="button" class="tab ${tab === 'resep' ? 'on' : ''}" data-tab="resep">Resep ${e.recipes.size}/${RECIPES.length}</button>
          <button type="button" class="tab ${tab === 'langganan' ? 'on' : ''}" data-tab="langganan">👥 Langganan</button>
          <button type="button" class="tab ${tab === 'gelar' ? 'on' : ''}" data-tab="gelar">Gelar ${e.achievements.size}/${ACHIEVEMENTS.length}</button></div>
        ${tab === 'resep'
          ? `<p class="hint2">Racik kombinasi yang tepat di nampan (atau campur 2 saset lewat Minum → Racik Campuran) untuk membuka menu spesial berharga mahal.</p><div class="rcps">${recipes}</div>`
          : tab === 'langganan' ? `<p class="hint2">Pelanggan tetap datang bergiliran. Mulai kunjungan ke-2 mereka cuma bilang <b>"yang biasa"</b> — sajikan pesanan favoritnya untuk lanjut cerita.</p><div class="rcps">${this.regulars.bookHTML()}</div>`
          : `<div class="achList">${ach}</div>`}`,
        [{ label: 'Tutup', cls: 'primary', onClick: close }]);
      this.ui.el.modalCard.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => render(b.dataset.tab)));
    };
    render('resep');
  }

  // =================================================================
  // Mode Foto: sembunyikan HUD, tampilkan kartu statistik siap screenshot
  // =================================================================
  photoMode() {
    const resumeTo = this.state === 'playing' || this.state === 'closing' ? this.state : null;
    if (resumeTo) { this.state = 'photo'; this.sfx.stopBoil(); }
    const e = this.econ, L = e.life;
    const stars = '★'.repeat(Math.round(e.rating)) + '☆'.repeat(5 - Math.round(e.rating));
    const titles = ACHIEVEMENTS.filter(a => e.achievements.has(a.id)).slice(-3).reverse();
    const ups = SHOP.filter(it => e.owns(it.id)).map(it => it.icon).join(' ');
    const card = document.getElementById('photoCard');
    card.innerHTML = `
      <button type="button" class="photoClose" aria-label="Tutup mode foto">✕</button>
      <button type="button" class="photoToggle">Sembunyikan kartu</button>
      <div class="pc">
        <div class="pcHead"><img class="pcPor" src="assets/ui/por_juragan.png" alt=""><small>WARMINDO SIMULATOR 2.5D</small><b>${e.warungName}</b><span>Hari ke-${e.day} · ${stars} ${e.rating.toFixed(1)}</span>
          <span class="pcBranch">${BRANCHES.slice(0, e.branch + 1).map(b => b.icon).join(' ')} ${branchInfo(e).name}</span></div>
        <div class="pcGrid">
          <div><b>${L.served}</b><small>porsi terjual</small></div>
          <div><b>${rp(e.money)}</b><small>saldo warung</small></div>
          <div><b>${L.perfect}</b><small>sajian sempurna</small></div>
          <div><b>${e.recipes.size}/${RECIPES.length}</b><small>resep rahasia</small></div>
        </div>
        ${titles.length ? `<div class="pcTitles">${titles.map(a => `<span>${a.icon} ${a.title}</span>`).join('')}</div>` : '<div class="pcTitles"><span>🍜 Calon Raja Micin</span></div>'}
        ${ups ? `<div class="pcUps">${ups}</div>` : ''}
        <div class="pcFoot">${L.fiveStar} review bintang 5 · ${L.goals} gol nobar · ${L.catFed}× kasih makan si Oren</div>
        <div class="pcFoot">🏆 ${e.plaques.length} plakat kritikus · 📸 koleksi ${e.collection.size}/${COLLECTION.length} · 🎨 ${activeSkin(e).name}</div>
      </div>`;
    document.body.classList.add('photo');
    this.sfx.shutter(); this.ui.flash();
    card.querySelector('.photoToggle').onclick = (ev) => {
      card.classList.toggle('bare');
      ev.target.textContent = card.classList.contains('bare') ? 'Tampilkan kartu' : 'Sembunyikan kartu';
    };
    card.querySelector('.photoClose').onclick = () => {
      document.body.classList.remove('photo');
      card.classList.remove('bare');
      if (resumeTo) { this.state = resumeTo; this.last = performance.now(); if (this.kitchen.isBoiling && !this.kitchen.gasOut) this.sfx.startBoil(); }
    };
  }

  pause() {
    if (this.state !== 'playing' && this.state !== 'closing' && this.state !== 'explore') return;
    const prev = this.state;
    this.state = 'paused';
    this.sfx.stopBoil();
    this.econ.save();
    const resume = () => {
      this.ui.closeModal(); this.state = prev; this.last = performance.now();
      if (this.kitchen.isBoiling && !this.kitchen.gasOut) this.sfx.startBoil();
    };
    this.jedaSiang = prev === 'explore';
    pauseMenu(this, prev, resume);
  }

  /** Jam 03.00: Laporan Keuangan Harian + simpan otomatis + tombol iklan "Gandakan 2x". */
  showSummary() {
    this.state = 'summary';
    this.townBuff = 0;                                 // promosi siang hanya berlaku semalam
    const e = this.econ, s = e.stats;
    const dayDone = e.day;
    // gaji harian semua pegawai (field `wage` di item SHOP)
    const crew = SHOP.filter(it => it.kind === 'staff' && it.wage && e.owns(it.id));
    for (const it of crew) e.spendOther('wage', it.wage);
    const income = s.revenue + s.tips;
    const other = s.gas + s.sawer + (s.lilin || 0) + (s.denda || 0);
    const net = income - s.cost - (s.grosir || 0) - other - s.wage;
    const dRating = e.rating - e.ratingStart;
    if (market.cabaiMult > 1 && net > 0) e.bump('cabaiProfit');
    this.prevBest = e.life.bestNet || 0;
    e.life.bestNet = Math.max(e.life.bestNet || 0, net);
    const rivalHTML = this.rival.endNight();   // v0.24: sebelum closeDay (hari belum bertambah) & sebelum cek gelar
    this.checkAch();
    this.jalur.onEvent('night');          // v0.37
    e.closeDay();                         // hari +1 lalu disimpan ke localStorage
    const saved = (() => { try { return !!localStorage.getItem(ECONOMY.saveKey); } catch (err) { return false; } })();
    const row = (a, b, cls = '') => `<div class="sRow ${cls}"><span>${a}</span><b>${b}</b></div>`;
    const note = (a, b) => `<span class="nt">${a} <b>${b}</b></span>`;
    track('shift_end', { day: dayDone, served: s.served || 0, lost: s.lost || 0, net_k: Math.round(net / 1000), rating: Math.round(e.rating * 10) / 10 });
    const challengeHTML = evaluateChallenge(e, s, net, dayDone) + rivalHTML;   // v0.19: Mode Juragan · v0.24 saingan
    this.seasons.clear();
    let doubled = false, fresh = true;
    const best = net > 0 && dayDone > 1 && net >= (e.life.bestNet || 0) && this.prevBest !== undefined && net > this.prevBest;

    const render = () => {
      const buttons = [];
      // Rewarded ad: gandakan keuntungan bersih (sekali per laporan, hanya jika untung)
      if (net > 0 && !doubled && adLeft('laporan')) buttons.push({ label: `📺 Gandakan Keuntungan 2× (+${rp(net)})`, cls: 'adBtn', onClick: () => {
        showRewardedAd(() => {
          doubled = true;
          e.money += net; s.adBonus = net; e.bump('ads'); e.save();
          this.sfx.cash(); haptic('money'); this.ui.shout(`+${rp(net)}`);
          render();
        }, { reason: `Gandakan keuntungan +${rp(net)}`, place: 'laporan' });
      } });
      buttons.push({ label: this.exploreEnabled ? `🌅 Lanjut ke Pagi Hari ke-${e.day}` : `Buka Hari ke-${e.day}`, cls: 'primary', onClick: () => { this.ui.closeModal(); this.nextDay(); } });
      buttons.push({ label: '🛒 Toko Upgrade', onClick: () => this.openShop(() => this.showSummaryAgain(dayDone)) });
      // v0.38: 3 malam pertama — tunjukkan upgrade pertama yang sudah terbeli
      const up = dayDone <= 3 ? recommend(e, 1)[0] : null;
      if (up && up.price <= e.money) buttons.push({ label: `🛒 Beli ${up.name} (${rp(up.price)})`, cls: 'okBtn', onClick: () => this.openShop(() => this.showSummaryAgain(dayDone)) });
      const due = this.jalur.claimable + (this.seasons.ready ? 1 : 0) + (this.tur.ready ? 1 : 0);
      if (due) buttons.push({ label: `🎁 Ambil ${due} hadiah`, cls: 'okBtn', onClick: () => goalsScreen(this, () => render()) });
      const sp = this.skills.st.pts;
      buttons.push({ label: sp ? `🎓 Skill (${sp} poin!)` : '🎓 Skill Juragan', cls: sp ? 'adBtn' : '', onClick: () => this.skills.open(() => this.showSummaryAgain(dayDone)) });
      this.ui.modal(`
        <h2>Laporan Keuangan Harian</h2>
        <p class="lead">${e.warungName} · ${branchInfo(e).icon} ${branchInfo(e).name} · Hari ke-${dayDone}</p>
        <div class="summary">
          ${row('Total pendapatan', rp(income))}
          ${s.tips ? row('&nbsp;&nbsp;termasuk tip', rp(s.tips), 'sub') : ''}
          ${e.branch ? row(`&nbsp;&nbsp;bonus cabang +${Math.round(e.branch * PRESTIGE.priceBonus * 100)}% harga`, '✓', 'sub') : ''}
          ${s.grosir ? row('Belanja grosir (jadi stok)', '−' + rp(s.grosir)) : ''}
          ${row('&nbsp;&nbsp;sisa stok di gerobak, senilai', '±' + rp(this.stock.value()), 'sub')}
          ${row('Bahan eceran & kemasan', '−' + rp(s.cost))}
          ${other ? row('Pengeluaran lain (gas, sawer, lilin, denda)', '−' + rp(other)) : ''}
          ${s.wage ? row(`Gaji pegawai (${crew.map(it => it.icon).join('')})`, '−' + rp(s.wage)) : ''}
          ${row('Keuntungan bersih', rp(net), 'total ' + (net >= 0 ? 'pos' : 'neg'))}
          ${doubled ? row('📺 Bonus iklan (2×)', '+' + rp(net), 'pos') : ''}
          ${s.questReward ? row('🎯 Hadiah misi', '+' + rp(s.questReward), 'pos') : ''}
          ${row('Rating', `★ ${e.rating.toFixed(1)} <small class="${dRating >= 0 ? 'up' : 'down'}">${dRating >= 0 ? '▲' : '▼'} ${Math.abs(dRating).toFixed(1)}</small>`)}
        </div>
        <div class="notes">
          ${note('Dilayani', s.served)}${note('Sempurna', s.perfect)}${note('Kabur', s.lost)}
          ${s.viral ? note('Viral', s.viral + '×') : ''}${s.scamCaught ? note('QRIS palsu ketahuan', s.scamCaught) : ''}
          ${s.scam ? note('Kena tipu', rp(s.scam)) : ''}
          ${s.wet ? note('Kehujanan', s.wet) : ''}${s.cleaned ? note('Meja dibersihkan', s.cleaned) : ''}
          ${s.online ? note('📦 Online', s.online) : ''}${s.onlineLost ? note('Online batal', s.onlineLost) : ''}${s.snacks ? note('🍞 Camilan', s.snacks) : ''}
          ${s.closedEarly ? note('🌙 Tutup awal', s.closedEarly) : ''}${s.bonNew ? note('📒 Bon baru', rp(s.bonNew)) : ''}${s.bonPaid ? note('Bon dibayar', rp(s.bonPaid)) : ''}${s.denda ? note('👮 Denda razia', rp(s.denda)) : ''}
        </div>
        ${goalCard(this)}
        ${challengeHTML}
        <p class="saved">Saldo ${rp(e.money)} · ${saved ? '💾 Progres tersimpan otomatis' : '⚠️ Penyimpanan tidak tersedia di browser ini'}</p>`, buttons);
      this.ui.el.modalCard.className = 'sumCard';
      if (fresh) {   // v0.38: laba dihitung naik + rekor
        fresh = false;
        const b = this.ui.el.modalCard.querySelector('.sRow.total b'), t0 = performance.now(); let n = 0;
        const run = () => { const k = Math.min(1, (performance.now() - t0) / 900), v = net * (1 - Math.pow(1 - k, 3)); if (!b || !b.isConnected) return; b.textContent = k < 1 ? rp(Math.round(v / 100) * 100) : rp(net); if (k < 1) { if (++n % 4 === 0) this.sfx.tick(); requestAnimationFrame(run); } else if (net > 0) { this.sfx.cash(); if (best) { b.insertAdjacentHTML('beforebegin', '<em class="rekor">REKOR!</em>'); this.fx.confetti(60); } } };
        run();
      }
      const back = () => render(), gc = this.ui.el.modalCard.querySelector('[data-goal]');
      if (gc) gc.addEventListener('click', () => { const x = nextGoal(this); x.shop ? this.openShop(back) : goalsScreen(this, back, x.tab || 'utama'); });
    };
    if (endingReady(e)) { track('ending', { day: e.day - 1 }); showEnding(this, render); }   // v0.19: tamat → layar Juragan dulu, lalu laporan
    else render();
  }

  /**
   * v0.20: suasana musik saat ini. Minigame > hujan > pasar (siang) / jam sibuk (malam).
   * "Ramai" memakai histeresis supaya musik tidak bolak-balik: mulai ≥5 pelanggan menunggu, selesai ≤2.
   */
  musicScene() {
    const mg = document.getElementById('mg');
    if (mg && mg.classList.contains('show')) return 'minigame';
    const day = this.explore && this.explore.active;
    if (!day && this.customers && this.customers.hooks.getRain && this.customers.hooks.getRain() > 0) return 'hujan';
    if (day) return this.explore.zone && this.explore.zone.id === 'pasar' && !this.explore.inRoom ? 'pasar' : 'siang';
    const waiting = this.customers ? this.customers.list.filter(c => ['waiting', 'queued', 'toQueue', 'arriving'].includes(c.state)).length : 0;
    if (waiting >= 5) this.rush = true; else if (waiting <= 2) this.rush = false;
    return this.rush ? 'ramai' : 'malam';
  }

  /** v0.20: cadangan progres — salin kode / pulihkan dari kode (untuk ganti HP). */
  async showBackup(back) {
    this.econ.save();
    const code = await makeBackupCode();
    const e = this.econ;
    this.ui.modal(`<h2>💾 Cadangan Progres</h2>
      ${nativeBackup() ? '<div class="newsItem good">☁️ Progres juga ikut <b>Cadangan Google</b> di HP ini, kira-kira sekali sehari, bila fitur itu aktif (Setelan HP → Google → Cadangan).</div>' : ''}
      <p class="lead">Simpan kode ini di tempat aman (misalnya kirim WhatsApp ke diri sendiri). Di HP baru, buka menu ini lalu pilih <b>Pulihkan</b>.</p>
      ${code ? `<textarea id="bkCode" class="bkCode" readonly rows="4">${code}</textarea>
      <small>Isi: hari ke-${e.day}, saldo ${rp(e.money)}, lokasi ke-${e.branch + 1} dari 4. ${code.length.toLocaleString('id-ID')} karakter.</small>` : '<p>Belum ada progres untuk dicadangkan.</p>'}`, [
      ...(code ? [{ label: '📋 Salin kode', cls: 'primary', onClick: async () => {
        const ta = document.getElementById('bkCode');
        let ok = false;
        try { await navigator.clipboard.writeText(code); ok = true; } catch { /* pakai cara lama */ }
        if (!ok && ta) { ta.focus(); ta.select(); try { ok = document.execCommand('copy'); } catch { ok = false; } }
        this.ui.toast(ok ? '✅ Kode disalin — simpan baik-baik!' : 'Tekan lama kotak kode lalu pilih Salin', ok ? 'good' : 'warn');
      } }] : []),
      { label: '📥 Pulihkan dari kode', onClick: () => this.showRestore(back) },
      { label: 'Kembali', back: true, onClick: () => { this.ui.closeModal(); back && back(); } },
    ]);
  }

  showRestore(back) {
    this.ui.modal(`<h2>📥 Pulihkan Progres</h2>
      <p class="lead">Tempel kode cadangan di bawah. <b>Progres di perangkat ini akan diganti.</b></p>
      <textarea id="bkIn" class="bkCode" rows="4" placeholder="WSIM1.z.…"></textarea>
      <p id="bkErr" class="bkErr"></p>`, [
      { label: '✅ Pulihkan', cls: 'primary', onClick: async () => {
        const err = document.getElementById('bkErr');
        try {
          const { raw, data } = await readBackupCode(document.getElementById('bkIn').value);
          this.ui.modal(`<h2>Ganti progres?</h2><p class="lead">Kode berisi <b>hari ke-${data.day}</b>, saldo <b>${rp(data.money)}</b>${data.warungName ? `, warung <b>${data.warungName.replace(/[<>&"]/g, '')}</b>` : ''}. Progres di perangkat ini akan hilang.</p>`, [
            { label: 'Ya, pulihkan', cls: 'primary', onClick: () => { restoreBackup(raw); this.ui.toast('Progres dipulihkan, memuat ulang…', 'good'); setTimeout(() => location.reload(), 400); } },
            { label: 'Batal', back: true, onClick: () => this.showRestore(back) },
          ]);
        } catch (ex) { if (err) err.textContent = '⚠️ ' + ex.message; }
      } },
      { label: 'Kembali', back: true, onClick: () => this.showBackup(back) },
    ]);
  }

  /** v0.17.1: kebijakan privasi (dibaca dari privacy.html, ditampilkan di dalam game). */
  async showPrivacy(back) {
    let html = '<p>Memuat…</p>';
    try { const t = await (await fetch('privacy.html')).text(); const m = t.match(/<article[^>]*>([\s\S]*)<\/article>/); if (m) html = m[1]; } catch (e) { html = '<p>Kebijakan privasi tidak dapat dimuat.</p>'; }
    this.ui.modal(`<div class="privacy">${html}</div>`, [{ label: 'Tutup', cls: 'primary', onClick: () => { this.ui.closeModal(); back && back(); } }]);
  }

  /** v0.36: kredit pembuat & lisensi aset pihak ketiga (CC-BY WAJIB mencantumkan pembuat, tautan, lisensi, dan perubahan). */
  showCredits(back) {
    const a = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
    this.ui.modal(`<div class="privacy credits"><h2>🙏 Kredit & Lisensi</h2>
      <p><b>Warmindo Simulator</b> v${APP_VERSION}<br>Ide, arahan & produksi: Fermi Mirza</p>
      <h3>🚗 Model mobil</h3>
      <p>"24 urban cars" oleh ${a('https://sketchfab.com/zairiq-123', 'zairiq-123')} — ${a('https://sketchfab.com/3d-models/24-urban-cars-8f40c2af32694dff8fae5cf3528d0636', 'Sketchfab')}, lisensi ${a('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}.<br>Diubah: dipilih 19 model, diputar, diskalakan, dan materialnya disederhanakan.</p>
      <h3>🎨 Gambar, tokoh & musik</h3>
      <p>Sebagian gambar dan model 3D dibuat dengan bantuan AI (Google Gemini dan Tencent AI), lalu diolah di Blender. Musik dibuat khusus untuk game ini; efek suara dibuat dengan ElevenLabs.</p>
      <h3>🧩 Perangkat lunak & font</h3>
      <p>Three.js (MIT) · Capacitor & plugin resminya (MIT) · Capacitor Community AdMob (MIT) · Baloo 2 (SIL OFL 1.1)</p>
      <details data-lic="three.js-LICENSE"><summary>Teks lisensi Three.js</summary><pre>Memuat…</pre></details>
      <details data-lic="baloo-2-OFL"><summary>Teks lisensi Baloo 2</summary><pre>Memuat…</pre></details>
      <p class="hint2">Semua tokoh, warung, dan layanan ojek di game ini fiktif.</p></div>`,
    [{ label: 'Kembali', cls: 'primary', onClick: () => { this.ui.closeModal(); back && back(); } }]);
    document.querySelectorAll('.credits details[data-lic]').forEach(d => d.addEventListener('toggle', async () => {
      const pre = d.querySelector('pre'); if (!d.open || d.dataset.ok) return;
      try { const r = await fetch(`licenses/${d.dataset.lic}.txt`); if (!r.ok) throw 0; pre.textContent = await r.text(); d.dataset.ok = 1; } catch (e) { pre.textContent = 'Teks lisensi tidak dapat dimuat.'; }
    }));
  }

  /** v0.17.1: laporan masalah — salin log galat lokal untuk dikirim ke pengembang. */
  showBugReport(back) {
    const n = errLog.list().length;
    this.ui.modal(`<h2>🐞 Laporkan Masalah</h2>
      <p class="lead">Versi ${APP_VERSION}. ${n ? `Ada <b>${n}</b> catatan galat tersimpan di HP ini.` : 'Belum ada galat tercatat 👍'}</p>
      <textarea class="bugLog" readonly>${(errLog.text() + '\n\n' + summaryText()).replace(/</g, '&lt;')}</textarea>
      <p class="hint2">Salin log ini lalu kirimkan bersama cerita singkat masalahnya. Log tidak berisi data pribadi.</p>`, [
      { label: '📋 Salin log', cls: 'primary', onClick: async () => { try { await navigator.clipboard.writeText(errLog.text() + '\n\n' + summaryText()); this.ui.toast('Log disalin ✅', 'good'); } catch (e) { const ta = document.querySelector('.bugLog'); ta && ta.select(); document.execCommand && document.execCommand('copy'); this.ui.toast('Log disalin', 'good'); } } },
      { label: '🧹 Hapus log', onClick: () => { errLog.clear(); this.showBugReport(back); } },
      { label: 'Kembali', onClick: () => { this.ui.closeModal(); back && back(); } },
    ]);
  }

  /** v0.18: statistik lokal — omzet, pengeluaran & pelanggan 7 hari terakhir + seumur hidup. */
  showStats(back) {
    const e = this.econ, H = (e.history || []).slice(-7), L = e.life;
    const max = Math.max(1, ...H.map(h => Math.max(h.rev, h.exp)));
    const bars = H.length ? H.map(h => `<div class="stDay"><div class="stBars"><i class="rev" style="height:${(h.rev / max * 100).toFixed(0)}%"></i><i class="exp" style="height:${(h.exp / max * 100).toFixed(0)}%"></i></div><b>H${h.d}</b><small>${h.served}👥</small></div>`).join('')
      : '<p class="lead">Belum ada data. Selesaikan satu malam dulu ya!</p>';
    const sum = H.reduce((a, h) => ({ rev: a.rev + h.rev, exp: a.exp + h.exp, sv: a.sv + h.served, lost: a.lost + h.lost }), { rev: 0, exp: 0, sv: 0, lost: 0 });
    const avg = H.length ? Math.round((sum.rev - sum.exp) / H.length) : 0;
    const keep = sum.sv + sum.lost ? Math.round(sum.sv / (sum.sv + sum.lost) * 100) : 0;
    this.ui.modal(`<h2>📊 Statistik Warung</h2>
      <div class="stChart">${bars}</div>
      <p class="stLegend"><span class="rev">■</span> Pemasukan <span class="exp">■</span> Pengeluaran</p>
      <ul class="stList">
        <li>Laba bersih rata-rata/hari (7 hari): <b>${rp(avg)}</b></li>
        <li>Pelanggan terlayani: <b>${keep}%</b> (${sum.sv} dilayani, ${sum.lost} pergi)</li>
        <li>Total dilayani seumur hidup: <b>${L.served}</b> · bintang 5: <b>${L.fiveStar}</b></li>
        <li>Total pendapatan seumur hidup: <b>${rp(L.earned)}</b> · laba terbaik: <b>${rp(L.bestNet)}</b></li>
      </ul><small>Data hanya disimpan di HP ini.</small>`, [
      { label: 'Kembali', onClick: () => { this.ui.closeModal(); back && back(); } },
    ]);
  }

  /** Setelah dari toko: kembali ke layar ringkas sebelum buka hari berikutnya. */
  showSummaryAgain() {
    this.state = 'summary';
    this.ui.modal(`<h2>Siap buka lagi?</h2><p class="lead">${this.econ.warungName} · Saldo ${rp(this.econ.money)}</p>`, [
      { label: this.exploreEnabled ? `🌅 Lanjut ke Pagi Hari ke-${this.econ.day}` : `Buka Hari ke-${this.econ.day}`, cls: 'primary', onClick: () => { this.ui.closeModal(); this.nextDay(); } },
      { label: '🛒 Toko Upgrade', onClick: () => this.openShop(() => this.showSummaryAgain()) },
    ]);
  }
}
