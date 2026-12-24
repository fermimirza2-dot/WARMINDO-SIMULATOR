// =====================================================================
// ui.js — Semua elemen HTML di atas canvas 3D: HUD, balon pesanan yang
// mengikuti kepala pelanggan, panel pesanan, nampan, tombol aksi,
// bottom-sheet dapur, teks melayang, toast, dan modal.
// =====================================================================
import { ico } from './icons.js';
import * as THREE from 'three';
import { rp } from './economy.js';
import { orderIcons, orderLines, effectiveOrder } from './orders.js';
import { NOODLES, TOPPINGS, DRINKS, SNACKS } from './config.js';
import { QuestSystem } from './quests.js';

const $ = (id) => document.getElementById(id);
const tmpV = new THREE.Vector3();

// Tulis ke DOM hanya jika nilainya berubah (hindari layout/repaint tiap frame)
function setText(el, v) { if (el._t !== v) { el._t = v; el.textContent = v; } }
function setStyle(el, prop, v) { const k = '_s' + prop; if (el[k] !== v) { el[k] = v; el.style[prop] = v; } }
function setHidden(el, v) { if (el.hidden !== v) el.hidden = v; }

export class UI {
  constructor() {
    this.el = {
      money: $('hudMoney'), clock: $('hudClock'), day: $('hudDay'), rating: $('hudRating'),
      shiftBar: $('hudShift'), bubbles: $('bubbles'), floaters: $('floaters'),
      orderPanel: $('orderPanel'), tray: $('trayItems'), sheet: $('sheet'),
      sheetTitle: $('sheetTitle'), sheetBody: $('sheetBody'), toast: $('toast'),
      modal: $('modal'), modalCard: $('modalCard'),
      comfort: $('stComfort'), comfortWrap: $('stComfortWrap'), viral: $('stViral'), gas: $('stGas'),
      eventCard: $('eventCard'), btnKompor: $('btnKompor'), ctxBar: $('ctxBar'),
      nobarB: $('stNobarB'), cabai: $('stCabai'), viralDay: $('stViralDay'),
      questBtn: $('btnQuest'), questPanel: $('questPanel'), branch: $('stBranch'),
      weather: $('stWeather'), hoki: $('stHoki'), dirty: $('stDirty'), dirtyLayer: $('dirtyLayer'),
    };
    this.bubbleMap = new Map();  // id pelanggan -> elemen balon
    this.dirtyMap = new Map();   // indeks kursi -> tombol bersihkan
    this.wifiMap = new Map();    // id pelanggan -> tombol "Kasih Wi-Fi"
    this.onWifi = null;          // diisi Game
    this.achQueue = []; this.achBusy = false;
    this.onClean = null;         // diisi Game
    this.toastTimer = 0;
    this.onSelect = null;        // diisi oleh Game
  }

  // ---------------- HUD atas ----------------
  updateHUD(econ, clock) {
    // v0.38: angka saldo bergulir halus menuju nilai sebenarnya
    if (this._mv === undefined || Math.abs(econ.money - this._mv) < 200) this._mv = econ.money; else this._mv += (econ.money - this._mv) * 0.16;
    const m = rp(Math.round(this._mv));
    if (this.el.money._t !== m) { setText(this.el.money, m); this.el.money.classList.toggle('neg', econ.money < 0); }
    setText(this.el.clock, clock.label);
    setText(this.el.day, `Hari ${econ.day}`);
    setText(this.el.rating, econ.rating.toFixed(1));
    setStyle(this.el.shiftBar, 'width', (clock.progress * 100).toFixed(1) + '%');
  }

  // ---------------- Status chaos: kenyamanan, VIRAL, gas ----------------
  /** Badge cuaca, buff kucing, jumlah meja kotor. */
  updateExtras(weather, hoki, dirty) {
    const w = weather.type;
    const label = `${w.icon} ${w.label}`;
    if (this.el.weather.textContent !== label) { this.el.weather.textContent = label; this.el.weather.dataset.w = w.id; }
    setHidden(this.el.hoki, hoki <= 0);
    if (hoki > 0) setText(this.el.hoki, `🐱 Hoki +15% ${Math.floor(hoki / 60)}:${String(Math.floor(hoki % 60)).padStart(2, '0')}`);
    setHidden(this.el.dirty, dirty <= 0);
    if (dirty > 0) setText(this.el.dirty, `🧽 ${dirty} meja kotor`);
  }

