// v0.33.1: LAB SIMULASI LALU LINTAS — alat uji di PC (tekan F9). Tidak terlihat oleh pemain biasa.
// Fitur: tambah kendaraan per jenis, kecepatan waktu (jeda/0.25x/1x/3x/8x), kotak tabrakan
// (hijau = aman, merah = saling tembus), penghitung & log tabrakan, kamera Normal/Atas/Jalan + geser,
// paksa semua kendaraan HD / model lama.
import * as THREE from './vendor/three.module.min.js';

let LAB = null;

export function toggleSimLab(game) {
  if (!game || !game.traffic) { alert('Lab Simulasi butuh lalu lintas aktif (buka game sampai jalan raya tampil).'); return; }
  if (LAB) { LAB.close(); LAB = null; } else LAB = new SimLab(game);
}
export function simLab() { return LAB; }

const SPEEDS = [0, 0.25, 1, 3, 8];
const TYPES = [['angkot', '🚐 Angkot'], ['mobil', '🚗 Mobil'], ['bajaj', '🛺 Bajaj'], ['becak', '🚲 Becak'], ['motor', '🛵 Motor'], ['pickup', '🛻 Pikap'], ['sepeda', '🚴 Sepeda'], ['bakso', '🍜 Bakso']];

class SimLab {
  constructor(game) {
    this.g = game; this.T = game.traffic;
    this.speed = 1; this.boxes = true; this.cam = 'normal'; this.camX = 0; this.camAuto = true;
    this.hits = 0; this.active = new Set(); this.log = [];
    this.helpers = new Map();
    this.boxGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
    this.matOk = new THREE.LineBasicMaterial({ color: 0x35e07a, depthTest: false, transparent: true, opacity: 0.9 });
    this.matHit = new THREE.LineBasicMaterial({ color: 0xff3040, depthTest: false });
    // --- bungkus update lalu lintas (kecepatan waktu + deteksi tabrakan)
    this.origUpdate = this.T.update;
    const self = this;
    this.T.update = function (dt) {
      if (self.speed > 0) {
        const total = dt * self.speed; const n = Math.max(1, Math.ceil(total / 0.05));
        for (let i = 0; i < n; i++) self.origUpdate.call(this, total / n);
      }
      self.tick();
    };
    // --- bungkus render (kamera lab tanpa mengganggu kamera game)
    const R = game.renderer; this.origRender = R.render;
    R.render = function (scene, camera) {
      if (self.cam === 'normal' || camera !== game.camera) return self.origRender.call(this, scene, camera);
      const p = camera.position.clone(), q = camera.quaternion.clone();
      const x = self.camX;
      if (self.cam === 'atas') { camera.position.set(x, 34, 8.6); camera.lookAt(x, 0, 8.1); }
      else { camera.position.set(x - 3, 1.4, 17.5); camera.lookAt(x + 2, 1.0, 7.5); }
      camera.updateMatrixWorld();
      self.origRender.call(this, scene, camera);
      camera.position.copy(p); camera.quaternion.copy(q); camera.updateMatrixWorld();
    };
    this.buildUI();
    this.onKey = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') { this.camX -= 2; this.camAuto = false; this.sync(); }
      if (e.key === 'ArrowRight' || e.key === 'd') { this.camX += 2; this.camAuto = false; this.sync(); }
    };
    window.addEventListener('keydown', this.onKey);
  }

  buildUI() {
    const el = document.createElement('div'); el.id = 'simlab';
    el.innerHTML = `
      <style>
        #simlab{position:fixed;top:8px;right:8px;z-index:99999;width:300px;max-height:calc(100vh - 16px);overflow:auto;
          background:rgba(18,20,28,.94);color:#eee;font:12px/1.35 system-ui,sans-serif;border:1px solid #3a3f52;border-radius:10px;padding:10px;box-shadow:0 6px 24px #0008}
        #simlab h3{margin:0 0 6px;font-size:14px;color:#ffd166;display:flex;justify-content:space-between;align-items:center}
        #simlab .row{display:flex;flex-wrap:wrap;gap:4px;margin:4px 0 8px}
        #simlab button{background:#2a2f40;color:#eee;border:1px solid #454b62;border-radius:6px;padding:4px 7px;font:inherit;cursor:pointer}
        #simlab button:hover{background:#384059} #simlab button.on{background:#ffd166;color:#222;border-color:#ffd166}
        #simlab .lbl{color:#9aa3bd;font-size:11px;margin-top:2px}
        #simlab .stat{display:grid;grid-template-columns:1fr auto;gap:2px 8px;background:#0e1018;border-radius:6px;padding:6px 8px;margin:4px 0 8px}
        #simlab .big{font-size:16px;font-weight:700} #simlab .red{color:#ff5a66} #simlab .grn{color:#35e07a}
        #simlab .log{background:#0e1018;border-radius:6px;padding:6px 8px;min-height:34px;font-family:ui-monospace,monospace;font-size:11px;white-space:pre-wrap}
        #simlab input[type=range]{width:100%}
      </style>
      <h3>🧪 Lab Simulasi Lalu Lintas <button data-a="close" title="Tutup (F9)">✕</button></h3>
      <div class="stat">
        <span>Kendaraan aktif</span><b data-s="n">0</b>
        <span>Model HD di jalan</span><b data-s="hd">0</b>
        <span>Saling tembus sekarang</span><b data-s="now" class="big grn">0</b>
        <span>Total tabrakan tercatat</span><b data-s="tot" class="big grn">0</b>
      </div>
      <div class="lbl">⏱️ Kecepatan waktu</div>
      <div class="row" data-g="speed">${SPEEDS.map(s => `<button data-speed="${s}">${s === 0 ? '⏸ Jeda' : s + '×'}</button>`).join('')}</div>
      <div class="lbl">➕ Tambah kendaraan (muncul di luar layar, lalu lewat)</div>
      <div class="row">${TYPES.map(([t, n]) => `<button data-add="${t}">${n}</button>`).join('')}</div>
      <div class="row"><button data-a="rush">🚦 Jam sibuk +10</button><button data-a="jam">💥 Uji macet (4 dekat)</button><button data-a="clear">🧹 Hapus tambahan</button></div>
      <div class="lbl">🎨 Model kendaraan</div>
      <div class="row" data-g="model"><button data-model="mix">Campur (seperti game)</button><button data-model="hd">Semua HD</button><button data-model="old">Semua lama</button></div>
      <div class="lbl">📦 Kotak tabrakan</div>
      <div class="row" data-g="box"><button data-box="1">Tampil</button><button data-box="0">Sembunyi</button></div>
      <div class="lbl">🎥 Kamera</div>
      <div class="row" data-g="cam"><button data-cam="normal">Normal</button><button data-cam="atas">Atas</button><button data-cam="jalan">Jalan</button></div>
      <div class="lbl">↔️ Geser kamera (Atas/Jalan) — atau tombol ←/→</div>
      <input type="range" min="-60" max="60" step="1" value="0" data-a="camx">
      <div class="row"><button data-a="follow" class="on">Ikuti otomatis</button></div>
      <div class="lbl">📝 Log tabrakan terakhir</div>
      <div class="log" data-s="log">Belum ada.</div>
      <div class="lbl" style="margin-top:6px">Tekan F9 untuk menutup. Hijau = aman · Merah = dua kendaraan saling tembus.</div>`;
    document.body.appendChild(el); this.el = el;
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.speed !== undefined) this.speed = +b.dataset.speed;
      else if (b.dataset.add) this.add(b.dataset.add);
      else if (b.dataset.model) this.setModel(b.dataset.model);
      else if (b.dataset.box !== undefined) { this.boxes = b.dataset.box === '1'; if (!this.boxes) this.clearHelpers(); }
      else if (b.dataset.cam) { this.cam = b.dataset.cam; }
      else if (b.dataset.a === 'close') { toggleSimLab(this.g); return; }
      else if (b.dataset.a === 'rush') { for (let i = 0; i < 10; i++) this.add(TYPES[Math.floor(Math.random() * 6)][0]); }
      else if (b.dataset.a === 'jam') this.jam();
      else if (b.dataset.a === 'clear') this.clearAdded();
      else if (b.dataset.a === 'follow') { this.camAuto = !this.camAuto; }
      this.sync();
    });
    el.querySelector('[data-a=camx]').addEventListener('input', (e) => { this.camX = +e.target.value; this.camAuto = false; this.sync(); });
    this.model = 'mix'; this.sync();
  }

  sync() {
    const q = (s) => this.el.querySelectorAll(s);
    q('[data-speed]').forEach(b => b.classList.toggle('on', +b.dataset.speed === this.speed));
    q('[data-model]').forEach(b => b.classList.toggle('on', b.dataset.model === this.model));
    q('[data-box]').forEach(b => b.classList.toggle('on', (b.dataset.box === '1') === this.boxes));
    q('[data-cam]').forEach(b => b.classList.toggle('on', b.dataset.cam === this.cam));
    q('[data-a=follow]').forEach(b => b.classList.toggle('on', this.camAuto));
    const r = this.el.querySelector('[data-a=camx]'); if (r && +r.value !== Math.round(this.camX)) r.value = Math.round(this.camX);
  }

  VC() { return this.T.vehicles[0].constructor; }

  add(type, dir = Math.random() < 0.5 ? 1 : -1, x = null) {
    const T = this.T; const v = new (this.VC())(T, type, dir);
    if (x === null) {
      x = this.focusX() - dir * 16;
      for (let k = 0; k < 8; k++) {
        if (!T.vehicles.some(o => o.on !== false && o.dir === dir && Math.abs(o.x - x) < (o.len + v.len) / 2 + 1.5)) break;
        x -= dir * 3;
      }
    }
    v.x = x; v.group.position.set(v.x, 0, v.z); v.v = v.vmax * 0.8; v.simAdded = true;
    T.vehicles.push(v); T.setNight(T.night);
    return v;
  }

  /** 4 kendaraan berderet rapat di lajur yang sama, yang depan berhenti → uji jaga jarak/rem. */
  jam() {
    const dir = 1; const x0 = this.focusX() - 6;
    const lead = this.add('angkot', dir, x0 + 9); lead.stopT = 6; lead.v = 0;
    this.add('mobil', dir, x0 + 4.5); this.add('mobil', dir, x0); this.add('bajaj', dir, x0 - 4);
  }

  clearAdded() {
    const T = this.T;
    for (const v of T.vehicles) if (v.simAdded) { T.scene.remove(v.group); const h = this.helpers.get(v); if (h) { T.scene.remove(h); this.helpers.delete(v); } }
    T.vehicles = T.vehicles.filter(v => !v.simAdded);
  }

  setModel(m) {
    this.model = m;
    window.__noHD = m === 'old'; window.__hdAll = m === 'hd';
    const added = new Set(this.T.vehicles.filter(v => v.simAdded).map(v => v.x + ':' + v.type));
    this.clearHelpers();
    this.T.rebuildModels();
    for (const v of this.T.vehicles) if (added.has(v.x + ':' + v.type)) v.simAdded = true;
    if (m === 'mix') { window.__noHD = false; window.__hdAll = false; }
  }

  focusX() {
    const h = this.T.hero; if (h) return h.x;
    const c = this.g.camera; return c ? c.position.x : 0;
  }

  clearHelpers() { for (const h of this.helpers.values()) this.T.scene.remove(h); this.helpers.clear(); }

  tick() {
    const T = this.T; const V = T.vehicles.filter(v => v.on !== false && v.group.visible);
    if (this.camAuto && this.cam !== 'normal') { this.camX = this.focusX(); }
    // tabrakan: kotak len×w di bidang jalan saling tumpang > 8 cm
    const hitSet = new Set(); const now = new Set();
    for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) {
      const a = V[i], b = V[j];
      const ox = (a.len + b.len) / 2 - Math.abs(a.x - b.x), oz = (a.w + b.w) / 2 - Math.abs(a.z - b.z);
      if (ox > 0.08 && oz > 0.08) {
        hitSet.add(a); hitSet.add(b);
        const key = (a.id || (a.id = Math.random().toString(36).slice(2))) + '|' + (b.id || (b.id = Math.random().toString(36).slice(2)));
        now.add(key);
        if (!this.active.has(key)) {
          this.hits++;
          const nm = (v) => v.type + (v.group.userData.hd ? '(HD)' : '');
          const clock = this.g.clock ? `${String(Math.floor(this.g.clock.hour || 0)).padStart(2, '0')}:${String(Math.floor(this.g.clock.minute || 0)).padStart(2, '0')}` : '';
          this.log.unshift(`${clock} ${nm(a)} ↔ ${nm(b)}  x=${a.x.toFixed(1)}  tumpang ${ox.toFixed(2)}×${oz.toFixed(2)} m`);
          this.log.length = Math.min(this.log.length, 8);
        }
      }
    }
    this.active = now;
    // kotak
    if (this.boxes) {
      const alive = new Set(V);
      for (const [v, h] of this.helpers) if (!alive.has(v) || !T.vehicles.includes(v)) { T.scene.remove(h); this.helpers.delete(v); }
      for (const v of V) {
        let h = this.helpers.get(v);
        if (!h) {
          const bb = new THREE.Box3().setFromObject(v.group); v.simH = Math.max(0.6, bb.max.y - bb.min.y);
          h = new THREE.LineSegments(this.boxGeo, this.matOk); h.renderOrder = 999; T.scene.add(h); this.helpers.set(v, h);
        }
        h.material = hitSet.has(v) ? this.matHit : this.matOk;
        h.scale.set(v.len, v.simH, v.w); h.position.set(v.x, v.simH / 2, v.z);
      }
    }
    // statistik (4× per detik cukup)
    const t = performance.now(); if (t - (this.lastUI || 0) < 250) return; this.lastUI = t;
    const s = (k) => this.el.querySelector(`[data-s=${k}]`);
    s('n').textContent = V.length;
    s('hd').textContent = V.filter(v => v.group.userData.hd).length;
    s('now').textContent = now.size; s('now').className = 'big ' + (now.size ? 'red' : 'grn');
    s('tot').textContent = this.hits; s('tot').className = 'big ' + (this.hits ? 'red' : 'grn');
    s('log').textContent = this.log.length ? this.log.join('\n') : 'Belum ada.';
  }

  close() {
    this.T.update = this.origUpdate; this.g.renderer.render = this.origRender;
    this.clearHelpers(); this.el.remove(); window.removeEventListener('keydown', this.onKey);
  }
}