  updateEventBadges(nobar, cabaiMahal, viralDay) {
    setHidden(this.el.nobarB, !nobar);
    setHidden(this.el.cabai, !cabaiMahal);
    setHidden(this.el.viralDay, !viralDay);
  }

  /**
   * Bar aksi kontekstual di ZONA JEMPOL (di atas nampan): Kasih Wi-Fi &
   * Bersihkan meja bisa dilakukan tanpa menjangkau ke tengah layar.
   * Dibangun ulang hanya jika isinya berubah.
   */
  syncCtx(customers, cleaning, selected, extras = []) {
    const items = [...extras];
    if (customers) {
      const wantWifi = customers.list.filter(c => c.state === 'waiting' && c.order && c.order.wantsWifi && !c.wifi);
      const wc = wantWifi.includes(selected) ? selected : wantWifi[0];
      if (wc) items.push(['wifi', wc.id, `📶 Kasih Wi-Fi · Meja ${wc.seat + 1}`]);
      const ds = customers.dirtySeats().find(i => !cleaning.has(i));
      if (ds !== undefined) items.push(['clean', ds, `🧽 Bersihkan Meja ${ds + 1}${customers.dirtyCount > 1 ? ` (+${customers.dirtyCount - 1})` : ''}`]);
    }
    const sig = items.map(i => i.join(':')).join('|');
    if (sig === this._ctxSig) return;
    this._ctxSig = sig;
    const bar = this.el.ctxBar;
    bar.innerHTML = items.map(([k, a, label]) => `<button type="button" class="ctxBtn ${k}" data-k="${k}" data-a="${a}">${label}</button>`).join('');
    bar.classList.toggle('show', items.length > 0);
    bar.querySelectorAll('.ctxBtn').forEach(b => b.addEventListener('click', () => this.onCtx && this.onCtx(b.dataset.k, +b.dataset.a)));
  }

  // ---------------- Misi harian (panel bisa di-toggle) ----------------
  toggleQuests(force) {
    const open = force ?? !this.el.questPanel.classList.contains('open');
    this.el.questPanel.classList.toggle('open', open);
  }

  /** Render ulang panel misi (hanya dipanggil saat progres berubah). */
  renderQuests(qs) {
    const list = qs.list;
    const n = qs.claimable;
    this.el.questBtn.dataset.count = n;
    this.el.questBtn.classList.toggle('hasClaim', n > 0);
    this.el.questPanel.innerHTML = `<div class="qHead"><b>🎯 Misi Harian</b><button type="button" class="qClose" aria-label="Tutup misi">✕</button></div>` +
      (list.length ? list.map((q, i) => {
        const done = q.progress >= q.target;
        const k = Math.min(1, q.progress / q.target);
        return `<div class="quest ${q.claimed ? 'claimed' : done ? 'done' : ''}">
          <span class="qIc">${q.icon}</span>
          <div class="qBody"><b>${q.text}</b>
            <div class="meter"><i style="width:${(k * 100).toFixed(0)}%"></i></div>
            <small>${QuestSystem.progressText(q)} · hadiah ${rp(q.reward)} + 1🎟️</small></div>
          ${q.claimed ? '<span class="qOk">✓</span>' : `<button type="button" class="qClaim" data-q="${i}" ${done ? '' : 'disabled'}>Klaim</button>`}
        </div>`;
      }).join('') : '<p class="qEmpty">Misi muncul saat warung buka.</p>');
    this.renderTarget(qs);
    this.el.questPanel.querySelector('.qClose').onclick = () => this.toggleQuests(false);
    this.el.questPanel.querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', () => this.onClaim && this.onClaim(+b.dataset.q)));
  }

  /** v0.38: satu misi yang paling dekat selesai selalu terlihat; tekan untuk klaim / buka daftar. */
  renderTarget(qs) {
    if (!this.tgt) { this.tgt = document.createElement('button'); this.tgt.type = 'button'; this.tgt.id = 'tgtChip'; document.getElementById('app').appendChild(this.tgt); }
    const L = qs.list, ready = L.findIndex(q => !q.claimed && q.progress >= q.target);
    const q = ready >= 0 ? L[ready] : L.filter(x => !x.claimed).sort((a, b) => b.progress / b.target - a.progress / a.target)[0];
    this.tgt.hidden = !q; if (!q) return;
    this.tgt.className = ready >= 0 ? 'ready' : '';
    this.tgt.innerHTML = ready >= 0 ? `<b>🎁 ${q.text}</b><small>Tekan untuk ambil ${rp(q.reward)}</small>`
      : `<b>${q.icon} ${q.text}</b><span class="meter"><i style="width:${Math.min(100, q.progress / q.target * 100).toFixed(0)}%"></i></span><small>${QuestSystem.progressText(q)}</small>`;
    this.tgt.onclick = () => (ready >= 0 ? this.onClaim && this.onClaim(ready) : this.toggleQuests(true));
  }
  /** v0.38: kata besar singkat di titik layar. */
  pop(text, x, y) {
    const d = this.popEl || (this.popEl = document.getElementById('app').appendChild(document.createElement('div')));
    d.className = 'popTxt'; d.textContent = text; d.style.left = x + 'px'; d.style.top = y + 'px'; d.style.animation = 'none'; void d.offsetWidth; d.style.animation = '';
  }
  /** v0.38: lencana beruntun. */
  setCombo(n, bonus) {
    if (!this.cmb) { this.cmb = document.createElement('div'); this.cmb.id = 'combo'; document.getElementById('app').appendChild(this.cmb); }
    const c = this.cmb; if (n < 2) { c.className = ''; return; }
    c.innerHTML = `<b>${n}×</b><span>BERUNTUN${bonus ? `<small>tip +${bonus}%</small>` : ''}</span>`;
    c.className = ''; void c.offsetWidth; c.className = 'on' + (n >= 8 ? ' hot' : '');
  }

  /** Lencana cabang di HUD, mis. "🏠🎓🚉 Depan Stasiun". */
  setBranchBadge(opened, cur) {
    setText(this.el.branch, `${opened.map(b => b.icon).join('')} ${cur.name}`);
    this.el.branch.dataset.lvl = opened.length - 1;
  }

  /** Tombol "bersihkan" di atas meja kotor. */
  syncDirty(customers, cleaning, camera, w, h) {
    const dirty = this._dirtySet || (this._dirtySet = new Set());
    dirty.clear(); for (const i of customers.dirtySeats()) dirty.add(i);
    for (const i of dirty) {
      let b = this.dirtyMap.get(i);
      if (!b) {
        b = document.createElement('button');
        b.type = 'button'; b.className = 'dirtyBtn';
        b.innerHTML = '🧽<small>Bersihkan</small>';
        b.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.onClean && this.onClean(i); });
        this.el.dirtyLayer.appendChild(b);
        this.dirtyMap.set(i, b);
      }
      b.classList.toggle('busy', cleaning.has(i));
      const s = customers.spots[i];
      tmpV.set(s.x + 0.2, 1.05, 1.55).project(camera);
      const x = Math.min(w - 30, Math.max(30, (tmpV.x + 1) / 2 * w)), y = (1 - tmpV.y) / 2 * h;
      setStyle(b, 'transform', `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px) translate(-50%, -50%)`);
    }
    for (const [i, b] of this.dirtyMap) if (!dirty.has(i)) { b.remove(); this.dirtyMap.delete(i); }
  }

  updateStatus(ev, gasOut, boiling = 0) {
    const kb = this.el.btnKompor;
    if (kb.dataset.count !== String(boiling)) { kb.dataset.count = boiling; kb.classList.toggle('boiling', boiling > 0); }
    const k = ev.comfort;
    setStyle(this.el.comfort, 'width', (k * 100).toFixed(0) + '%');
    setStyle(this.el.comfort, 'background', k > 0.7 ? '#3ecf6e' : k > 0.45 ? '#ffb020' : '#ff4d4d');
    if (this.el.comfortWrap._low !== (k < 0.7)) { this.el.comfortWrap._low = k < 0.7; this.el.comfortWrap.classList.toggle('low', k < 0.7); }
    setHidden(this.el.viral, ev.viral <= 0);
    if (ev.viral > 0) setText(this.el.viral, `🔥 VIRAL ${Math.ceil(ev.viral)}d`);
    setHidden(this.el.gas, !gasOut);
    if (kb._alert !== gasOut) { kb._alert = gasOut; kb.classList.toggle('alert', gasOut); }
  }

  // ---------------- Kartu event (mis. pengamen) ----------------
  showEventCard(html, buttons) {
    const c = this.el.eventCard;
    c.innerHTML = `<div class="evTxt">${html}</div>` + buttons.map((b, i) => `<button type="button" class="evBtn" data-i="${i}">${b.label}</button>`).join('');
    c.querySelectorAll('.evBtn').forEach(btn => btn.addEventListener('click', () => buttons[+btn.dataset.i].onClick()));
    c.classList.add('show');
  }
  hideEventCard() { this.el.eventCard.classList.remove('show'); }

  // ---------------- Balon pesanan di atas kepala ----------------
  syncBubbles(customers, selected, camera, w, h) {
    const alive = this._alive || (this._alive = new Set()); alive.clear();
    for (const c of customers) {
      const showOrder = c.state === 'waiting';
      const showQueue = c.state === 'queued';
      if (!showOrder && !showQueue) continue;
      alive.add(c.id);
      let b = this.bubbleMap.get(c.id);
      if (!b) {
        b = document.createElement('button');
        b.className = 'bubble';
        b.type = 'button';
        b.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.onSelect && this.onSelect(c); });
        this.el.bubbles.appendChild(b);
        this.bubbleMap.set(c.id, b);
        b.dataset.kind = '';
      }
      // isi balon hanya dibangun ulang saat jenisnya berubah
      const kind = showOrder ? (c.drinkServed ? 'orderD' : 'order') : 'queue';
      if (b.dataset.kind !== kind) {
        b.dataset.kind = kind;
        b.dataset.type = c.type;
        const badge = c.arch && c.arch.badge ? `<span class="bBadge">${c.arch.badge}</span>` : '';
        b.innerHTML = showOrder
          ? `${badge}<span class="bTable">Meja ${c.seat + 1}</span><span class="bIcons">${c.biasa ? '<img class="bImg" src="assets/ui/em_biasa.png" alt="Yang biasa">' : orderIcons(effectiveOrder(c)).map(i => `<span>${i}</span>`).join('')}</span><span class="pat"><i></i></span>`
          : `<span class="bIcons">⏳</span><span class="pat"><i></i></span>`;
        b._bar = null; b._w = b._h = 0;  // elemen bar baru setelah innerHTML diganti (ukuran diukur ulang)
        b.classList.toggle('queue', !showOrder);
      }
      const k = Math.max(0, c.patience / c.maxPatience);
      const bar = b._bar || (b._bar = b.querySelector('.pat i'));
      setStyle(bar, 'width', (k * 100).toFixed(0) + '%');
      setStyle(bar, 'background', k > 0.6 ? '#3ecf6e' : k > 0.3 ? '#ffb020' : '#ff4d4d');
      const sel = selected === c, urg = k < 0.3;
      if (b._sel !== sel) { b._sel = sel; b.classList.toggle('sel', sel); }
      if (b._urg !== urg) { b._urg = urg; b.classList.toggle('urgent', urg); }
      const rdy = !!(this.readyIds && this.readyIds.has(c.id));   // v0.10: masakan Koki siap
      if (b._rdy !== rdy) { b._rdy = rdy; b.classList.toggle('ready', rdy); }

      // proyeksi posisi kepala ke layar
      const p = c.char.group.position;
      tmpV.set(p.x, p.y + (showOrder ? 2.05 : 2.6), p.z).project(camera);
      const x = Math.min(w - 34, Math.max(34, (tmpV.x + 1) / 2 * w)), y = (1 - tmpV.y) / 2 * h;
      (this._place || (this._place = [])).push({ b, x, y, w: b._w || (b._w = b.offsetWidth || 60), h: b._h || (b._h = b.offsetHeight || 60) });
    }
    // v0.35: balon tidak saling tumpuk — dorong ke samping (urut kiri→kanan), lalu naikkan bila masih bertabrakan
    const P = this._place || []; this._place = [];
    P.sort((a, b2) => a.x - b2.x);
    for (let it = 0; it < 3; it++) for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], q = P[i], need = (a.w + q.w) / 2 + 6;
      if (Math.abs(q.y - a.y) < Math.max(a.h, q.h) && q.x - a.x < need) { const push = (need - (q.x - a.x)) / 2; a.x -= push; q.x += push; }
    }
    for (const q of P) {
      const x = Math.min(w - q.w / 2 - 4, Math.max(q.w / 2 + 4, q.x));
      if (q.b._px !== Math.round(x) || q.b._py !== Math.round(q.y)) { q.b._px = Math.round(x); q.b._py = Math.round(q.y); setStyle(q.b, 'transform', `translate(${q.b._px}px, ${q.b._py}px) translate(-50%, -100%)`); }
    }
    // tombol Wi-Fi untuk anak skripsi / mabar
    const wifiAlive = this._wifiAlive || (this._wifiAlive = new Set()); wifiAlive.clear();
    for (const c of customers) {
      if (c.state !== 'waiting' || !c.order || !c.order.wantsWifi || c.wifi) continue;
      wifiAlive.add(c.id);
      let wb = this.wifiMap.get(c.id);
      if (!wb) {
        wb = document.createElement('button');
        wb.type = 'button'; wb.className = 'wifiBtn';
        wb.innerHTML = '📶<small>Kasih Wi-Fi</small>';
        wb.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.onWifi && this.onWifi(c); });
        this.el.bubbles.appendChild(wb);
        this.wifiMap.set(c.id, wb);
      }
      const p = c.char.group.position;
      tmpV.set(p.x, p.y + 1.0, p.z).project(camera);
      const x = Math.min(w - 52, Math.max(52, (tmpV.x + 1) / 2 * w)), y = (1 - tmpV.y) / 2 * h;
      setStyle(wb, 'transform', `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px) translate(-50%, -50%)`);
    }
    for (const [id, wb] of this.wifiMap) if (!wifiAlive.has(id)) { wb.remove(); this.wifiMap.delete(id); }

    // hapus balon pelanggan yang sudah tidak menunggu
    for (const [id, b] of this.bubbleMap) {
      if (!alive.has(id)) { b.remove(); this.bubbleMap.delete(id); }
    }
  }

  // ---------------- Panel detail pesanan terpilih ----------------
  showOrder(c) {
    const p = this.el.orderPanel;
    if (!c || !c.order) { p.classList.remove('show'); return; }
    const who = c.arch && c.type !== 'reguler' ? `<em>${c.arch.badge} ${c.arch.label}</em>` : '';
    p.dataset.type = c.type || '';
    // v0.24: langganan cuma bilang "yang biasa" — pemain harus hafal (catatan di 📖 Buku → Langganan)
    const lines = c.biasa ? [{ icon: '💬', text: '“Yang biasa ya!” <small>(lihat 📖 → Langganan)</small>' }] : orderLines(c.order);
    const head = c.online ? `<b>📦 Online · ${c.name}</b>` : `<b>Meja ${c.seat + 1}</b>${who}`;
    p.innerHTML = head + lines.map((l, i) => {
      const done = c.drinkServed && i === lines.length - 1; // minuman sudah diantar asisten
      return `<span class="${done ? 'done' : ''}">${l.icon} ${l.text}${done ? ' ✓' : ''}</span>`;
    }).join('');
    p.classList.add('show');
  }

  // ---------------- Nampan ----------------
  renderTray(tray, ready = []) {
    const parts = [];
    if (tray.noodle) {
      const q = { pas: 'Pas', mentah: 'Keras', lembek: 'Lembek' }[tray.noodle.quality];
      parts.push(`<span class="chip q-${tray.noodle.quality}">${ico(NOODLES[tray.noodle.type])} ${NOODLES[tray.noodle.type].name} · ${q}</span>`);
    }
    for (const t of tray.toppings) parts.push(`<span class="chip">${ico(TOPPINGS[t])} ${TOPPINGS[t].name}</span>`);
    if (tray.snack) {
      const sq = { pas: 'Keemasan', mentah: 'Pucat', gosong: 'Gosong' }[tray.snack.quality];
      parts.push(`<span class="chip q-${tray.snack.quality === 'gosong' ? 'lembek' : tray.snack.quality}">${ico(SNACKS[tray.snack.id])} ${SNACKS[tray.snack.id].name} · ${sq}</span>`);
    }
    if (tray.drink) parts.push(`<span class="chip">${ico(DRINKS[tray.drink])} ${DRINKS[tray.drink].name}</span>`);
    // mangkuk mie siap yang menunggu (dari kompor multi-tungku): tap untuk tukar ke nampan
    const q = { pas: 'Pas', mentah: 'Keras', lembek: 'Lembek' };
    const waiting = ready.map((b, i) => `<button type="button" class="chip wait q-${b.noodle.quality}" data-swap="${i}">⏳ ${ico(NOODLES[b.noodle.type])} ${q[b.noodle.quality]}${b.toppings.size ? ' +' + b.toppings.size : ''}</button>`);
    this.el.tray.innerHTML = (parts.length ? parts.join('') : '<span class="empty">Nampan kosong. Mulai dari Kompor atau Minum.</span>') + waiting.join('');
    this.el.tray.querySelectorAll('[data-swap]').forEach(b => b.addEventListener('click', () => this.onSwap && this.onSwap(+b.dataset.swap)));
  }

  // ---------------- Bottom sheet dapur ----------------
  openSheet(title, html) {
    this.el.sheetTitle.textContent = title;
    this.el.sheetBody.innerHTML = html;
    this.el.sheet.classList.add('open');
    document.body.classList.add('sheet-open');
  }
  closeSheet() {
    this.el.sheet.classList.remove('open');
    document.body.classList.remove('sheet-open');
  }
  get sheetOpen() { return this.el.sheet.classList.contains('open'); }

  // ---------------- Teks melayang (+Rp, dll) ----------------
  /**
   * Teks melayang (+Rp, tip, emosi). Memakai POOL elemen DOM: elemen yang
   * selesai beranimasi disimpan lalu dipakai lagi (tanpa create/remove).
   */
  floatAt(worldPos, text, cls, camera, w, h) {
    tmpV.copy(worldPos).project(camera);
    const x = (tmpV.x + 1) / 2 * w, y = (1 - tmpV.y) / 2 * h;
    if (!this.floatPool) this.floatPool = [];
    let f = this.floatPool.pop();
    if (!f) {
      f = document.createElement('div');
      f.addEventListener('animationend', () => { f.style.display = 'none'; this.floatPool.push(f); });
      this.el.floaters.appendChild(f);
    }
    f.className = 'floater ' + (cls || '');
    f.textContent = text;
    f.style.left = x + 'px'; f.style.top = y + 'px';
    f.style.display = '';
    f.style.animation = 'none'; void f.offsetWidth; f.style.animation = ''; // mulai ulang animasi
  }

  /** v0.17.1: antrean toast — pesan tidak saling menimpa; duplikat diabaikan; durasi sesuai panjang teks. */
  toast(msg, kind = '') {
    this.toastQ = this.toastQ || [];
    const now = performance.now();
    if (this.toastCur === msg || this.toastQ.some(q => q[0] === msg)) return;
    if (this.toastQ.length >= 2) this.toastQ.shift();                 // buang yang paling lama bila menumpuk
    this.toastQ.push([msg, kind]);
    if (!this.toastBusy) this.nextToast();
  }
  nextToast() {
    const t = this.el.toast, it = this.toastQ.shift();
    if (!it) { this.toastBusy = false; this.toastCur = null; t.className = ''; return; }
    const [msg, kind] = it;
    this.toastBusy = true; this.toastCur = msg;
    if (kind.includes('html')) t.innerHTML = msg; else t.textContent = msg;   // v0.29: dialog berpotret
    t.className = 'show ' + kind;
    clearTimeout(this.toastTimer);
    const dur = Math.min(3600, 1500 + msg.length * 28) * (this.toastQ.length ? 0.75 : 1);
    this.toastTimer = setTimeout(() => { t.className = ''; setTimeout(() => this.nextToast(), 180); }, dur);
  }

  // ---------------- Modal (menu awal, jeda, ringkasan harian) ----------------
  modal(html, buttons, row = false) {
    this.el.modalCard.className = '';   // v0.37: layar lebar menandai dirinya sendiri setelah ini
    this.el.modalCard.innerHTML = html + `<div class="mBtns ${row ? 'two' : ''}">${buttons.map((b, i) => `<button type="button" class="mBtn ${b.cls || ''}" data-i="${i}">${b.label}</button>`).join('')}</div>`;
    this.el.modalCard.querySelectorAll('.mBtn').forEach(btn => {
      btn.addEventListener('click', () => buttons[+btn.dataset.i].onClick());
    });
    this.el.modal.classList.add('show');
    // v0.19: tombol yang dipakai saat Back/Esc ditekan — `back: true`, atau tombol bernada "tutup/kembali"
    const plain = (s) => String(s).replace(/<[^>]*>/g, '').replace(/[^\p{L}\p{N} ]/gu, '').trim().toLowerCase();
    let bi = buttons.findIndex(b => b.back);
    // label harus SAMA PERSIS dengan salah satu kata "netral" (bukan diawali) — agar Back tak pernah memilih aksi seperti "Tutup (libur malam ini)"
    const SAFE = new Set(['kembali', 'tutup', 'tutup hp', 'tutup toko', 'batal', 'lewati', 'nanti', 'nanti dulu', 'nggak dulu', 'nggak jadi nawar', 'oke', 'ok', 'keluar', 'jalanjalan dulu', 'lanjut jalanjalan', 'lanjut jualan', 'makasih bang', 'selesai belanja', 'pergi']);
    if (bi < 0) bi = buttons.findIndex(b => SAFE.has(plain(b.label).replace(/\s+/g, ' ')));
    this.modalBack = bi >= 0 ? () => buttons[bi].onClick && buttons[bi].onClick() : null;
    this.modalBackBtn = bi >= 0 ? this.el.modalCard.querySelectorAll('.mBtn')[bi] : null;
  }
  closeModal() { this.el.modal.classList.remove('show'); this.modalBack = null; this.modalBackBtn = null; }
  get modalOpen() { return this.el.modal.classList.contains('show'); }

  /** Kartu notifikasi gelar / resep (antre satu per satu). */
  achievement(icon, kicker, title, desc) {
    this.achQueue.push({ icon, kicker, title, desc });
    if (!this.achBusy) this.nextAch();
  }
  nextAch() {
    const a = this.achQueue.shift();
    if (!a) { this.achBusy = false; return; }
    this.achBusy = true;
    const d = document.createElement('div');
    d.className = 'achCard';
    d.innerHTML = `<span class="achIc">${a.icon}</span><div><small>${a.kicker}</small><b>${a.title}</b><span>${a.desc}</span></div>`;
    document.getElementById('app').appendChild(d);
    this.onAchSound && this.onAchSound();
    setTimeout(() => d.classList.add('out'), 2900);
    setTimeout(() => { d.remove(); this.nextAch(); }, 3300);
  }

  /** Kilatan kamera (Food Vlogger memotret). */
  flash() {
    // satu elemen dipakai ulang
    if (!this.flashEl) {
      this.flashEl = document.createElement('div');
      this.flashEl.className = 'flash';
      this.flashEl.addEventListener('animationend', () => { this.flashEl.style.display = 'none'; });
      document.getElementById('app').appendChild(this.flashEl);
    }
    const f = this.flashEl;
    f.style.display = ''; f.style.animation = 'none'; void f.offsetWidth; f.style.animation = '';
  }

  /** Teks besar di tengah layar, mis. "VIRAL!". */
  shout(text, cls = '') {
    // satu elemen dipakai ulang (teriakan baru menimpa yang lama)
    if (!this.shoutEl) {
      this.shoutEl = document.createElement('div');
      this.shoutEl.addEventListener('animationend', () => { this.shoutEl.style.display = 'none'; });
      document.getElementById('app').appendChild(this.shoutEl);
    }
    const d = this.shoutEl;
    d.className = 'shout ' + cls;
    d.textContent = text;
    d.style.display = ''; d.style.animation = 'none'; void d.offsetWidth; d.style.animation = '';
  }
}
