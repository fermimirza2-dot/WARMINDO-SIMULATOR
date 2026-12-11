// =====================================================================
// minigames.js — Minigame layar penuh (v0.15, landscape-first).
//
// Tiap game punya mekanik berbeda supaya tidak sekadar "tap-tap":
//   senamPagi    SWIPE berirama (↑↓←→)                     — kamar kos
//   rapikanKamar SERET & LEPAS barang ke tempatnya           — kamar kos
//   tangkapTelur GERAKKAN keranjang, hindari telur busuk      — pasar
//   cuciMotor    GANTI ALAT: semprot → sabun → lap            — pangkalan ojek
//   penalti      TARIK-LEPAS (flick) untuk menendang          — taman
//   aduLayangan  KEMUDIKAN layangan, sambar tali lawan         — taman
// Semua digambar di <canvas> (emoji sebagai sprite), mendukung sentuh,
// mouse, dan keyboard. done(hasil) dipanggil sekali.
// =====================================================================
import { ACTIVITY } from './config.js';
import { haptic } from './haptics.js';
import { rp } from './economy.js';

// ---------------------------------------------------------------------
// Kerangka overlay
// ---------------------------------------------------------------------
function frame(g, title, hint, onQuit) {
  let root = document.getElementById('mg');
  if (!root) {
    root = document.createElement('div'); root.id = 'mg';
    root.innerHTML = `<div class="mgHead"><b class="mgTitle"></b><span class="mgHint"></span><span class="mgStat"></span><button type="button" class="mgX" aria-label="Keluar">✕</button></div>
      <div class="mgArena"><canvas></canvas><div class="mgTools"></div><div class="mgCount"></div></div>`;
    (document.getElementById('app') || document.body).appendChild(root);
  }
  root.querySelector('.mgTitle').textContent = title;
  root.querySelector('.mgHint').innerHTML = hint;
  root.querySelector('.mgStat').textContent = '';
  root.querySelector('.mgTools').innerHTML = '';
  root.classList.add('show');
  const arena = root.querySelector('.mgArena'), cv = arena.querySelector('canvas'), ctx = cv.getContext('2d');
  const S = { W: 0, H: 0, dpr: 1 };
  const fit = () => {
    const r = arena.getBoundingClientRect(); S.dpr = Math.min(2, window.devicePixelRatio || 1);
    S.W = r.width; S.H = r.height; cv.width = Math.round(r.width * S.dpr); cv.height = Math.round(r.height * S.dpr);
    ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
  };
  fit(); window.addEventListener('resize', fit);
  const listeners = [];
  const on = (el, ev, fn, o) => { el.addEventListener(ev, fn, o); listeners.push([el, ev, fn, o]); };
  const x = root.querySelector('.mgX');
  x.onclick = () => onQuit && onQuit();
  let raf = 0, alive = true, last = 0, started = false;
  const api = {
    root, arena, cv, ctx, S, on,
    set dbg(fn) { window.__mgDbg = fn; },   // v0.19.4: status minigame untuk tes otomatis (tidak dipakai game)
    stat(t) { root.querySelector('.mgStat').textContent = t; },
    tools(html) { const t = root.querySelector('.mgTools'); t.innerHTML = html; return t; },
    pt(e) { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; },
    get started() { return started; },
    /** hitung mundur 3-2-1 lalu jalankan update(dt) & draw(dt) tiap frame */
    run(update, draw) {
      const cnt = root.querySelector('.mgCount');
      let c = 2.4;
      const tick = (now) => {
        if (!alive) return;
        const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now;
        if (c > 0) {
          c -= dt; const lbl = c > 1.6 ? '3' : c > 0.8 ? '2' : '1';
          if (lbl !== cnt.textContent && g.sfx && g.sfx.tone) g.sfx.tone(lbl === '1' ? 660 : 520, 0.09, { type: 'square', vol: 0.06 });   // v0.19: bip hitung mundur
          cnt.textContent = lbl; cnt.classList.add('on');
          if (c <= 0) { if (g.sfx && g.sfx.tone) { g.sfx.tone(880, 0.18, { type: 'square', vol: 0.07 }); g.sfx.tone(1320, 0.22, { type: 'triangle', vol: 0.06, delay: 0.08 }); } started = true; cnt.textContent = 'MULAI!'; cnt.classList.add('go'); setTimeout(() => { cnt.classList.remove('on', 'go'); }, 600); }
        } else update(dt);
        if (!alive) return;
        ctx.clearRect(0, 0, S.W, S.H); draw(dt);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    },
    close() {
      window.__mgDbg = null;
      alive = false; cancelAnimationFrame(raf);
      window.removeEventListener('resize', fit);
      for (const [el, ev, fn, o] of listeners) el.removeEventListener(ev, fn, o);
      root.classList.remove('show'); x.onclick = null;
      root.querySelector('.mgCount').classList.remove('on', 'go');
    },
  };
  return api;
}

const emoji = (ctx, ch, x, y, size, rot = 0, alpha = 1) => {
  ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, alpha)); ctx.translate(x, y); if (rot) ctx.rotate(rot);
  ctx.font = `${size}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ch, 0, 0); ctx.restore();
};
/** v0.34: ikon di atas stiker bulat (bayangan + tepi) — terbaca di atas latar HD yang ramai. */
const sticker = (ctx, ch, x, y, r, rim = '#fff', rot = 0, t = 0) => {
  ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot);
  ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(3, r * 0.92, r * 0.9, r * 0.28, 0, 0, Math.PI * 2); ctx.fill();
  const gr = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#efe6d6');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = rim; ctx.stroke(); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(43,33,64,.55)'; ctx.beginPath(); ctx.arc(0, 0, r + 1.5, 0, Math.PI * 2); ctx.stroke();
  ctx.restore(); emoji(ctx, ch, x, y + 1, r * 1.25, rot);
};
const text = (ctx, t, x, y, size, color = '#fff', align = 'center', stroke = '#2b2140') => {
  ctx.save(); ctx.font = `900 ${size}px "Baloo 2",system-ui,sans-serif`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 7); ctx.strokeStyle = stroke; ctx.strokeText(t, x, y); ctx.fillStyle = color; ctx.fillText(t, x, y); ctx.restore();
};
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
/** Pop-up teks yang naik & memudar. */
function popups() {
  const list = [], parts = [];
  const GOOD = ['#ffd23f', '#ff7eb6', '#7cf0ff', '#9bff8a', '#ffffff'];
  return {
    add(t, x, y, color = '#fff', size = 22) {
      list.push({ t, x, y, color, size, life: 0.9 });
      // v0.19: percikan partikel — emas/warna-warni untuk hasil bagus, abu-abu untuk gagal
      const good = color !== '#ff8a80', n = good ? 14 : 6;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, v = (good ? 90 : 50) + Math.random() * 140;
        parts.push({ x, y: y + 20, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0.5 + Math.random() * 0.4,
          c: good ? GOOD[i % GOOD.length] : '#9e9e9e', s: good ? 3 + Math.random() * 4 : 5 + Math.random() * 4, sq: good && i % 2 });
      }
    },
    draw(ctx, dt) {
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
        p.vy += 380 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        ctx.globalAlpha = Math.min(1, p.life * 2.2); ctx.fillStyle = p.c;
        if (p.sq) ctx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s * 0.6);
        else { ctx.beginPath(); ctx.arc(p.x, p.y, p.s / 2, 0, Math.PI * 2); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
      for (let i = list.length - 1; i >= 0; i--) { const p = list[i]; p.life -= dt; p.y -= 40 * dt; if (p.life <= 0) list.splice(i, 1); else { ctx.globalAlpha = Math.min(1, p.life * 2); text(ctx, p.t, p.x, p.y, p.size, p.color); ctx.globalAlpha = 1; } }
    },
  };
}

// ---------- v0.19: latar bergambar (digambar sekali per ukuran, lalu disalin tiap frame) ----------
const BG = new Map();
function cachedBg(key, S, paint) {
  const id = `${key}:${Math.round(S.W)}x${Math.round(S.H)}`;
  let c = BG.get(id);
  if (!c) {
    c = document.createElement('canvas'); c.width = Math.max(1, Math.round(S.W * S.dpr)); c.height = Math.max(1, Math.round(S.H * S.dpr));
    const x = c.getContext('2d'); x.scale(S.dpr, S.dpr); paint(x, S.W, S.H); BG.set(id, c);
    if (BG.size > 12) BG.delete(BG.keys().next().value);
  }
  return c;
}
// v0.29: latar minigame HD (Gemini). Dipakai bila sudah termuat; kalau belum/gagal → latar vektor lama.
const HD = {}, HD_KEYS = ['kamar', 'pasar', 'pangkalan', 'lapangan', 'langit', 'sasana', 'empang'];   // pohon: gambar Gemini penuh mangga lukisan → membingungkan, pakai vektor
if (typeof Image !== 'undefined' && !(typeof window !== 'undefined' && window.__noHdBg)) for (const k of HD_KEYS) { const im = new Image(); im.onload = () => { HD[k] = im; for (const id of [...BG.keys()]) if (id.startsWith(k + ':') || id.startsWith('hd-' + k + ':')) BG.delete(id); }; im.src = `assets/mg/${k}.jpg`; }
// v0.34: sprite HD (render model 3D tokoh & skuter dari Blender) untuk minigame
const SPR = {}, SPR_KEYS = ['senam_idle', 'senam_up', 'senam_down', 'senam_left', 'senam_right', 'kiper', 'pemancing', 'tinju_guard', 'tinju_windup', 'tinju_punch', 'tinju_hurt', 'tinju_dizzy', 'motor'];
export const SPR_HAND = { pemancing: [0.776, 0.329] };   // posisi tangan (fraksi gambar) untuk pangkal joran
if (typeof Image !== 'undefined' && !(typeof window !== 'undefined' && window.__noHdBg)) for (const k of SPR_KEYS) { const im = new Image(); im.onload = () => { SPR[k] = im; }; im.src = `assets/mg/spr/${k}.webp`; }
/** Gambar sprite: (cx, by) = tengah-bawah, h = tinggi. Mengembalikan false bila belum termuat. */
function spr(ctx, key, cx, by, h, o = {}) {
  const im = SPR[key]; if (!im) return false;
  const w = im.width * (h / im.height);
  ctx.save(); ctx.globalAlpha = o.alpha ?? 1; ctx.translate(cx, by);
  if (o.rot) ctx.rotate(o.rot);
  ctx.scale((o.flip ? -1 : 1) * (o.sx ?? 1), o.sy ?? 1);
  if (o.shadow !== false) { ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(0, -2, w * 0.38, h * 0.035, 0, 0, Math.PI * 2); ctx.fill(); }
  if (o.tint) ctx.filter = o.tint;
  ctx.drawImage(im, -w / 2, -h, w, h); ctx.restore();
  return { w, h, x: cx - w / 2, y: by - h };
}
/** Panel kaca gelap membulat (dipakai HUD/lajur di atas latar HD supaya elemen game terbaca). */
function glass(ctx, x, y, w, h, r = 16, a = 0.42) {
  ctx.save(); ctx.fillStyle = `rgba(20,14,36,${a})`; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
}
/** Vinyet halus: menggelapkan tepi latar sibuk supaya objek di tengah menonjol. */
function vignette(ctx, S, a = 0.35) {
  const g = ctx.createRadialGradient(S.W / 2, S.H / 2, Math.min(S.W, S.H) * 0.3, S.W / 2, S.H / 2, Math.max(S.W, S.H) * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(10,6,20,${a})`); ctx.fillStyle = g; ctx.fillRect(0, 0, S.W, S.H);
}
/** Mangga: mentah (hijau), matang (kuning-oranye + rona merah), busuk (cokelat berbintik). */
function drawMango(ctx, x, y, r, kind, stem = true) {
  if (stem) { ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y - r * 1.9); ctx.lineTo(x, y - r * 1.05); ctx.stroke();
    ctx.fillStyle = '#3f8c3c'; ctx.beginPath(); ctx.ellipse(x + r * 0.55, y - r * 1.45, r * 0.6, r * 0.22, -0.5, 0, 7); ctx.fill(); }
  const C = kind === 'rot' ? ['#a1887f', '#6d4c41', '#4e342e'] : kind === 'ripe' ? ['#fff3a0', '#ffb300', '#e65100'] : ['#d4ed9a', '#7cb342', '#33691e'];
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.15, x, y, r * 1.3); g.addColorStop(0, C[0]); g.addColorStop(0.6, C[1]); g.addColorStop(1, C[2]);
  ctx.fillStyle = g; ctx.strokeStyle = '#2b2140'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.ellipse(x, y, r * 0.85, r * 1.15, 0.3, 0, 7); ctx.fill(); ctx.stroke();
  if (kind === 'ripe') { ctx.fillStyle = 'rgba(229,57,53,.4)'; ctx.beginPath(); ctx.ellipse(x - r * 0.25, y - r * 0.15, r * 0.4, r * 0.55, 0.3, 0, 7); ctx.fill(); }
  if (kind === 'rot') { ctx.fillStyle = '#3e2723'; for (const [a, b] of [[-0.3, 0.2], [0.25, -0.1], [0.05, 0.55]]) { ctx.beginPath(); ctx.arc(x + a * r, y + b * r, r * 0.13, 0, 7); ctx.fill(); } }
  ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(x - r * 0.3, y - r * 0.5, r * 0.15, r * 0.25, 0.3, 0, 7); ctx.fill();
}
/** Sarung tinju biru sudut pandang orang pertama: bodi membulat, jempol, manset putih. */
function drawGlove(ctx, x, y, r, side) {
  ctx.save(); ctx.translate(x, y); ctx.scale(side, 1);
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(4, r * 0.95, r * 0.9, r * 0.25, 0, 0, 7); ctx.fill();
  // manset
  ctx.fillStyle = '#f5f5f5'; ctx.strokeStyle = '#2b2140'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-r * 0.62, r * 0.45, r * 1.24, r * 0.75, 10) : ctx.rect(-r * 0.62, r * 0.45, r * 1.24, r * 0.75); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#1565c0'; ctx.fillRect(-r * 0.62, r * 0.72, r * 1.24, r * 0.14);
  // badan sarung
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.15, 0, 0, r * 1.15); g.addColorStop(0, '#64b5f6'); g.addColorStop(0.6, '#1e88e5'); g.addColorStop(1, '#0d47a1');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, -r * 0.05, r, r * 0.82, 0, 0, 7); ctx.fill(); ctx.stroke();
  // jempol
  ctx.beginPath(); ctx.ellipse(r * 0.72, r * 0.2, r * 0.3, r * 0.42, -0.5, 0, 7); ctx.fill(); ctx.stroke();
  // garis jari & kilap
  ctx.strokeStyle = 'rgba(13,71,161,.8)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-r * 0.7, r * 0.05); ctx.quadraticCurveTo(0, r * 0.25, r * 0.5, r * 0.05); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.ellipse(-r * 0.35, -r * 0.42, r * 0.32, r * 0.18, -0.4, 0, 7); ctx.fill();
  ctx.restore();
}
/** Layangan wajik bermotif + ekor pita berkibar. c = [warna utama, aksen, ekor]. */
function drawKite(ctx, x, y, size, rot, c, t, alpha = 1) {
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.rotate(rot);
  const w = size * 0.42, h = size * 0.55;
  // ekor
  ctx.strokeStyle = c[2]; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, h);
  for (let i = 1; i <= 6; i++) ctx.lineTo(Math.sin(t * 6 + i * 0.9) * 7, h + i * 9); ctx.stroke();
  for (let i = 2; i <= 6; i += 2) { const bx = Math.sin(t * 6 + i * 0.9) * 7, by = h + i * 9; ctx.fillStyle = c[2]; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - 7, by - 4); ctx.lineTo(bx - 7, by + 4); ctx.closePath(); ctx.moveTo(bx, by); ctx.lineTo(bx + 7, by - 4); ctx.lineTo(bx + 7, by + 4); ctx.closePath(); ctx.fill(); }
  // badan
  ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(w, -h * 0.15); ctx.lineTo(0, h); ctx.lineTo(-w, -h * 0.15); ctx.closePath();
  ctx.fillStyle = c[0]; ctx.fill(); ctx.save(); ctx.clip();
  ctx.fillStyle = c[1]; ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(w, -h * 0.15); ctx.lineTo(0, -h * 0.15); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(-w, -h * 0.15); ctx.lineTo(0, -h * 0.15); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(-w, -h, w, h * 2);
  ctx.restore();
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#2b2140'; ctx.stroke();
  ctx.strokeStyle = 'rgba(60,40,20,.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(0, h); ctx.moveTo(-w, -h * 0.15); ctx.lineTo(w, -h * 0.15); ctx.stroke();
  ctx.restore();
}
/** Noda cuci motor: lumpur (cipratan cokelat), basah (kilap air + tetes), busa (gelembung), bersih (kilau). */
function drawDirt(ctx, st, x, y, r, hp, seed, t) {
  ctx.save(); ctx.translate(x, y);
  if (st === 'clean') { ctx.globalAlpha = 0.55 + 0.45 * Math.abs(Math.sin(t * 3 + seed)); emoji(ctx, '✨', 0, 0, 20); ctx.restore(); return; }
  const k = 0.55 + hp * 0.45, rnd = (i) => (Math.sin(seed * 9.1 + i * 7.3) + 1) / 2;
  if (st === 'mud') {
    for (let i = 0; i < 7; i++) { const a = i * 0.9 + seed, d = r * (i ? 0.45 + rnd(i) * 0.4 : 0), rr = r * (i ? 0.3 + rnd(i + 3) * 0.3 : 0.75) * k;
      const g = ctx.createRadialGradient(Math.cos(a) * d - rr * 0.3, Math.sin(a) * d * 0.8 - rr * 0.3, rr * 0.1, Math.cos(a) * d, Math.sin(a) * d * 0.8, rr);
      g.addColorStop(0, `rgba(140,98,58,${0.92 * k})`); g.addColorStop(1, `rgba(74,48,24,${0.95 * k})`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(Math.cos(a) * d, Math.sin(a) * d * 0.8, rr, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = `rgba(60,38,18,${0.7 * k})`; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc((rnd(i + 9) - 0.5) * r * 2.4, (rnd(i + 14) - 0.5) * r * 2, 2.5 + rnd(i) * 3, 0, 7); ctx.fill(); }
  } else if (st === 'wet') {
    ctx.fillStyle = `rgba(120,170,220,${0.35 * k})`; ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.75, 0.3, 0, 7); ctx.fill();
    ctx.fillStyle = `rgba(110,80,50,${0.35 * k})`; ctx.beginPath(); ctx.ellipse(r * 0.1, r * 0.1, r * 0.6, r * 0.45, 0.3, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(-r * 0.2, -r * 0.2, r * 0.55, 3.6, 4.6); ctx.stroke();
    for (let i = 0; i < 3; i++) emoji(ctx, '💧', (rnd(i) - 0.5) * r * 1.4, (rnd(i + 5) - 0.3) * r, 13);
  } else {
    for (let i = 0; i < 9; i++) { const a = i * 0.7 + seed, d = r * 0.6 * rnd(i), rr = r * (0.22 + rnd(i + 2) * 0.22) * (0.7 + hp * 0.3);
      const bx = Math.cos(a) * d, by = Math.sin(a) * d * 0.8 - Math.sin(t * 2 + i) * 1.5;
      ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.beginPath(); ctx.arc(bx, by, rr, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(150,190,230,.8)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = 'rgba(200,230,255,.9)'; ctx.beginPath(); ctx.arc(bx - rr * 0.35, by - rr * 0.35, rr * 0.25, 0, 7); ctx.fill(); }
  }
  ctx.restore();
}
/** Latar HD dengan filter (blur/gelap) — di-cache sekali per ukuran. */
function drawBgSoft(ctx, S, key, paint, filter) {
  const im = HD[key];
  const p = im ? (x, W, H) => { x.filter = filter; paintHd(im, x, W, H, 0.5, HD_AY[key] ?? 0.5); x.filter = 'none'; } : paint;
  ctx.drawImage(cachedBg((im ? 'soft-' : '') + key, S, p), 0, 0, S.W, S.H);
}
/** Telur vektor: biasa / emas (berkilau) / busuk (hijau + bau) / batu. */
function drawEggKind(ctx, kind, x, y, r, rot = 0, t = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  if (kind === 'rock') {
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.2, 0, 0, r * 1.2); g.addColorStop(0, '#b0aaa4'); g.addColorStop(1, '#5b5550');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-r, r * 0.2); ctx.lineTo(-r * 0.6, -r * 0.8); ctx.lineTo(r * 0.4, -r * 0.9); ctx.lineTo(r, -r * 0.1); ctx.lineTo(r * 0.7, r * 0.8); ctx.lineTo(-r * 0.5, r * 0.85); ctx.closePath(); ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#2b2140'; ctx.stroke(); ctx.restore(); return;
  }
  const C = kind === 'gold' ? ['#fff8c4', '#f6c02f', '#b8860b'] : kind === 'rotten' ? ['#e4f0b8', '#9bb54a', '#5c6e22'] : ['#fffdf6', '#f1dfc2', '#c9a27a'];
  if (kind === 'gold') { ctx.save(); ctx.globalAlpha = 0.45 + Math.sin(t * 10) * 0.2; ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.arc(0, 0, r * 1.7, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.55, r * 0.15, 0, 0, r * 1.3); g.addColorStop(0, C[0]); g.addColorStop(0.65, C[1]); g.addColorStop(1, C[2]);
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.78, r, 0, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#2b2140'; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.ellipse(-r * 0.3, -r * 0.45, r * 0.16, r * 0.26, -0.4, 0, Math.PI * 2); ctx.fill();
  if (kind === 'rotten') { ctx.fillStyle = '#4a5a1a'; for (const [a, b] of [[-0.2, 0.2], [0.3, -0.1], [0.05, 0.5]]) { ctx.beginPath(); ctx.arc(a * r, b * r, r * 0.1, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = 'rgba(120,160,40,.8)'; ctx.lineWidth = 2; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * r * 0.4, -r * 1.15); ctx.quadraticCurveTo(i * r * 0.4 + 6 * Math.sin(t * 6 + i), -r * 1.5, i * r * 0.4, -r * 1.85); ctx.stroke(); } }
  if (kind === 'gold') emoji(ctx, '✨', r * 0.7, -r * 0.8, r * 0.8);
  ctx.restore();
}
/** Keranjang anyaman vektor + tumpukan telur sesuai tangkapan. */
function drawBasket(ctx, x, y, w, n = 0) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0, w * 0.42, w * 0.95, w * 0.14, 0, 0, Math.PI * 2); ctx.fill();
  const pile = Math.min(7, Math.ceil(n / 4));
  for (let i = 0; i < pile; i++) { const px = (i - (pile - 1) / 2) * w * 0.26, py = -w * 0.22 - (i % 2) * w * 0.12; drawEggKind(ctx, 'egg', px, py, w * 0.17, (i - 3) * 0.15); }
  const g = ctx.createLinearGradient(0, -w * 0.2, 0, w * 0.45); g.addColorStop(0, '#d9a35b'); g.addColorStop(1, '#8a5626');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-w, -w * 0.2); ctx.lineTo(w, -w * 0.2); ctx.lineTo(w * 0.78, w * 0.42); ctx.lineTo(-w * 0.78, w * 0.42); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(90,50,15,.55)'; ctx.lineWidth = 3;
  for (let i = -6; i <= 6; i++) { ctx.beginPath(); ctx.moveTo(i * w * 0.18, -w * 0.2); ctx.lineTo(i * w * 0.18 + w * 0.35, w * 0.45); ctx.stroke(); ctx.beginPath(); ctx.moveTo(i * w * 0.18, -w * 0.2); ctx.lineTo(i * w * 0.18 - w * 0.35, w * 0.45); ctx.stroke(); }
  ctx.restore();
  ctx.lineWidth = 3; ctx.strokeStyle = '#2b2140'; ctx.beginPath(); ctx.moveTo(-w, -w * 0.2); ctx.lineTo(w, -w * 0.2); ctx.lineTo(w * 0.78, w * 0.42); ctx.lineTo(-w * 0.78, w * 0.42); ctx.closePath(); ctx.stroke();
  ctx.fillStyle = '#b87a3a'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-w * 1.05, -w * 0.28, w * 2.1, w * 0.16, 6) : ctx.rect(-w * 1.05, -w * 0.28, w * 2.1, w * 0.16); ctx.fill(); ctx.stroke();
  ctx.restore();
}
function paintHd(im, x, W, H, ax = 0.5, ay = 0.5) {
  const s = Math.max(W / im.width, H / im.height), w = im.width * s, h = im.height * s;
  x.drawImage(im, (W - w) * ax, (H - h) * ay, w, h);
}
function drawBg(ctx, S, key, paint) {
  const im = HD[key];
  const p = im ? (x, W, H) => paintHd(im, x, W, H, 0.5, HD_AY[key] ?? 0.5) : paint;
  ctx.drawImage(cachedBg((im ? 'hd-' : '') + key, S, p), 0, 0, S.W, S.H);
}
const HD_AY = { langit: 0, empang: 1, pohon: 0.6 };   // titik jangkar vertikal saat dipotong (cover)

/** Kamar kos: dinding bercat, jendela, lantai keramik. */
function paintKamar(x, W, H) {
  const wall = x.createLinearGradient(0, 0, 0, H * 0.66); wall.addColorStop(0, '#f6ead0'); wall.addColorStop(1, '#ead8b4');
  x.fillStyle = wall; x.fillRect(0, 0, W, H * 0.66);
  x.fillStyle = '#d4b98c'; x.fillRect(0, H * 0.62, W, H * 0.04);
  // jendela + tirai
  const wx = W * 0.72, wy = H * 0.08, ww = W * 0.2, wh = H * 0.3;
  const sky = x.createLinearGradient(0, wy, 0, wy + wh); sky.addColorStop(0, '#9fd8ff'); sky.addColorStop(1, '#e6f6ff');
  x.fillStyle = sky; x.fillRect(wx, wy, ww, wh);
  x.strokeStyle = '#8a5a2b'; x.lineWidth = 6; x.strokeRect(wx, wy, ww, wh); x.beginPath(); x.moveTo(wx + ww / 2, wy); x.lineTo(wx + ww / 2, wy + wh); x.stroke();
  x.fillStyle = 'rgba(230,90,90,.75)'; x.fillRect(wx - 16, wy - 6, 18, wh + 14); x.fillRect(wx + ww - 2, wy - 6, 18, wh + 14);
  // poster
  x.fillStyle = '#2d3a8c'; x.fillRect(W * 0.08, H * 0.1, W * 0.1, H * 0.2); x.fillStyle = '#ffd23f'; x.font = `bold ${Math.round(H * 0.03)}px sans-serif`; x.textAlign = 'center'; x.fillText('SEMANGAT!', W * 0.13, H * 0.2);
  // lantai keramik
  const fy = H * 0.66, ts = Math.max(36, W / 14);
  for (let r = 0; fy + r * ts < H; r++) for (let c = 0; c * ts < W; c++) {
    x.fillStyle = (r + c) % 2 ? '#f2f2ee' : '#e4e4de'; x.fillRect(c * ts, fy + r * ts, ts, ts);
  }
  x.strokeStyle = 'rgba(0,0,0,.08)'; x.lineWidth = 1;
  for (let c = 0; c * ts < W; c++) { x.beginPath(); x.moveTo(c * ts, fy); x.lineTo(c * ts, H); x.stroke(); }
}

/** Pangkalan ojek: dinding semen, papan nama hijau, lantai basah, ember & selang. */
function paintPangkalan(x, W, H) {
  const wall = x.createLinearGradient(0, 0, 0, H * 0.62); wall.addColorStop(0, '#cfd8dc'); wall.addColorStop(1, '#b0bec5');
  x.fillStyle = wall; x.fillRect(0, 0, W, H * 0.62);
  x.strokeStyle = 'rgba(0,0,0,.06)'; x.lineWidth = 2;
  for (let y = 18; y < H * 0.62; y += 26) { x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); }
  // atap seng bergelombang
  x.fillStyle = '#90a4ae'; x.fillRect(0, 0, W, H * 0.07);
  x.fillStyle = 'rgba(0,0,0,.12)'; for (let i = 0; i < W; i += 22) x.fillRect(i, 0, 10, H * 0.07);
  // papan nama
  const bw = Math.min(W * 0.42, 360), bx = W * 0.06, by = H * 0.1;
  x.fillStyle = '#1b8a4c'; x.fillRect(bx, by, bw, H * 0.11); x.strokeStyle = '#fff'; x.lineWidth = 4; x.strokeRect(bx + 4, by + 4, bw - 8, H * 0.11 - 8);
  x.fillStyle = '#fff'; x.font = `800 ${Math.round(H * 0.055)}px "Baloo 2", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText('PANGKALAN OJEK', bx + bw / 2, by + H * 0.058);
  // helm tergantung
  ['#43a047', '#43a047', '#ffb300'].forEach((c, i) => { x.fillStyle = c; x.beginPath(); x.arc(W * 0.78 + i * 34, H * 0.2, 14, Math.PI, 0); x.fill(); x.fillRect(W * 0.78 + i * 34 - 14, H * 0.2, 28, 5); });
  // lantai semen basah
  const fl = x.createLinearGradient(0, H * 0.62, 0, H); fl.addColorStop(0, '#9e9e9e'); fl.addColorStop(1, '#757575');
  x.fillStyle = fl; x.fillRect(0, H * 0.62, W, H * 0.38);
  x.fillStyle = 'rgba(120,180,220,.28)';
  for (const [px, py, r] of [[0.15, 0.82, 60], [0.7, 0.9, 80], [0.45, 0.95, 40]]) { x.beginPath(); x.ellipse(W * px, H * py, r, r * 0.25, 0, 0, 7); x.fill(); }
  x.fillStyle = '#546e7a'; x.fillRect(0, H * 0.985, W, H * 0.015);
  // ember & selang
  x.fillStyle = '#1e88e5'; x.beginPath(); x.moveTo(W * 0.88, H * 0.72); x.lineTo(W * 0.95, H * 0.72); x.lineTo(W * 0.94, H * 0.86); x.lineTo(W * 0.89, H * 0.86); x.closePath(); x.fill();
  x.strokeStyle = '#2e7d32'; x.lineWidth = 6; x.beginPath(); x.moveTo(W * 0.02, H * 0.66); x.bezierCurveTo(W * 0.1, H * 0.95, W * 0.2, H * 0.7, W * 0.12, H * 0.9); x.stroke();
}

/** Lapangan kampung: langit, pepohonan & penonton di pagar, rumput bergaris, garis kotak penalti. */
function paintLapangan(x, W, H) {
  const sky = x.createLinearGradient(0, 0, 0, H * 0.3); sky.addColorStop(0, '#7ec8f2'); sky.addColorStop(1, '#d9f1ff');
  x.fillStyle = sky; x.fillRect(0, 0, W, H * 0.3);
  // pohon & rumah jauh
  for (let i = 0; i < W; i += 70) { x.fillStyle = i % 140 ? '#2e7d32' : '#388e3c'; x.beginPath(); x.arc(i + 20, H * 0.2, 34, 0, 7); x.fill(); }
  ['#e57373', '#ffb74d', '#81c784', '#64b5f6'].forEach((c, k) => { const rx = W * (0.08 + k * 0.26); x.fillStyle = c; x.fillRect(rx, H * 0.17, 52, H * 0.11); x.fillStyle = '#6d4c41'; x.beginPath(); x.moveTo(rx - 6, H * 0.17); x.lineTo(rx + 26, H * 0.11); x.lineTo(rx + 58, H * 0.17); x.fill(); });
  // pagar + penonton
  x.fillStyle = '#eceff1'; x.fillRect(0, H * 0.27, W, H * 0.05);
  const fans = ['#e53935', '#fdd835', '#1e88e5', '#8e24aa', '#43a047', '#fb8c00'];
  for (let i = 10; i < W; i += 26) { x.fillStyle = fans[(i / 26 | 0) % fans.length]; x.beginPath(); x.arc(i, H * 0.255, 8, 0, 7); x.fill(); x.fillRect(i - 7, H * 0.255, 14, 12); }
  // rumput bergaris
  for (let i = 0; i < 9; i++) { x.fillStyle = i % 2 ? '#5cae4f' : '#66b95a'; x.fillRect(0, H * 0.32 + i * H * 0.0756, W, H * 0.0756 + 1); }
  // garis kotak penalti & titik penalti
  x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 4;
  x.beginPath(); x.moveTo(0, H * 0.46); x.lineTo(W, H * 0.46); x.stroke();          // garis gawang
  x.strokeRect(W * 0.14, H * 0.46, W * 0.72, H * 0.3);
  x.beginPath(); x.arc(W / 2, H * 0.76, W * 0.1, 0.1 * Math.PI, 0.9 * Math.PI); x.stroke();
}

/** Langit layangan: senja oranye, atap kampung & kubah masjid, kabel listrik. */
function paintLangit(x, W, H) {
  const sky = x.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#3d8fd6'); sky.addColorStop(0.55, '#9fd3f2'); sky.addColorStop(1, '#ffd9a0');
  x.fillStyle = sky; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(255,240,200,.7)'; x.beginPath(); x.arc(W * 0.82, H * 0.7, H * 0.09, 0, 7); x.fill();
  // siluet kampung
  x.fillStyle = '#6d5a6e';
  for (let i = 0, k = 0; i < W; i += 60, k++) { const h = H * (0.1 + ((k * 37) % 5) * 0.015); x.fillRect(i, H * 0.93 - h, 56, h); x.beginPath(); x.moveTo(i - 4, H * 0.93 - h); x.lineTo(i + 28, H * 0.93 - h - 18); x.lineTo(i + 60, H * 0.93 - h); x.fill(); }
  const mx = W * 0.55; x.fillStyle = '#5b4a5c'; x.fillRect(mx - 40, H * 0.72, 80, H * 0.21); x.beginPath(); x.arc(mx, H * 0.72, 40, Math.PI, 0); x.fill();
  x.fillRect(mx + 52, H * 0.6, 10, H * 0.33); x.beginPath(); x.arc(mx + 57, H * 0.6, 7, Math.PI, 0); x.fill();
  // kabel listrik
  x.strokeStyle = 'rgba(40,40,50,.45)'; x.lineWidth = 2;
  for (const y0 of [0.62, 0.66]) { x.beginPath(); x.moveTo(0, H * y0); x.quadraticCurveTo(W / 2, H * (y0 + 0.08), W, H * y0); x.stroke(); }
}

/** Pasar: langit pagi, tenda lapak bergaris, peti kayu, aspal. */
function paintPasar(x, W, H) {
  const sky = x.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#ffe9b8'); sky.addColorStop(0.6, '#fff6e2'); sky.addColorStop(1, '#f3e3c4');
  x.fillStyle = sky; x.fillRect(0, 0, W, H);
  // matahari pagi
  x.fillStyle = 'rgba(255,200,80,.55)'; x.beginPath(); x.arc(W * 0.85, H * 0.28, H * 0.09, 0, Math.PI * 2); x.fill();
  // lapak-lapak di belakang
  const cols = [['#e53935', '#fff'], ['#1e88e5', '#fff'], ['#43a047', '#fff59d']];
  const n = Math.max(3, Math.round(W / 220)), sw = W / n;
  for (let i = 0; i < n; i++) {
    const [a, b] = cols[i % 3], x0 = i * sw + 10, y0 = H * 0.3;
    x.fillStyle = '#8d6e63'; x.fillRect(x0 + 6, y0, 6, H * 0.45); x.fillRect(x0 + sw - 32, y0, 6, H * 0.45);
    for (let k = 0; k < 6; k++) { x.fillStyle = k % 2 ? b : a; x.fillRect(x0 + k * (sw - 20) / 6, y0 - 26, (sw - 20) / 6 + 1, 30); }
    x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(x0, y0 + 4, sw - 20, 6);
    x.fillStyle = '#a1887f'; x.fillRect(x0 + 4, H * 0.62, sw - 28, H * 0.12);
    x.fillStyle = '#6d4c41'; for (let k = 0; k < 3; k++) x.fillRect(x0 + 4, H * 0.64 + k * H * 0.035, sw - 28, 3);
  }
  // jalan
  x.fillStyle = '#9e9a93'; x.fillRect(0, H * 0.9, W, H * 0.1);
  x.fillStyle = '#c8c4bc'; for (let i = 0; i < W; i += 60) x.fillRect(i, H * 0.94, 30, 4);
}
const segD = (px, py, ax, ay, bx, by) => { const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy; let k = l2 ? ((px - ax) * vx + (py - ay) * vy) / l2 : 0; k = Math.max(0, Math.min(1, k)); return Math.hypot(px - ax - vx * k, py - ay - vy * k); };

// =====================================================================
// 🤸 SENAM PAGI — swipe searah panah saat masuk lingkaran
// =====================================================================
/** v0.19.2: panah ritme berwarna ala dance game (lebih jelas dari emoji keycap). */
const ARROW_COL = { left: '#ff4f9a', up: '#2f9bff', down: '#2ecc71', right: '#ff9f1a' };
function drawArrow(ctx, x, y, size, dir, alpha = 1, glow = 0) {
  const rot = { up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 }[dir];
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.rotate(rot);
  const s = size / 2;
  ctx.beginPath();
  ctx.moveTo(0, -s); ctx.lineTo(s * 0.95, -s * 0.05); ctx.lineTo(s * 0.42, -s * 0.05); ctx.lineTo(s * 0.42, s * 0.9);
  ctx.lineTo(-s * 0.42, s * 0.9); ctx.lineTo(-s * 0.42, -s * 0.05); ctx.lineTo(-s * 0.95, -s * 0.05); ctx.closePath();
  if (glow) { ctx.shadowColor = ARROW_COL[dir]; ctx.shadowBlur = 18 * glow; }
  ctx.fillStyle = ARROW_COL[dir]; ctx.fill();
  ctx.shadowBlur = 0; ctx.lineWidth = Math.max(3, size * 0.07); ctx.strokeStyle = '#2b2140'; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.moveTo(0, -s * 0.78); ctx.lineTo(s * 0.55, -s * 0.15); ctx.lineTo(-s * 0.55, -s * 0.15); ctx.closePath(); ctx.fill();
  ctx.restore();
}

/**
 * v0.20.1: tokoh senam digambar vektor (emoji besar diperbesar dari bitmap → buram).
 * pose: 'idle' | 'up' | 'down' | 'left' | 'right'. (x, y) = titik kaki; h = tinggi badan.
 */
function drawPose(ctx, x, y, h, pose, bob = 0) {
  const u = h / 10, sq = pose === 'down' ? 1.6 * u : 0;
  const hip = { x, y: y - 4.4 * u + sq }, neck = { x, y: y - 7.6 * u + sq + bob };
  const lean = pose === 'left' ? -0.9 * u : pose === 'right' ? 0.9 * u : 0;
  neck.x += lean;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // bayangan
  ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.ellipse(x, y + 2, 2.6 * u, 0.6 * u, 0, 0, 7); ctx.fill();
  const limb = (pts, col, w) => { ctx.strokeStyle = '#2b2140'; ctx.lineWidth = w + 4; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke(); };
  // kaki (celana)
  const kx = pose === 'down' ? 2.2 * u : 1.1 * u;
  limb([hip, { x: x - kx, y: y - 2 * u + sq * 0.4 }, { x: x - 1.3 * u, y }], '#3949ab', 1.3 * u);
  limb([hip, { x: x + kx, y: y - 2 * u + sq * 0.4 }, { x: x + 1.3 * u, y }], '#3949ab', 1.3 * u);
  // badan (kaos)
  ctx.fillStyle = '#ff7043'; ctx.strokeStyle = '#2b2140'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(neck.x - 1.6 * u, neck.y + 0.2 * u); ctx.lineTo(neck.x + 1.6 * u, neck.y + 0.2 * u); ctx.lineTo(hip.x + 1.4 * u, hip.y + 0.3 * u); ctx.lineTo(hip.x - 1.4 * u, hip.y + 0.3 * u); ctx.closePath(); ctx.fill(); ctx.stroke();
  // kepala + rambut + wajah
  const hc = { x: neck.x, y: neck.y - 1.3 * u };
  ctx.fillStyle = '#c68642'; ctx.beginPath(); ctx.arc(hc.x, hc.y, 1.3 * u, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#2b2140'; ctx.beginPath(); ctx.arc(hc.x, hc.y - 0.2 * u, 1.35 * u, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
  ctx.fillStyle = '#2b2140'; ctx.beginPath(); ctx.arc(hc.x - 0.45 * u, hc.y + 0.1 * u, 0.14 * u, 0, 7); ctx.arc(hc.x + 0.45 * u, hc.y + 0.1 * u, 0.14 * u, 0, 7); ctx.fill();
  ctx.strokeStyle = '#2b2140'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(hc.x, hc.y + 0.35 * u, 0.45 * u, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  // lengan digambar terakhir (di depan badan)
  // lengan (kulit sawo matang)
  const sh = { x: neck.x, y: neck.y + 0.6 * u };
  const arms = {
    idle: [[-2.0, 2.0, -2.1, 3.8], [2.0, 2.0, 2.1, 3.8]],
    up: [[-1.4, -1.6, -1.6, -3.4], [1.4, -1.6, 1.6, -3.4]],
    down: [[-2.0, 0.6, -3.4, 0.4], [2.0, 0.6, 3.4, 0.4]],
    left: [[-2.4, -0.6, -4.0, -1.4], [2.0, 1.8, 2.2, 3.4]],
    right: [[-2.0, 1.8, -2.2, 3.4], [2.4, -0.6, 4.0, -1.4]],
  }[pose] || [];
  for (const [ex, ey, hx, hy] of arms) { const s0 = { x: sh.x + Math.sign(ex) * 1.3 * u, y: sh.y + 0.2 * u }; limb([s0, { x: sh.x + ex * u, y: sh.y + ey * u }, { x: sh.x + hx * u, y: sh.y + hy * u }], '#c68642', 1.0 * u); }
  ctx.restore();
}

export function senamPagi(g, done) {
  // v0.19.2: dirombak jadi game ritme sungguhan — tempo naik, panah cepat, ketukan kendang, mode FEVER
  const A = ACTIVITY.senam, total = A.beats;
  const DIRS = { up: ['⬆️', 'up'], down: ['⬇️', 'down'], left: ['⬅️', 'left'], right: ['➡️', 'right'] };
  const keys = { ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down', ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right' };
  let heat = 0, notes = [], spawned = 0, t = 0, next = 0.6, score = 0, hits = 0, combo = 0, best = 0, pose = 'idle', poseT = 0, fin = false, judge = '', judgeT = 0, pulse = 0, beatT = 0, beatN = 0;
  const pop = popups();
  const F = frame(g, '🤸 Senam Pagi', '<b>Swipe</b> searah panah tepat di lingkaran (PC: panah / WASD). Combo 8 = <b>FEVER</b>!', () => end());
  const { ctx, S } = F;
  F.dbg = () => ({ notes: notes.filter(n => !n.done).map(n => ({ x: n.x, dir: n.dir })), tx: tx(), win: speed() * A.window, started: F.started, combo, score });
  const tx = () => S.W * 0.2, ly = () => S.H * 0.62;
  const prog = () => Math.min(1, spawned / total);
  // v0.20.1: tempo naik hanya saat pemain lancar (heat), turun lagi kalau meleset — tidak memusingkan
  const travel = () => A.travel[0] + (A.travel[1] - A.travel[0]) * heat;      // detik dari kanan layar ke lingkaran
  const speed = () => (S.W + 40 - tx()) / travel();
  const gap = () => A.gap[0] + (A.gap[1] - A.gap[0]) * heat;                 // jeda antar-panah
  const fever = () => combo >= A.fever;
  const input = (dir) => {
    if (!F.started || fin) return;
    const n = notes.filter(n => !n.done).sort((a, b) => a.x - b.x)[0];
    const win = speed() * A.window, perf = speed() * A.perfectWindow;
    if (!n || Math.abs(n.x - tx()) > win) { judge = 'Belum!'; judgeT = 0.4; combo = 0; heat = Math.max(0, heat - 0.15); return; }
    n.done = true;
    if (n.dir !== dir) { judge = 'Salah arah!'; judgeT = 0.5; combo = 0; heat = Math.max(0, heat - 0.2); n.bad = true; g.sfx.bad(); haptic('bad'); return; }
    const perfect = Math.abs(n.x - tx()) < perf;
    combo++; hits++; best = Math.max(best, combo); heat = Math.min(1, heat + 0.06);
    score += (perfect ? A.perfect : A.good) * (fever() ? 1.5 : 1) * (1 + Math.min(combo, 10) * 0.05);
    judge = fever() ? `🔥 FEVER ×${combo}` : perfect ? `SEMPURNA ×${combo}` : `Bagus ×${combo}`; judgeT = 0.5;
    pose = DIRS[dir][1]; poseT = 0.35; n.hit = true; pulse = 1;
    if (combo === A.fever) { g.sfx.achieve(); pop.add('FEVER! 🔥', S.W * 0.6, S.H * 0.2, '#ffd23f', 30); }
    pop.add(perfect ? '+⚡⚡' : '+⚡', tx(), ly() - 56, perfect ? '#ffd23f' : '#9be7ff');
    g.sfx.tone(perfect ? 880 : 660, 0.07, { type: 'triangle', vol: 0.09 }); haptic('press');
  };
  let sx = 0, sy = 0, down = false;
  F.on(F.cv, 'pointerdown', (e) => { const p = F.pt(e); sx = p.x; sy = p.y; down = true; });
  const swipe = (e) => {
    if (!down) return;
    const p = F.pt(e), dx = p.x - sx, dy = p.y - sy;
    if (Math.hypot(dx, dy) < 22) return;
    down = false;   // swipe terbaca begitu jari bergerak cukup jauh (tak perlu menunggu jari diangkat)
    input(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  };
  F.on(F.cv, 'pointermove', swipe);
  F.on(F.cv, 'pointerup', (e) => { swipe(e); down = false; });
  F.on(window, 'keydown', (e) => { const k = keys[e.key]; if (k && !e.repeat) { e.preventDefault(); input(k); } });
  F.run((dt) => {
    t += dt; judgeT -= dt; poseT -= dt; pulse = Math.max(0, pulse - dt * 4); if (poseT <= 0) pose = 'idle';
    // ketukan kendang mengikuti tempo
    beatT -= dt;
    if (beatT <= 0 && !fin) { beatT = gap(); beatN++; g.sfx.tone(beatN % 2 ? 110 : 160, 0.08, { type: 'sine', vol: 0.16, slideTo: 70 }); }
    if (spawned < total && t >= next) {
      const dir = pick(Object.keys(DIRS));
      notes.push({ x: S.W + 40, dir, done: false, sp: speed() }); spawned++;
      next = t + gap() * (Math.random() < A.doubleChance * heat ? 0.6 : 1);   // sesekali panah beruntun (hanya saat lancar)
    }
    // kecepatan tiap panah dikunci saat muncul (tidak tiba-tiba ngebut di tengah jalan)
    for (const n of notes) { n.x -= (n.sp || speed()) * dt; if (!n.done && n.x < tx() - speed() * A.window) { n.done = true; n.miss = true; combo = 0; heat = Math.max(0, heat - 0.15); judge = 'Lewat…'; judgeT = 0.4; } }
    notes = notes.filter(n => n.x > -60);
    F.stat(`⚡ +${Math.round(score)} · ${hits}/${total}${combo > 1 ? ` · combo ${combo}` : ''}`);
    if (spawned >= total && notes.every(n => n.done) && !fin) { fin = true; setTimeout(end, 500); }
  }, (dt) => {
    const y = ly(), fv = fever();
    // v0.34: latar kamar kos HD + Pak Mirza HD (render 3D) — FEVER = cahaya hangat
    if (HD.kamar) { drawBg(ctx, S, 'kamar', paintKamar); vignette(ctx, S, 0.45); }
    else { const grd = ctx.createLinearGradient(0, 0, 0, S.H); grd.addColorStop(0, '#ffe0b2'); grd.addColorStop(1, '#ffcc80'); ctx.fillStyle = grd; ctx.fillRect(0, 0, S.W, S.H); }
    if (fv) { const fg = ctx.createLinearGradient(0, 0, 0, S.H); fg.addColorStop(0, 'rgba(255,110,90,.28)'); fg.addColorStop(1, 'rgba(255,60,140,.32)'); ctx.fillStyle = fg; ctx.fillRect(0, 0, S.W, S.H); }
    // tokoh di belakang lajur, kanan
    const ph = Math.min(S.H * 0.86, 300), bob = pose === 'idle' ? Math.sin(t * 5.5) * 3 : 0, sq = pose === 'idle' ? 1 + Math.sin(t * 11) * 0.012 : 1;
    if (!spr(ctx, 'senam_' + pose, S.W * 0.74, S.H * 0.985 + bob, ph, { sy: sq, sx: 2 - sq })) drawPose(ctx, S.W * 0.6, y - 56, Math.min(130, S.H * 0.42), pose, 0);
    if (fv) text(ctx, '🔥 FEVER ×1,5', 74, 26, 20, '#ffd23f');
    glass(ctx, -20, y - 48, S.W + 40, 96, 0, 0.5);
    ctx.fillStyle = 'rgba(255,210,63,.55)'; ctx.fillRect(0, y - 48, S.W, 3); ctx.fillRect(0, y + 45, S.W, 3);
    // garis tempo
    const r = 42 + pulse * 4;
    // lingkaran berubah hijau saat ada panah di dalam jendela tekan → tahu kapan harus swipe
    const inWin = notes.some(n => !n.done && Math.abs(n.x - tx()) < speed() * A.window);
    ctx.fillStyle = inWin ? 'rgba(46,204,113,.25)' : 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.arc(tx(), y, r, 0, 7); ctx.fill();
    ctx.lineWidth = 6; ctx.strokeStyle = inWin ? '#2ecc71' : fv ? '#fff' : '#ff6b35'; ctx.beginPath(); ctx.arc(tx(), y, r, 0, 7); ctx.stroke();
    // panah: makin dekat lingkaran makin bercahaya
    for (const n of notes) if (!n.hit) drawArrow(ctx, Math.round(n.x), y, 60, n.dir, n.miss || n.bad ? 0.25 : 1, 0);
    if (judgeT > 0) text(ctx, judge, Math.max(90, tx()), y - 72, 24, judge.startsWith('SEMP') || judge.includes('FEVER') ? '#ffd23f' : '#fff');
    // progres
    ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.fillRect(0, S.H - 8, S.W, 8);
    ctx.fillStyle = fv ? '#fff' : '#ff6b35'; ctx.fillRect(0, S.H - 8, S.W * prog(), 8);
    pop.draw(ctx, dt);
  });
  function end() { if (end.d) return; end.d = 1; F.close(); done({ energy: Math.round(score), hits, total, best }); }
}

// =====================================================================
// 🧹 RAPIKAN KAMAR — seret barang ke tempat yang benar
// =====================================================================
export function rapikanKamar(g, done) {
  const A = ACTIVITY.rapikan;
  const ZONES = [
    { id: 'lemari', icon: '🗄️', name: 'Lemari', items: ['👕', '👖', '🧦', '🧥', '👟'] },
    { id: 'meja', icon: '🖥️', name: 'Meja', items: ['📚', '📓', '🎧', '📱', '✏️'] },
    { id: 'sampah', icon: '🗑️', name: 'Sampah', items: ['🥤', '🧻', '🍌', '📦', '🥡'] },
  ];
  let t = A.time, items = [], drag = null, placed = 0, wrong = 0, fin = false;
  const pop = popups();
  const F = frame(g, '🧹 Rapikan Kamar', '<b>Seret</b> tiap barang ke tempatnya sebelum ibu kos sidak!', () => end());
  const { ctx, S } = F;
  F.dbg = () => ({ items: items.filter(i => !i.done).map(i => ({ x: i.x * S.W, y: i.y * S.H, zone: ZONES.findIndex(z => z.id === i.zone) })), zones: ZONES.map((z, i) => zoneRect(i)), started: F.started, placed });
  const zoneRect = (i) => { const w = S.W / 3; return { x: i * w + 10, y: S.H * 0.7, w: w - 20, h: S.H * 0.27 }; };
  const pool = [];
  ZONES.forEach(z => z.items.forEach(ic => pool.push({ ic, zone: z.id })));
  pool.sort(() => Math.random() - 0.5);
  for (let i = 0; i < A.items; i++) items.push({ ...pool[i], x: rand(0.08, 0.92), y: rand(0.1, 0.56), rot: rand(-0.6, 0.6), done: false });
  F.on(F.cv, 'pointerdown', (e) => {
    if (!F.started || fin) return;
    const p = F.pt(e);
    let best = null, bd = 48;
    for (const it of items) { if (it.done) continue; const d = Math.hypot(it.x * S.W - p.x, it.y * S.H - p.y); if (d < bd) { bd = d; best = it; } }
    if (best) { drag = { it: best, ox: best.x, oy: best.y }; F.cv.setPointerCapture?.(e.pointerId); g.sfx.tap(); }
  });
  F.on(F.cv, 'pointermove', (e) => { if (!drag) return; const p = F.pt(e); drag.it.x = p.x / S.W; drag.it.y = p.y / S.H; drag.it.rot = 0; });
  F.on(F.cv, 'pointerup', () => {
    if (!drag) return;
    const it = drag.it, px = it.x * S.W, py = it.y * S.H;
    const zi = ZONES.findIndex((z, i) => { const r = zoneRect(i); return px > r.x && px < r.x + r.w && py > r.y - 24 && py < r.y + r.h; });
    if (zi >= 0 && ZONES[zi].id === it.zone) { it.done = true; placed++; g.sfx.pop(); haptic('press'); pop.add('Rapi! ✨', px, py - 20, '#ffd23f'); }
    else if (zi >= 0) { it.x = drag.ox; it.y = drag.oy; wrong++; t = Math.max(0, t - 2); g.sfx.bad(); haptic('bad'); pop.add(`Bukan di ${ZONES[zi].name}! −2 dtk`, px, py - 20, '#ff8a80', 18); }
    drag = null;
  });
  F.run((dt) => {
    t -= dt;
    F.stat(`⏱️ ${Math.max(0, Math.ceil(t))} · ${placed}/${A.items}`);
    if ((t <= 0 || placed >= A.items) && !fin) { fin = true; setTimeout(end, 400); }
  }, (dt) => {
    drawBg(ctx, S, 'kamar', paintKamar);   // v0.19
    vignette(ctx, S, 0.3);
    // v0.34: zona = panel kaca; menyala hijau saat barang yang diseret cocok
    ZONES.forEach((z, i) => {
      const r = zoneRect(i), hot = drag && drag.it.zone === z.id;
      glass(ctx, r.x, r.y, r.w, r.h, 16, hot ? 0.25 : 0.55);
      if (hot) { ctx.save(); ctx.strokeStyle = '#3ecf6e'; ctx.lineWidth = 4; ctx.shadowColor = '#3ecf6e'; ctx.shadowBlur = 16; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(r.x, r.y, r.w, r.h, 16) : ctx.rect(r.x, r.y, r.w, r.h); ctx.stroke(); ctx.restore(); }
      sticker(ctx, z.icon, r.x + r.w / 2 - 44, r.y + r.h / 2, Math.min(30, r.h * 0.34), '#ffd23f');
      text(ctx, z.name, r.x + r.w / 2 + 18, r.y + r.h / 2, 21);
    });
    for (const it of items) if (!it.done && (!drag || drag.it !== it)) sticker(ctx, it.ic, it.x * S.W, it.y * S.H, 27, '#fff', it.rot * 0.5, t);
    if (drag) sticker(ctx, drag.it.ic, drag.it.x * S.W, drag.it.y * S.H, 34, '#ffd23f', 0);
    pop.draw(ctx, dt);
  });
  function end() { if (end.d) return; end.d = 1; F.close(); done({ placed, total: A.items, wrong }); }
}

// =====================================================================
// 🥚 TANGKAP TELUR — gerakkan keranjang
// =====================================================================
export function tangkapTelur(g, done) {
  const A = ACTIVITY.telur;
  let t = A.time, bx = 0.5, items = [], spawn = 0, caught = 0, bad = 0, fin = false, target = null, shake = 0;
  const keys = new Set();
  const pop = popups();
  const F = frame(g, '🥚 Tangkap Telur Pak Darto', '<b>Geser</b> keranjang (seret / ← →). Kejar 🌟 telur emas, hindari 🤢 busuk & 🪨 batu!', () => end());
  const { ctx, S } = F;
  F.dbg = () => ({ items: items.map(i => ({ x: i.x * S.W, y: i.y * S.H, kind: i.kind })), bx: bx * S.W, started: F.started, caught });
  F.on(F.cv, 'pointerdown', (e) => { target = F.pt(e).x / S.W; F.cv.setPointerCapture?.(e.pointerId); });
  F.on(F.cv, 'pointermove', (e) => { if (e.buttons || e.pointerType === 'mouse') target = F.pt(e).x / S.W; });
  F.on(window, 'keydown', (e) => { if (['ArrowLeft', 'ArrowRight', 'a', 'd'].includes(e.key)) { keys.add(e.key); target = null; e.preventDefault(); } });
  F.on(window, 'keyup', (e) => keys.delete(e.key));
  F.run((dt) => {
    t -= dt; shake = Math.max(0, shake - dt);
    if (keys.has('ArrowLeft') || keys.has('a')) bx -= 1.3 * dt;
    if (keys.has('ArrowRight') || keys.has('d')) bx += 1.3 * dt;
    if (target !== null) bx += (target - bx) * Math.min(1, dt * 14);
    bx = Math.max(0.06, Math.min(0.94, bx));
    spawn -= dt;
    const el = A.time - t;
    if (spawn <= 0) {
      const r = Math.random();
      const kind = r < 0.66 ? 'egg' : r < 0.76 ? 'gold' : r < 0.9 ? 'rotten' : 'rock';
      items.push({ kind, x: rand(0.06, 0.94), y: -0.05, vy: rand(0.3, 0.42) + el * 0.012, rot: rand(-1, 1) });
      spawn = Math.max(0.3, 0.78 - el * 0.02);
    }
    const by = 0.84;
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i]; it.y += it.vy * dt; it.rot += dt * 3;
      if (it.y > by - 0.06 && it.y < by + 0.04 && Math.abs(it.x - bx) < 0.075) {
        items.splice(i, 1);
        if (it.kind === 'egg' || it.kind === 'gold') { const n = it.kind === 'gold' ? 3 : 1; caught += n; g.sfx.pop(); pop.add(it.kind === 'gold' ? '+3 ✨' : '+1', bx * S.W, by * S.H - 50, '#ffd23f'); }
        else { bad++; caught = Math.max(0, caught - 2); shake = 0.3; g.sfx.bad(); haptic('bad'); pop.add(it.kind === 'rock' ? 'Aduh! −2' : 'Iyuh! −2', bx * S.W, by * S.H - 50, '#ff8a80'); }
      } else if (it.y > 1.05) items.splice(i, 1);
    }
    F.stat(`⏱️ ${Math.max(0, Math.ceil(t))} · 🥚 ${caught}`);
    if (t <= 0 && !fin) { fin = true; setTimeout(end, 300); }
  }, (dt) => {
    // v0.34: latar pasar dilembutkan (blur + gelap) supaya telur menonjol; telur & keranjang digambar HD
    drawBgSoft(ctx, S, 'pasar', paintPasar, 'blur(2.5px) brightness(0.72) saturate(0.85)');
    const beam = ctx.createLinearGradient(0, 0, 0, S.H * 0.13); beam.addColorStop(0, '#8d5a2b'); beam.addColorStop(0.7, '#b5793c'); beam.addColorStop(1, '#6d421c');
    ctx.fillStyle = beam; ctx.fillRect(0, 0, S.W, S.H * 0.13);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, S.H * 0.13, S.W, 5);
    for (let i = 0; i < 10; i++) emoji(ctx, '🪺', (i + 0.5) * S.W / 10, S.H * 0.065, 30);
    for (const it of items) drawEggKind(ctx, it.kind, it.x * S.W, it.y * S.H, 23, it.kind === 'egg' ? it.rot * 0.3 : it.rot || 0, t);
    const sx = shake > 0 ? Math.sin(shake * 60) * 6 : 0;
    drawBasket(ctx, bx * S.W + sx, S.H * 0.9, 62, caught);
    pop.draw(ctx, dt);
  });
  function end() { if (end.d) return; end.d = 1; F.close(); done({ caught, bad }); }
}

// =====================================================================
// 🧽 CUCI MOTOR — pilih alat yang tepat untuk tiap tahap noda
// =====================================================================
export function cuciMotor(g, done) {
  const pop = popups();   // v0.19: partikel
  const A = ACTIVITY.cuci;
  const TOOLS = [{ id: 'air', ic: '🚿', name: 'Semprot' }, { id: 'sabun', ic: '🧽', name: 'Sabun' }, { id: 'lap', ic: '🧻', name: 'Lap' }];
  const STAGE = ['mud', 'wet', 'soap', 'clean'];
  const NEED = { mud: 'air', wet: 'sabun', soap: 'lap' };
  let t = A.time, tool = 'air', spots = [], fin = false, fx = [], warnT = 0, warn = '';
  const F = frame(g, '🧽 Cuci Motor Ojek', 'Ganti alat sesuai noda: <b>🚿 lumpur</b> → <b>🧽 basah</b> → <b>🧻 berbusa</b>. Gosok dengan menyeret.', () => end());
  const { ctx, S } = F;
  F.dbg = () => ({ spots: spots.map(s => ({ x: s.x * S.W, y: s.y * S.H, st: s.st })), tool, started: F.started });
  // v0.34: noda menempel di bodi skuter HD (titik dalam koordinat gambar motor: u kiri→kanan, v atas→bawah)
  const SPOTS_UV = [[0.42, 0.26], [0.6, 0.2], [0.3, 0.5], [0.52, 0.55], [0.76, 0.42], [0.18, 0.4], [0.2, 0.8], [0.8, 0.8], [0.62, 0.72], [0.86, 0.22]];
  const motorRect = () => { const im = SPR.motor; const h = Math.min(S.H * 0.74, S.W * 0.62 * (im ? im.height / im.width : 0.64)); const w = im ? im.width * h / im.height : h / 0.64; return { x: S.W / 2 - w / 2, y: S.H * 0.93 - h, w, h }; };
  const uv = SPOTS_UV.slice().sort(() => Math.random() - 0.5).slice(0, A.spots);
  for (let i = 0; i < A.spots; i++) spots.push({ u: uv[i][0], v: uv[i][1], r: rand(24, 32), st: 'mud', hp: 1, seed: Math.random() * 10,
    get x() { const R = motorRect(); return (R.x + this.u * R.w) / S.W; }, get y() { const R = motorRect(); return (R.y + this.v * R.h) / S.H; } });
  const bar = F.tools(TOOLS.map((tl, i) => `<button type="button" class="mgTool ${tl.id === tool ? 'on' : ''}" data-t="${tl.id}">${tl.ic}<small>${i + 1} ${tl.name}</small></button>`).join(''));
  const setTool = (id) => { tool = id; bar.querySelectorAll('.mgTool').forEach(b => b.classList.toggle('on', b.dataset.t === id)); g.sfx.tap(); };
  bar.querySelectorAll('.mgTool').forEach(b => F.on(b, 'pointerdown', (e) => { e.stopPropagation(); setTool(b.dataset.t); }));
  F.on(window, 'keydown', (e) => { const i = '123'.indexOf(e.key); if (i >= 0) setTool(TOOLS[i].id); });
  let down = false;
  let last = null;
  const scrub = (e) => {
    if (!F.started || fin) return;
    const p = F.pt(e);
    // v0.19.4: gosokan dihitung dari JARAK seretan (bukan jumlah event) → sama adil di HP & laptop
    const dist = last ? Math.hypot(p.x - last.x, p.y - last.y) : 12; last = p;
    if (Math.random() < 0.5) fx.push({ x: p.x, y: p.y, life: 0.5, ic: tool === 'air' ? '💦' : tool === 'sabun' ? '🫧' : '✨' });
    for (const s of spots) {
      if (s.st === 'clean') continue;
      if (Math.hypot(s.x * S.W - p.x, s.y * S.H - p.y) > s.r + 26) continue;
      if (NEED[s.st] !== tool) { warn = `Noda ini perlu ${TOOLS.find(q => q.id === NEED[s.st]).ic}!`; warnT = 0.8; continue; }
      s.hp -= Math.min(0.3, dist / 190);
      if (s.hp <= 0) { s.st = STAGE[STAGE.indexOf(s.st) + 1]; s.hp = 1; g.sfx.pop(); if (s.st === 'clean') { haptic('press'); pop.add('Kinclong! ✨', s.x * S.W, s.y * S.H - 30, '#ffd23f', 18); } }
    }
  };
  F.on(F.cv, 'pointerdown', (e) => { down = true; last = null; F.cv.setPointerCapture?.(e.pointerId); scrub(e); });
  F.on(F.cv, 'pointermove', (e) => { if (down) scrub(e); });
  F.on(window, 'pointerup', () => { down = false; });
  const pct = () => spots.filter(s => s.st === 'clean').length / spots.length;
  F.run((dt) => {
    t -= dt; warnT -= dt;
    for (let i = fx.length - 1; i >= 0; i--) { fx[i].life -= dt; fx[i].y -= 30 * dt; if (fx[i].life <= 0) fx.splice(i, 1); }
    if (fx.length > 60) fx.splice(0, fx.length - 60);
    F.stat(`⏱️ ${Math.max(0, Math.ceil(t))} · kinclong ${Math.round(pct() * 100)}%`);
    if ((t <= 0 || pct() >= 1) && !fin) { fin = true; setTimeout(end, 400); }
  }, (dt) => {
    drawBgSoft(ctx, S, 'pangkalan', paintPangkalan, 'blur(1.5px) brightness(0.8)');   // v0.34: latar lembut, motor HD jadi fokus
    const R = motorRect(), shine = pct();
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(S.W / 2, R.y + R.h * 0.97, R.w * 0.46, 12, 0, 0, 7); ctx.fill();   // bayangan motor
    if (SPR.motor) { ctx.save(); ctx.filter = `brightness(${0.98 + shine * 0.17}) saturate(${0.85 + shine * 0.3})`; ctx.drawImage(SPR.motor, R.x, R.y, R.w, R.h); ctx.restore(); }
    else { ctx.save(); ctx.translate(S.W / 2, S.H * 0.5); ctx.scale(-1, 1); emoji(ctx, '🏍️', 0, 0, Math.min(S.H * 0.78, S.W * 0.42)); ctx.restore(); }
    for (const s of spots) drawDirt(ctx, s.st, s.x * S.W, s.y * S.H, s.r, s.hp, s.seed, t);
    for (const f of fx) emoji(ctx, f.ic, f.x, f.y, 22, 0, f.life * 2);
    if (warnT > 0) text(ctx, warn, S.W / 2, 26, 22, '#ffe082');
    pop.draw(ctx, dt);
  });
  function end() { if (end.d) return; end.d = 1; F.close(); done({ clean: pct() }); }
}

// =====================================================================
// ⚽ PENALTI — tarik ke bawah dari bola lalu lepas (arah & tenaga)
// =====================================================================
export function penalti(g, done) {
  const pop = popups();   // v0.19: partikel
  const A = ACTIVITY.penalti;
  let shot = 0, goals = 0, res = [], ball = null, keeper = { x: 0.5, dive: 0.5, vx: 0.25 }, aim = null, msg = '', msgT = 0, fin = false, wait = 0;
  const F = frame(g, '⚽ Adu Penalti vs Warga', '<b>Tarik ke bawah</b> lalu lepas (ketapel) <b>atau sentil ke atas</b> ke arah gawang. Incar pojok, jangan kekuatan penuh!', () => end());
  const { ctx, S } = F;
  F.dbg = () => ({ home: home(), goal: goal(), started: F.started, shot, goals, busy: !!ball || wait > 0 });
  const goal = () => ({ x: S.W * 0.25, y: S.H * 0.08, w: S.W * 0.5, h: S.H * 0.38 });
  const home = () => ({ x: S.W / 2, y: S.H * 0.84 });
  const kick = (dx, dy) => {
    const len = Math.hypot(dx, dy);
    if (len < 25 || dy < 5) { msg = 'Tarik bola ke bawah, atau sentil ke atas!'; msgT = 1.2; return; }
    const G = goal(), H = home();
    const power = Math.min(1.3, len / (S.H * 0.42));
    const tx = H.x + (dx / dy) * (H.y - G.y - G.h * 0.5) * 0.9;
    const ty = G.y + G.h * (1.15 - power * 0.95);
    ball = { t: 0, x0: H.x, y0: H.y, tx, ty, curve: rand(-20, 20) };
    const guess = Math.random() < 0.45 ? (tx - G.x) / G.w : rand(0.15, 0.85);
    keeper.dive = Math.max(0.12, Math.min(0.88, guess));
    g.sfx.tap(); haptic('press');
  };
  F.on(F.cv, 'pointerdown', (e) => { if (!F.started || ball || fin || wait > 0) return; const p = F.pt(e); aim = { sx: p.x, sy: p.y, x: p.x, y: p.y }; F.cv.setPointerCapture?.(e.pointerId); });
  F.on(F.cv, 'pointermove', (e) => { if (aim) { const p = F.pt(e); aim.x = p.x; aim.y = p.y; } });
  // v0.19.4: dua cara menendang — tarik ke bawah lalu lepas (ketapel) ATAU sentil ke atas ke arah gawang
  F.on(F.cv, 'pointerup', () => {
    if (!aim) return; const a = aim; aim = null;
    const vx = a.x - a.sx, vy = a.y - a.sy;
    if (vy >= 0) kick(-vx, vy); else kick(vx, -vy);
  });
  F.run((dt) => {
    msgT -= dt; wait -= dt;
    if (!ball) { keeper.x += keeper.vx * dt; if (keeper.x > 0.72 || keeper.x < 0.28) keeper.vx *= -1; }
    else {
      ball.t += dt / 0.55;
      keeper.x += (keeper.dive - keeper.x) * Math.min(1, dt * 6);
      if (ball.t >= 1) {
        const G = goal(), kx = G.x + keeper.x * G.w;
        const inside = ball.tx > G.x + 6 && ball.tx < G.x + G.w - 6 && ball.ty > G.y + 4 && ball.ty < G.y + G.h;
        const saved = inside && Math.abs(ball.tx - kx) < G.w * 0.14 && ball.ty > G.y + G.h * 0.12;
        const ok = inside && !saved;
        res.push(ok); if (ok) { goals++; pop.add('', ball.tx, ball.ty, '#ffd23f', 1); } shot++;
        msg = ok ? 'GOOOL! ⚽' : saved ? 'Ditangkap kiper! 🧤' : ball.ty <= G.y + 4 ? 'Melambung! 🚀' : 'Melebar! 😩'; msgT = 1.2;
        ok ? g.sfx.good() : g.sfx.bad(); haptic(ok ? 'perfect' : 'bad');
        ball = null; wait = 1.0;
        if (shot >= A.shots && !fin) { fin = true; setTimeout(end, 1100); }
      }
    }
    F.stat(`Tendangan ${Math.min(shot + 1, A.shots)}/${A.shots} · ${res.map(r => r ? '⚽' : '❌').join('')}`);
  }, (dt) => {
    drawBgSoft(ctx, S, 'lapangan', paintLapangan, 'blur(2px) brightness(0.85)');   // v0.34: latar lembut, gawang & kiper HD jadi fokus
    const G = goal(), H = home();
    // gawang 3D: bidang belakang lebih kecil + jaring + tiang tebal ber-bayangan
    const d = G.h * 0.16, B = { x: G.x + d, y: G.y + d * 0.55, w: G.w - d * 2, h: G.h - d * 0.55 };
    ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(B.x, B.y, B.w, B.h);
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.2;
    for (let i = 0; i <= 14; i++) { const x = B.x + i * B.w / 14; ctx.beginPath(); ctx.moveTo(x, B.y); ctx.lineTo(x, B.y + B.h); ctx.stroke(); }
    for (let j = 0; j <= 7; j++) { const y = B.y + j * B.h / 7; ctx.beginPath(); ctx.moveTo(B.x, y); ctx.lineTo(B.x + B.w, y); ctx.stroke(); }
    for (let j = 0; j <= 6; j++) { const k = j / 6; ctx.beginPath(); ctx.moveTo(G.x, G.y + G.h * k); ctx.lineTo(B.x, B.y + B.h * k); ctx.stroke(); ctx.beginPath(); ctx.moveTo(G.x + G.w, G.y + G.h * k); ctx.lineTo(B.x + B.w, B.y + B.h * k); ctx.stroke(); }
    for (let i = 0; i <= 10; i++) { const k = i / 10; ctx.beginPath(); ctx.moveTo(G.x + G.w * k, G.y); ctx.lineTo(B.x + B.w * k, B.y); ctx.stroke(); }
    // kiper HD (render 3D) — bergoyang menunggu, menjatuhkan diri saat bola melayang
    const kx = G.x + keeper.x * G.w, diving = !!ball, dir = Math.sign(keeper.dive - 0.5) || 1;
    const dv = diving ? Math.min(1, ball.t * 1.8) : 0, sway = diving ? 0 : Math.sin(performance.now() / 260) * 0.05;
    if (!spr(ctx, 'kiper', kx, G.y + G.h - 2 - dv * G.h * 0.12, G.h * 0.92, { rot: sway + dir * dv * 0.95 })) {
      emoji(ctx, '🧍', kx, G.y + G.h * 0.62, G.h * 0.72); emoji(ctx, '🧤', kx - 26, G.y + G.h * 0.45, 26); emoji(ctx, '🧤', kx + 26, G.y + G.h * 0.45, 26);
    }
    // tiang & mistar
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 3;
    ctx.strokeStyle = '#f4f4f4'; ctx.lineWidth = 9; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(G.x, G.y + G.h + 4); ctx.lineTo(G.x, G.y); ctx.lineTo(G.x + G.w, G.y); ctx.lineTo(G.x + G.w, G.y + G.h + 4); ctx.stroke(); ctx.restore();
    ctx.strokeStyle = '#c9c9c9'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(G.x + 3, G.y + G.h + 4); ctx.lineTo(G.x + 3, G.y + 3); ctx.lineTo(G.x + G.w - 3, G.y + 3); ctx.stroke();
    // titik penalti + bayangan bola
    ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.ellipse(H.x, H.y + 22, 10, 3.5, 0, 0, 7); ctx.fill();
    if (ball) {
      const k = Math.min(1, ball.t), x = ball.x0 + (ball.tx - ball.x0) * k + Math.sin(k * Math.PI) * ball.curve, y = ball.y0 + (ball.ty - ball.y0) * k - Math.sin(k * Math.PI) * 30;
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(x, ball.y0 + (G.y + G.h - ball.y0) * k + 20 * (1 - k), 18 - k * 8, 5 - k * 2, 0, 0, 7); ctx.fill();
      emoji(ctx, '⚽', x, y, 46 - k * 20, k * 8);
    } else { ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(H.x, H.y + 20, 20, 6, 0, 0, 7); ctx.fill(); emoji(ctx, '⚽', H.x, H.y, 46); }
    if (aim) {
      const dx = aim.sx - aim.x, dy = aim.sy - aim.y;
      ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 5; ctx.setLineDash([10, 8]);
      ctx.beginPath(); ctx.moveTo(H.x, H.y); ctx.lineTo(H.x + dx * 1.6, H.y + dy * 1.6); ctx.stroke(); ctx.setLineDash([]);
      // v0.34: penanda bidikan — perkiraan titik bola di gawang (sama dengan rumus tendangan)
      const kvx = dy > 0 ? dx : -dx, kvy = Math.abs(dy);
      if (Math.hypot(dx, dy) >= 25 && kvy >= 5) {
        const pwr = Math.min(1.3, Math.hypot(dx, dy) / (S.H * 0.42));
        const px = H.x + (kvx / kvy) * (H.y - G.y - G.h * 0.5) * 0.9, py = G.y + G.h * (1.15 - pwr * 0.95);
        const inG = px > G.x && px < G.x + G.w && py > G.y && py < G.y + G.h;
        ctx.strokeStyle = inG ? '#3ecf6e' : '#ff4d4d'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(px, py, 14, 0, 7); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(px - 20, py); ctx.lineTo(px - 8, py); ctx.moveTo(px + 8, py); ctx.lineTo(px + 20, py); ctx.moveTo(px, py - 20); ctx.lineTo(px, py - 8); ctx.moveTo(px, py + 8); ctx.lineTo(px, py + 20); ctx.stroke();
      }
      const pw = Math.min(1.3, Math.hypot(dx, dy) / (S.H * 0.42));
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(S.W - 40, S.H * 0.2, 18, S.H * 0.6);
      ctx.fillStyle = pw > 1.05 ? '#ff4d4d' : pw > 0.7 ? '#ffd23f' : '#3ecf6e'; ctx.fillRect(S.W - 40, S.H * 0.8 - S.H * 0.6 * Math.min(1, pw / 1.3), 18, S.H * 0.6 * Math.min(1, pw / 1.3));
    }
    if (msgT > 0) text(ctx, msg, S.W / 2, S.H * 0.58, 34, msg.startsWith('GO') ? '#ffd23f' : '#fff');
    pop.draw(ctx, dt);
  });
  function end() { if (end.d) return; end.d = 1; F.close(); done({ goals, shots: A.shots }); }
}

// =====================================================================
// 🪁 ADU LAYANGAN — kemudikan layangan, sambar TALI lawan
// =====================================================================
export function aduLayangan(g, done) {
  const A = ACTIVITY.layangan;
  let t = A.time, me = { x: 0.35, y: 0.45 }, tgt = { x: 0.35, y: 0.45 }, foe = null, cuts = 0, lives = 3, fin = false, wind = 0, inv = 1, msg = '', msgT = 0;
  const keys = new Set();
  const pop = popups();
  const F = frame(g, '🪁 Adu Layangan', '<b>Kemudikan</b> layanganmu (seret / WASD). Tabrakkan ke <b>tali merah</b> lawan untuk memutusnya — jaga talimu sendiri!', () => end());
  const { ctx, S } = F;
  F.dbg = () => ({ me: { x: me.x * S.W, y: me.y * S.H }, foe: foe && { x: foe.x * S.W, y: foe.y * S.H, fall: foe.fall }, started: F.started, cuts, lives });
  const mA = () => ({ x: S.W * 0.08, y: S.H }), fA = () => ({ x: S.W * 0.92, y: S.H });
  const newFoe = () => { foe = { x: rand(0.55, 0.85), y: rand(0.15, 0.45), mode: 0, mt: 2, fall: 0 }; };
  newFoe();
  F.on(F.cv, 'pointerdown', (e) => { const p = F.pt(e); tgt = { x: p.x / S.W, y: p.y / S.H }; F.cv.setPointerCapture?.(e.pointerId); });
  F.on(F.cv, 'pointermove', (e) => { if (e.buttons || e.pointerType === 'mouse') { const p = F.pt(e); tgt = { x: p.x / S.W, y: p.y / S.H }; } });
  F.on(window, 'keydown', (e) => { const k = e.key.toLowerCase(); if ('wasd'.includes(k) || k.startsWith('arrow')) { keys.add(k); e.preventDefault(); } });
  F.on(window, 'keyup', (e) => keys.delete(e.key.toLowerCase()));
  F.run((dt) => {
    t -= dt; inv -= dt; msgT -= dt;
    wind += (Math.random() - 0.5) * dt * 1.6; wind *= 0.985;
    const kx = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
    const ky = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
    if (kx || ky) { tgt.x = me.x + kx * 0.3; tgt.y = me.y + ky * 0.3; }
    tgt.x = Math.max(0.05, Math.min(0.95, tgt.x)); tgt.y = Math.max(0.06, Math.min(0.8, tgt.y));
    me.x += ((tgt.x - me.x) * 2.6 + wind * 0.6) * dt; me.y += ((tgt.y - me.y) * 2.6 + Math.sin(t * 2) * 0.03) * dt;
    me.x = Math.max(0.03, Math.min(0.97, me.x)); me.y = Math.max(0.04, Math.min(0.85, me.y));
    const W = S.W, H = S.H, a1 = mA(), a2 = fA();
    if (foe.fall > 0) {
      foe.fall += dt; foe.y += dt * 0.5; foe.x += Math.sin(foe.fall * 6) * dt * 0.2;
      if (foe.y > 1.1) newFoe();
    } else {
      foe.mt -= dt; if (foe.mt <= 0) { foe.mode = Math.random() < 0.55 ? 1 : 0; foe.mt = rand(1.5, 3); }
      let gx, gy;
      if (foe.mode === 1) { const k = rand(0.4, 0.7); gx = a1.x / W + (me.x - a1.x / W) * k; gy = a1.y / H + (me.y - a1.y / H) * k; }
      else { gx = 0.6 + Math.sin(t * 0.9) * 0.3; gy = 0.25 + Math.cos(t * 1.3) * 0.15; }
      const sp = 0.36 + cuts * 0.07;
      const dx = gx - foe.x, dy = gy - foe.y, d = Math.hypot(dx, dy) || 1;
      foe.x += dx / d * Math.min(d, sp * dt); foe.y += dy / d * Math.min(d, sp * dt);
      const far = Math.hypot((me.x - foe.x) * W, (me.y - foe.y) * H) > 34;
      if (far && segD(me.x * W, me.y * H, a2.x, a2.y, foe.x * W, foe.y * H) < 18) {
        cuts++; foe.fall = 0.01; g.sfx.good(); haptic('perfect'); pop.add('PUTUS! ✂️', foe.x * W, foe.y * H, '#ffd23f', 28);
      } else if (far && inv <= 0 && segD(foe.x * W, foe.y * H, a1.x, a1.y, me.x * W, me.y * H) < 14) {
        lives--; inv = 1.6; g.sfx.bad(); haptic('bad'); msg = lives > 0 ? 'Talimu disambar! 😱' : 'Layanganmu putus…'; msgT = 1.2;
        me.y = Math.min(0.85, me.y + 0.15);
      }
    }
    F.stat(`⏱️ ${Math.max(0, Math.ceil(t))} · ✂️ ${cuts}/${A.need} · ${'🪁'.repeat(Math.max(0, lives))}`);
    if ((cuts >= A.need || lives <= 0 || t <= 0) && !fin) { fin = true; setTimeout(end, 700); }
  }, (dt) => {
    const W = S.W, H = S.H;
    drawBg(ctx, S, 'langit', paintLangit);   // v0.19.6
    emoji(ctx, '☁️', (t * 14) % (W + 100) - 50, H * 0.15, 46, 0, 0.8); emoji(ctx, '☁️', W - ((t * 8) % (W + 100)), H * 0.35, 36, 0, 0.7);
    // v0.34: rumput bergradasi + garis angin; layangan digambar (motif, ekor berkibar) bukan emoji
    const gr = ctx.createLinearGradient(0, H * 0.9, 0, H); gr.addColorStop(0, '#7cb860'); gr.addColorStop(1, '#4e8a3c'); ctx.fillStyle = gr; ctx.fillRect(0, H * 0.92, W, H * 0.08);
    ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) { const y = H * (0.18 + i * 0.15), x = ((t * (90 + i * 25) + i * 210) % (W + 160)) - 80; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 30, y - 6, x + 60, y); ctx.stroke(); }
    const a1 = mA(), a2 = fA();
    // tali melengkung (gelasan)
    const line = (ax, ay, bx, by, col, w) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo((ax + bx) / 2, Math.max(ay, by) - (ay - by) * 0.2 + 18, bx, by); ctx.stroke(); };
    line(a2.x, a2.y, foe.x * W, foe.y * H, '#d32f2f', 2.5);
    line(a1.x, a1.y, me.x * W, me.y * H, inv > 0 && Math.floor(inv * 10) % 2 ? '#fff' : '#1a237e', 2.5);
    emoji(ctx, '🧒', a1.x + 4, H - 26, 40); emoji(ctx, '👦', a2.x - 4, H - 26, 40);
    drawKite(ctx, foe.x * W, foe.y * H, 46, foe.fall > 0 ? foe.fall * 5 : 0.2 + Math.sin(t * 2.3) * 0.08, ['#e53935', '#ffffff', '#ffca28'], t, 1);
    drawKite(ctx, me.x * W, me.y * H, 54, Math.sin(t * 3) * 0.15, ['#1e88e5', '#ffd23f', '#43a047'], t, inv > 0 ? 0.6 : 1);
    text(ctx, 'KAMU', me.x * W, me.y * H - 42, 14, '#fff59d');
    if (msgT > 0) text(ctx, msg, W / 2, H * 0.5, 28);
    pop.draw(ctx, dt);
  });
  function end() { if (end.d) return; end.d = 1; F.close(); done({ win: cuts >= A.need, cuts }); }
}

// =====================================================================
// 🥊 TINJU KAMPUNG (v0.21) — latihan tanding di sasana taman, gaya kartun.
// Lawan memberi aba-aba (sarung tangan ditarik ke belakang) → HINDARI ke arah
// berlawanan (swipe kiri/kanan) atau TAHAN (swipe bawah). Hindaran tepat membuka
// CELAH: lawan pusing sebentar → TAP untuk memukul. Tanpa darah: bintang & "POW!".
// =====================================================================
function paintSasana(x, W, H) {
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1d1b33'); g.addColorStop(0.55, '#3a2d5c'); g.addColorStop(1, '#2b2140');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // lampu sorot
  for (const lx of [0.25, 0.75]) { const rg = x.createRadialGradient(W * lx, 0, 4, W * lx, H * 0.2, H * 0.7); rg.addColorStop(0, 'rgba(255,240,190,.35)'); rg.addColorStop(1, 'rgba(255,240,190,0)'); x.fillStyle = rg; x.fillRect(0, 0, W, H); }
  // penonton (siluet warna-warni)
  const fans = ['#e53935', '#fdd835', '#1e88e5', '#8e24aa', '#43a047', '#fb8c00'];
  for (let i = 8; i < W; i += 22) { const y = H * 0.46 + ((i / 22 | 0) % 2) * 6; x.fillStyle = fans[(i / 22 | 0) % fans.length]; x.globalAlpha = 0.55; x.beginPath(); x.arc(i, y, 8, 0, 7); x.fill(); x.fillRect(i - 8, y + 6, 16, 18); }
  x.globalAlpha = 1;
  // lantai ring + tali
  x.fillStyle = '#2f7fd1'; x.fillRect(0, H * 0.78, W, H * 0.22);
  x.fillStyle = 'rgba(255,255,255,.12)'; x.fillRect(0, H * 0.78, W, 6);
  ['#e53935', '#fafafa', '#1e88e5'].forEach((c, i) => { x.fillStyle = c; x.fillRect(0, H * (0.56 + i * 0.07), W, 5); });
  x.fillStyle = '#b0bec5'; x.fillRect(W * 0.04, H * 0.5, 10, H * 0.3); x.fillRect(W * 0.96 - 10, H * 0.5, 10, H * 0.3);
}

/** Lawan kartun: pose guard | windL | windR | strikeL | strikeR | open | hit | ko. (x,y)=kaki, h=tinggi. */
function drawBoxer(ctx, x, y, h, pose, t) {
  const u = h / 10;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (pose === 'ko') { ctx.translate(x, y - 0.8 * u); ctx.rotate(-Math.PI / 2.2); ctx.translate(-x, -(y - 0.8 * u)); }
  const sway = pose === 'guard' ? Math.sin(t * 5) * 0.25 * u : pose === 'open' ? Math.sin(t * 9) * 0.5 * u : 0;
  const hip = { x: x + sway * 0.5, y: y - 4.2 * u }, neck = { x: x + sway, y: y - 7.4 * u };
  const ol = '#2b2140';
  const line = (a, b, col, w) => { ctx.strokeStyle = ol; ctx.lineWidth = w + 4; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); };
  // kaki & celana pendek
  line(hip, { x: x - 1.4 * u, y }, '#c68642', 1.1 * u); line(hip, { x: x + 1.4 * u, y }, '#c68642', 1.1 * u);
  ctx.fillStyle = '#1565c0'; ctx.strokeStyle = ol; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(hip.x - 1.7 * u, hip.y - 0.6 * u); ctx.lineTo(hip.x + 1.7 * u, hip.y - 0.6 * u); ctx.lineTo(hip.x + 1.9 * u, hip.y + 1.6 * u); ctx.lineTo(hip.x - 1.9 * u, hip.y + 1.6 * u); ctx.closePath(); ctx.fill(); ctx.stroke();
  // badan (kaus kutang)
  ctx.fillStyle = '#eceff1';
  ctx.beginPath(); ctx.moveTo(neck.x - 1.8 * u, neck.y + 0.3 * u); ctx.lineTo(neck.x + 1.8 * u, neck.y + 0.3 * u); ctx.lineTo(hip.x + 1.6 * u, hip.y - 0.4 * u); ctx.lineTo(hip.x - 1.6 * u, hip.y - 0.4 * u); ctx.closePath(); ctx.fill(); ctx.stroke();
  // kepala
  const hc = { x: neck.x, y: neck.y - 1.3 * u };
  ctx.fillStyle = '#c68642'; ctx.beginPath(); ctx.arc(hc.x, hc.y, 1.35 * u, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#c62828'; ctx.fillRect(hc.x - 1.4 * u, hc.y - 0.75 * u, 2.8 * u, 0.4 * u);   // ikat kepala merah
  ctx.fillStyle = ol;
  if (pose === 'open' || pose === 'ko' || pose === 'hit') {   // mata x / pusing
    for (const s of [-1, 1]) { const ex = hc.x + s * 0.5 * u, ey = hc.y + 0.05 * u; ctx.lineWidth = 2.5; ctx.strokeStyle = ol; ctx.beginPath(); ctx.moveTo(ex - 0.18 * u, ey - 0.18 * u); ctx.lineTo(ex + 0.18 * u, ey + 0.18 * u); ctx.moveTo(ex + 0.18 * u, ey - 0.18 * u); ctx.lineTo(ex - 0.18 * u, ey + 0.18 * u); ctx.stroke(); }
  } else { ctx.beginPath(); ctx.arc(hc.x - 0.5 * u, hc.y, 0.15 * u, 0, 7); ctx.arc(hc.x + 0.5 * u, hc.y, 0.15 * u, 0, 7); ctx.fill(); ctx.fillRect(hc.x - 0.75 * u, hc.y - 0.38 * u, 0.5 * u, 0.1 * u); ctx.fillRect(hc.x + 0.25 * u, hc.y - 0.38 * u, 0.5 * u, 0.1 * u); }
  ctx.strokeStyle = ol; ctx.lineWidth = 2.5; ctx.beginPath();
  if (pose === 'hit' || pose === 'open') ctx.arc(hc.x, hc.y + 0.65 * u, 0.25 * u, 0, 7); else ctx.arc(hc.x, hc.y + 0.4 * u, 0.4 * u, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  // lengan + sarung tinju
  const sh = (s) => ({ x: neck.x + s * 1.7 * u, y: neck.y + 0.6 * u });
  const glove = (s) => {
    const k = { guard: [0.9, -1.6, 1.25], windL: s < 0 ? [2.6, -0.4, 1.1] : [0.9, -1.6, 1.25], windR: s > 0 ? [2.6, -0.4, 1.1] : [0.9, -1.6, 1.25],
      strikeL: s < 0 ? [0.2, -0.2, 2.6] : [0.9, -1.6, 1.25], strikeR: s > 0 ? [0.2, -0.2, 2.6] : [0.9, -1.6, 1.25],
      open: [2.2, 2.4, 1.2], hit: [2.4, 1.0, 1.2], ko: [2.6, 2.2, 1.2] }[pose] || [0.9, -1.6, 1.25];
    return { x: neck.x + s * k[0] * u, y: neck.y + k[1] * u, r: k[2] * u };
  };
  for (const s of [-1, 1]) {
    const gl = glove(s); line(sh(s), gl, '#c68642', 0.95 * u);
    ctx.fillStyle = '#e53935'; ctx.strokeStyle = ol; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(gl.x, gl.y, gl.r, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.arc(gl.x - gl.r * 0.3, gl.y - gl.r * 0.35, gl.r * 0.35, 0, 7); ctx.fill();
  }
  // bintang pusing
  if (pose === 'open' || pose === 'ko') for (let i = 0; i < 3; i++) { const a = t * 4 + i * 2.1; emoji(ctx, '⭐', hc.x + Math.cos(a) * 1.8 * u, hc.y - 1.8 * u + Math.sin(a) * 0.4 * u, 0.9 * u); }
  ctx.restore();
}

export function tinjuKampung(g, done) {
  const A = ACTIVITY.tinju;
  let opp = A.oppHp, me = 100, t = 0, left = A.time, fin = false, state = 'guard', st = 1.2, side = 0, dodge = 0, dodgeT = 0, block = 0;
  let hits = 0, dodges = 0, combo = 0, msg = '', msgT = 0, shake = 0, punchT = 0, punchSide = 1, flash = 0, taught = 0;
  const pop = popups();
  const F = frame(g, '🥊 Tinju Kampung', '<b>Swipe kiri/kanan</b> menghindar saat lawan ancang-ancang, <b>swipe bawah</b> tahan, <b>tap</b> pukul saat lawan pusing. PC: ←/→, ↓, Spasi.', () => end());
  const { ctx, S } = F;
  F.dbg = () => ({ state, side, opp, me, started: F.started, hits, dodges });
  const prog = () => 1 - left / A.time;
  const windup = () => A.windup[0] + (A.windup[1] - A.windup[0]) * prog();
  const say = (m, d = 0.7) => { msg = m; msgT = d; };
  const doDodge = (dir) => {   // dir: -1 kiri, +1 kanan
    if (!F.started || fin || dodgeT > 0) return;
    dodge = dir; dodgeT = 0.42;
  };
  const doBlock = () => { if (!F.started || fin) return; block = 0.5; };
  const doPunch = () => {
    if (!F.started || fin || punchT > 0) return;
    punchT = 0.2; punchSide = -punchSide;
    if (state === 'open') {
      combo++; hits++; const dmg = A.punch + Math.min(combo, 5) * 2;
      opp = Math.max(0, opp - dmg); flash = 0.15; shake = 0.15;
      pop.add(combo > 2 ? `POW! ×${combo}` : 'POW!', S.W / 2 + punchSide * 40, S.H * 0.32, '#ffd23f', 26);
      g.sfx.tone(180 - combo * 8, 0.09, { type: 'square', vol: 0.12, slideTo: 90 }); haptic('press');
      if (opp <= 0) { state = 'ko'; st = 99; say('K.O.! 🏆', 3); g.sfx.achieve(); fin = true; setTimeout(end, 1800); }
    } else if (state === 'guard' || state === 'hit') {
      opp = Math.max(0, opp - 1); say('Ketahan!', 0.5); g.sfx.tone(320, 0.05, { type: 'triangle', vol: 0.06 });
    }
  };
  // input sentuh: swipe = hindar/tahan, tap = pukul
  let sx = 0, sy = 0, down = false;
  F.on(F.cv, 'pointerdown', (e) => { const p = F.pt(e); sx = p.x; sy = p.y; down = true; });
  F.on(F.cv, 'pointermove', (e) => {
    if (!down) return; const p = F.pt(e), dx = p.x - sx, dy = p.y - sy;
    if (Math.hypot(dx, dy) < 28) return;
    down = false;
    if (Math.abs(dx) > Math.abs(dy)) doDodge(dx > 0 ? 1 : -1); else if (dy > 0) doBlock(); else doPunch();
  });
  F.on(F.cv, 'pointerup', () => { if (down) doPunch(); down = false; });
  F.on(window, 'keydown', (e) => {
    if (e.repeat) return;
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') { e.preventDefault(); doDodge(-1); }
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') { e.preventDefault(); doDodge(1); }
    else if (k === 'ArrowDown' || k === 's' || k === 'S') { e.preventDefault(); doBlock(); }
    else if (k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W' || k === 'Enter') { e.preventDefault(); doPunch(); }
  });
  F.run((dt) => {
    t += dt; left = Math.max(0, left - dt); msgT -= dt; shake = Math.max(0, shake - dt); flash = Math.max(0, flash - dt);
    dodgeT = Math.max(0, dodgeT - dt); if (dodgeT <= 0) dodge = 0; block = Math.max(0, block - dt); punchT = Math.max(0, punchT - dt);
    if (fin) return;
    st -= dt;
    if (state === 'guard' && st <= 0) {
      state = 'wind'; side = Math.random() < 0.5 ? -1 : 1; st = windup();
      if (taught < 2) { say(side < 0 ? 'Awas kiri! → hindar KANAN' : 'Awas kanan! → hindar KIRI', st); taught++; }
      g.sfx.tone(520, 0.06, { type: 'square', vol: 0.05 });
    } else if (state === 'wind' && st <= 0) {
      state = 'strike'; st = 0.16;
      // lawan memukul dari sisi `side` (layar) → hindar ke sisi berlawanan
      if (dodge === -side) { state = 'open'; st = A.openTime; combo = 0; dodges++; say('Celah! PUKUL! 👊', 0.9); haptic('press'); g.sfx.tone(880, 0.08, { type: 'triangle', vol: 0.08 }); }
      else if (block > 0) { me = Math.max(0, me - A.blockDmg); say('Ditahan 🛡️', 0.6); shake = 0.12; g.sfx.tone(240, 0.07, { type: 'square', vol: 0.06 }); }
      else { me = Math.max(0, me - A.hitDmg); say('Kena! 😵', 0.7); shake = 0.3; flash = 0.25; haptic('bad'); g.sfx.bad(); }
      if (me <= 0) { fin = true; say('Kalah… latihan lagi!', 2.5); setTimeout(end, 1600); }
    } else if (state === 'strike' && st <= 0) { state = 'guard'; st = A.guard[0] + Math.random() * (A.guard[1] - A.guard[0]) * (1 - prog() * 0.4); }
    else if (state === 'open' && st <= 0) { state = 'guard'; st = 0.8 + Math.random() * 0.6; combo = 0; }
    F.stat(`🥊 Lawan ${Math.ceil(opp)} · Kamu ${Math.ceil(me)} · ⏱ ${Math.ceil(left)}`);
    if (left <= 0) { fin = true; say(opp < me * A.oppHp / 100 ? 'Menang angka! 🏆' : 'Seri / kalah angka', 2.5); setTimeout(end, 1400); }
  }, (dt) => {
    ctx.save();
    if (shake) ctx.translate((Math.random() - 0.5) * 14 * shake / 0.3, (Math.random() - 0.5) * 10 * shake / 0.3);
    drawBg(ctx, S, 'sasana', paintSasana);
    // pandangan bergeser saat menghindar
    const off = dodge * S.W * 0.12 * Math.sin(Math.min(1, (0.42 - dodgeT) / 0.42) * Math.PI);
    const ox = S.W / 2 - off, h = Math.min(S.H * 0.6, 240);
    const pose = state === 'ko' ? 'ko' : state === 'open' ? 'open' : state === 'wind' ? (side < 0 ? 'windL' : 'windR') : state === 'strike' ? (side < 0 ? 'strikeL' : 'strikeR') : 'guard';
    // v0.34: Bang Kumis HD (render 3D Pak Bejo bersarung tinju) — pose mengikuti state
    const sh = Math.min(S.H * 0.92, 330), sp = punchT > 0 && state === 'open' ? 'hurt' : { guard: 'guard', windL: 'windup', windR: 'windup', strikeL: 'punch', strikeR: 'punch', open: 'dizzy', ko: 'hurt' }[pose];
    const lunge = pose.startsWith('strike') ? 1.14 : 1, breathe = pose === 'guard' ? 1 + Math.sin(t * 4) * 0.012 : 1;
    const ko = pose === 'ko';
    const drawn = spr(ctx, 'tinju_' + sp, ox, S.H * 1.0 + (ko ? sh * 0.1 : 0), sh * lunge, { flip: side > 0 && sp !== 'guard' && sp !== 'dizzy', sy: breathe, rot: ko ? -0.5 : pose.startsWith('wind') ? side * 0.06 : 0, alpha: ko ? 0.95 : 1 });
    if (!drawn) drawBoxer(ctx, ox, S.H * 0.9, h, pose, t);
    else if (pose === 'open' || ko) for (let i = 0; i < 3; i++) { const a = t * 4 + i * 2.1; emoji(ctx, '⭐', ox + Math.cos(a) * sh * 0.12, S.H - sh * 0.93 + Math.sin(a) * sh * 0.03, 20); }
    // tanda ancang-ancang
    if (state === 'wind') { const a = 0.5 + 0.5 * Math.sin(t * 25); text(ctx, '❗', ox + side * h * 0.33, S.H * 0.9 - h * 0.85, 30, `rgba(255,210,63,${a})`); }
    // sarung tangan pemain (sudut pandang orang pertama)
    const gy = S.H * (block > 0 ? 0.62 : 0.9), gr = Math.min(S.W, S.H) * 0.11;
    for (const s of [-1, 1]) {
      const punching = punchT > 0 && s === punchSide;
      const gx = S.W / 2 + s * S.W * (block > 0 ? 0.08 : 0.22) + (punching ? -s * S.W * 0.12 : 0) + off * 0.4;
      const yy = punching ? S.H * 0.48 : gy;
      drawGlove(ctx, gx, yy, punching ? gr * 0.85 : gr, s);   // v0.34: sarung tinju bergambar (jempol, manset)
    }
    if (flash) { ctx.fillStyle = `rgba(255,255,255,${flash * 2})`; ctx.fillRect(0, 0, S.W, S.H); }
    ctx.restore();
    // bar tenaga
    const bar = (x, y, w, v, col, label) => { ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(x, y, w, 12); ctx.fillStyle = col; ctx.fillRect(x, y, w * v, 12); text(ctx, label, x + w / 2, y - 9, 13); };
    bar(S.W * 0.08, 34, S.W * 0.3, me / 100, '#43a047', 'Kamu');
    bar(S.W * 0.62, 34, S.W * 0.3, opp / A.oppHp, '#e53935', 'Bang Kumis');
    if (msgT > 0) text(ctx, msg, S.W / 2, 74, 22, msg.includes('PUKUL') || msg.includes('K.O') ? '#ffd23f' : '#fff');
    pop.draw(ctx, dt);
  });
  function end() { if (end.d) return; end.d = 1; F.close(); done({ win: opp <= 0 || (left <= 0 && opp < me * A.oppHp / 100), ko: opp <= 0, hits, dodges, me: Math.round(me), opp: Math.round(opp) }); }
}

// =====================================================================
// 🎣 MANCING (v0.22) — empang Pak Haji di dekat pangkalan ojek.
// 1) Tap saat bar kekuatan pas → lempar kail (makin jauh, ikan makin besar)
// 2) Pelampung tenggelam "❗" → tap CEPAT untuk menyangkut (terlalu cepat = ikan kabur)
// 3) Tarik: TAHAN untuk menggulung, LEPAS agar senar tak putus — jaga jarum di zona hijau
// =====================================================================
const FISH = [
  { id: 'lele', name: 'Lele', col: '#5d4e3c', len: 1.0, w: 30, price: 3500, far: 0 },
  { id: 'nila', name: 'Nila', col: '#7d8c95', len: 0.9, w: 30, price: 5000, far: 0.2 },
  { id: 'mas', name: 'Ikan Mas', col: '#f0a020', len: 1.0, w: 20, price: 7000, far: 0.45 },
  { id: 'gurame', name: 'Gurame', col: '#a89060', len: 1.35, w: 9, price: 13000, far: 0.7 },
  { id: 'sepatu', name: 'Sepatu Bot 🥾', col: '#3e3e3e', len: 0.8, w: 8, price: 0, far: 0, junk: true },
];
function drawFish(ctx, x, y, s, col, rot = 0, flip = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(flip, 1);
  ctx.fillStyle = col; ctx.strokeStyle = '#2b2140'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, 0, s, s * 0.45, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-s * 0.9, 0); ctx.lineTo(-s * 1.45, -s * 0.42); ctx.lineTo(-s * 1.45, s * 0.42); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.ellipse(s * 0.1, -s * 0.15, s * 0.5, s * 0.14, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s * 0.55, -s * 0.08, s * 0.13, 0, 7); ctx.fill(); ctx.fillStyle = '#2b2140'; ctx.beginPath(); ctx.arc(s * 0.58, -s * 0.08, s * 0.06, 0, 7); ctx.fill();
  ctx.restore();
}
function paintEmpang(x, W, H) {
  const sky = x.createLinearGradient(0, 0, 0, H * 0.4); sky.addColorStop(0, '#8fd3ff'); sky.addColorStop(1, '#e8f7ff');
  x.fillStyle = sky; x.fillRect(0, 0, W, H * 0.4);
  for (let i = 0; i < W; i += 60) { x.fillStyle = (i / 60 | 0) % 2 ? '#2e7d32' : '#388e3c'; x.beginPath(); x.arc(i + 30, H * 0.3, 42, Math.PI, 0); x.fill(); }
  x.fillStyle = '#6d8f3a'; x.fillRect(0, H * 0.34, W, H * 0.06);
  const wa = x.createLinearGradient(0, H * 0.4, 0, H); wa.addColorStop(0, '#4aa3b8'); wa.addColorStop(1, '#1f5f73');
  x.fillStyle = wa; x.fillRect(0, H * 0.4, W, H * 0.6);
  x.fillStyle = 'rgba(255,255,255,.25)'; for (let i = 0; i < W; i += 46) x.fillRect(i, H * 0.42 + (i % 3) * 3, 22, 2);
  // pematang & pemancing
  x.fillStyle = '#7a5a3a'; x.fillRect(0, H * 0.36, W * 0.16, H * 0.64);
  x.fillStyle = '#5c4126'; for (let k = 0; k < 6; k++) x.fillRect(0, H * 0.4 + k * H * 0.1, W * 0.16, 3);
  // tanaman air
  x.fillStyle = '#2e7d32'; for (let i = W * 0.2; i < W; i += 90) { x.beginPath(); x.ellipse(i, H * 0.95, 8, 40, 0.2, 0, 7); x.fill(); }
}

export function mancing(g, done) {
  const A = ACTIVITY.mancing;
  let phase = 'aim', pow = 0, powDir = 1, dist = 0, bob = { x: 0, y: 0 }, wait = 0, bite = 0, fish = null;
  let tension = 0.4, prog = 0, hold = false, slack = 0, t = 0, left = A.time, fin = false, catches = [], msg = '', msgT = 0, showT = 0, shown = null;
  const swim = Array.from({ length: 6 }, () => ({ x: Math.random(), y: 0.55 + Math.random() * 0.35, v: (Math.random() < 0.5 ? -1 : 1) * (0.03 + Math.random() * 0.05), s: 12 + Math.random() * 10 }));
  const pop = popups();
  const F = frame(g, '🎣 Mancing di Empang', '<b>Tap</b> lempar kail · tunggu pelampung tenggelam <b>❗</b> lalu tap · <b>tahan</b> untuk tarik, <b>lepas</b> kalau jarum masuk merah. PC: Spasi.', () => end());
  const { ctx, S } = F;
  F.dbg = () => ({ phase, pow, bite, tension, prog, started: F.started, catches: catches.length, value: catches.reduce((a, f) => a + f.price, 0) });
  const say = (m, d = 1) => { msg = m; msgT = d; };
  const rod = () => ({ x: S.W * 0.13, y: S.H * 0.3 });
  const pickFish = () => {
    const pool = FISH.map(f => ({ f, w: f.w * (f.far ? Math.max(0.15, 1 - Math.abs(dist - (0.3 + f.far)) * 1.6) : 1) }));
    let r = Math.random() * pool.reduce((a, p) => a + p.w, 0);
    for (const p of pool) { r -= p.w; if (r <= 0) return p.f; }
    return FISH[0];
  };
  const press = () => {
    if (!F.started || fin) return;
    if (phase === 'aim') {
      dist = pow; phase = 'cast'; wait = 0.5;
      bob = { x: S.W * (0.28 + dist * 0.62), y: S.H * 0.44 };
      g.sfx.tone(600, 0.12, { type: 'sine', vol: 0.08, slideTo: 300 });
    } else if (phase === 'wait') { say('Kecepetan! Ikannya kabur 🐟💨', 1.1); phase = 'aim'; }
    else if (phase === 'bite') {
      fish = pickFish(); phase = 'reel'; tension = 0.45; prog = 0.12; slack = 0; hold = true;
      say(`Nyangkut! ${fish.junk ? '…kok berat ya?' : 'Tarik!'}`, 0.9); haptic('press');
      g.sfx.tone(880, 0.08, { type: 'triangle', vol: 0.09 });
    } else if (phase === 'reel') hold = true;
  };
  const release = () => { hold = false; };
  F.on(F.cv, 'pointerdown', press);
  F.on(window, 'pointerup', release);
  F.on(window, 'keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); press(); } });
  F.on(window, 'keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') release(); });
  F.run((dt) => {
    t += dt; msgT -= dt; showT -= dt;
    if (!fin) left = Math.max(0, left - dt);
    for (const f of swim) { f.x += f.v * dt; if (f.x < 0.18 || f.x > 1.02) f.v *= -1; }
    if (phase === 'aim') { pow += powDir * dt * 0.9; if (pow > 1) { pow = 1; powDir = -1; } if (pow < 0) { pow = 0; powDir = 1; } }
    else if (phase === 'cast') { wait -= dt; if (wait <= 0) { phase = 'wait'; wait = 0.9 + Math.random() * 1.6; } }   // v0.34: tunggu lebih singkat (dulu 1,4–4 dtk)
    else if (phase === 'wait') { wait -= dt; if (wait <= 0) { phase = 'bite'; bite = A.biteWindow; g.sfx.tone(300, 0.05, { type: 'square', vol: 0.05 }); } }
    else if (phase === 'bite') { bite -= dt; if (bite <= 0) { say('Telat! Umpannya dimakan 😅', 1.1); phase = 'aim'; } }
    else if (phase === 'reel') {
      // ikan menarik-narik; makin besar ikan makin kuat
      const pull = (0.25 + fish.len * 0.25) * (0.6 + 0.6 * Math.sin(t * (2.2 + fish.len) + Math.sin(t * 0.9) * 2));
      tension += (hold ? 0.55 : -0.7) * dt + pull * dt * 0.55;
      tension = Math.max(0, Math.min(1, tension));
      const inGreen = tension > A.green[0] && tension < A.green[1];
      if (hold && inGreen) prog += dt * (0.32 / fish.len);
      else if (!hold) prog -= dt * 0.06;
      if (tension >= 0.995) { say('Senar putus! 💥', 1.2); phase = 'aim'; g.sfx.bad(); haptic('bad'); }
      else if (tension < 0.05) { slack += dt; if (slack > 1.4) { say('Ikannya lepas…', 1.1); phase = 'aim'; } } else slack = 0;
      if (prog >= 1) {
        catches.push(fish); shown = fish; showT = 1.6;
        pop.add(fish.junk ? 'Zonk! 🥾' : `+${fish.name}`, S.W * 0.5, S.H * 0.35, fish.junk ? '#ff8a80' : '#ffd23f', 24);
        if (!fish.junk) { g.sfx.cash(); haptic('perfect'); } else g.sfx.bad();
        phase = 'aim';
      }
    }
    F.stat(`🐟 ${catches.filter(f => !f.junk).length} ekor · ${rp(catches.reduce((a, f) => a + f.price, 0))} · ⏱ ${Math.ceil(left)}`);
    if (left <= 0 && !fin && phase !== 'reel') { fin = true; setTimeout(end, 600); }
  }, (dt) => {
    drawBg(ctx, S, 'empang', paintEmpang);
    for (const f of swim) drawFish(ctx, f.x * S.W, f.y * S.H, f.s, 'rgba(20,50,60,.35)', 0, f.v > 0 ? 1 : -1);
    const R = rod();
    // v0.34: Pak Mirza HD duduk di papan tepi empang (render 3D) — joran keluar dari tangannya
    const bend = phase === 'reel' ? tension * 40 : 0;
    const tip = { x: R.x + S.W * 0.1, y: R.y - 40 + bend };
    let hand = { x: S.W * 0.05 + 30, y: S.H * 0.3 };
    if (SPR.pemancing) {
      const ph = Math.min(S.H * 0.46, 170), pb = S.H * 0.5, pw = SPR.pemancing.width * ph / SPR.pemancing.height, px = S.W * 0.075;
      const pl = ctx.createLinearGradient(0, pb - 4, 0, pb + 14); pl.addColorStop(0, '#a5733f'); pl.addColorStop(1, '#6b4523');
      ctx.fillStyle = pl; ctx.strokeStyle = '#2b2140'; ctx.lineWidth = 2.5; ctx.fillRect(-10, pb - 6, px + pw * 0.4, 16); ctx.strokeRect(-10, pb - 6, px + pw * 0.4, 16);
      ctx.fillStyle = '#6b4523'; ctx.fillRect(px - pw * 0.25, pb + 10, 8, S.H * 0.12); ctx.fillRect(px + pw * 0.15, pb + 10, 8, S.H * 0.12);
      const sway = phase === 'reel' ? Math.sin(t * 18) * 0.015 : 0;
      spr(ctx, 'pemancing', px, pb + ph * 0.18, ph, { shadow: false, rot: sway });
      hand = { x: px - pw / 2 + SPR_HAND.pemancing[0] * pw, y: pb + ph * 0.18 - ph + SPR_HAND.pemancing[1] * ph };
    } else {
      ctx.fillStyle = '#b83a2e'; ctx.strokeStyle = '#2b2140'; ctx.lineWidth = 3; ctx.fillRect(S.W * 0.05, S.H * 0.27, 34, 46); ctx.strokeRect(S.W * 0.05, S.H * 0.27, 34, 46);
      ctx.fillStyle = '#d9a273'; ctx.beginPath(); ctx.arc(S.W * 0.05 + 17, S.H * 0.27 - 14, 14, 0, 7); ctx.fill(); ctx.stroke();
    }
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#3e2a17'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(hand.x - 14, hand.y + 10); ctx.quadraticCurveTo(R.x + 20, R.y - 30, tip.x, tip.y); ctx.stroke();
    ctx.strokeStyle = '#8d6a3f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(hand.x - 14, hand.y + 10); ctx.quadraticCurveTo(R.x + 20, R.y - 30, tip.x, tip.y); ctx.stroke();
    ctx.fillStyle = '#333'; ctx.beginPath(); ctx.arc(hand.x - 6, hand.y + 6, 5, 0, 7); ctx.fill();   // gulungan senar
    if (phase !== 'aim') {
      const by = bob.y + (phase === 'bite' ? 10 + Math.sin(t * 40) * 4 : Math.sin(t * 3) * 3);
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.quadraticCurveTo((tip.x + bob.x) / 2, by - (phase === 'reel' ? 10 - tension * 30 : -20), bob.x, by); ctx.stroke();
      ctx.fillStyle = '#e53935'; ctx.strokeStyle = '#2b2140'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(bob.x, by, 7, Math.PI, 0); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(bob.x, by, 7, 0, Math.PI); ctx.fill(); ctx.stroke();
      if (phase === 'bite') text(ctx, '❗ TAP!', bob.x, by - 34, 26, '#ffd23f');
      if (phase === 'reel') drawFish(ctx, bob.x - 10, by + 30 + Math.sin(t * 8) * 6, 18 * fish.len, fish.col, Math.sin(t * 6) * 0.3, -1);
    }
    // UI per fase
    if (phase === 'aim') {
      const bw = S.W * 0.5, bx = S.W * 0.3, by = S.H * 0.16;
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(bx, by, bw, 16);
      const gr = ctx.createLinearGradient(bx, 0, bx + bw, 0); gr.addColorStop(0, '#9be7ff'); gr.addColorStop(0.6, '#43a047'); gr.addColorStop(1, '#ffd23f');
      ctx.fillStyle = gr; ctx.fillRect(bx, by, bw * pow, 16);
      text(ctx, 'Tap untuk lempar — makin jauh, ikan makin besar', S.W * 0.55, by - 14, 15);
    }
    if (phase === 'reel') {
      const bx = S.W * 0.9, by = S.H * 0.15, bh = S.H * 0.7;
      ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(bx - 12, by, 24, bh);
      ctx.fillStyle = 'rgba(67,160,71,.85)'; ctx.fillRect(bx - 12, by + bh * (1 - A.green[1]), 24, bh * (A.green[1] - A.green[0]));
      ctx.fillStyle = 'rgba(229,57,53,.8)'; ctx.fillRect(bx - 12, by, 24, bh * (1 - A.green[1]) * 0.5);
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#2b2140'; ctx.lineWidth = 3; const ny = by + bh * (1 - tension); ctx.fillRect(bx - 18, ny - 4, 36, 8); ctx.strokeRect(bx - 18, ny - 4, 36, 8);
      text(ctx, hold ? 'TARIK' : 'lepas', bx, by - 14, 14);
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(S.W * 0.3, S.H * 0.12, S.W * 0.45, 12);
      ctx.fillStyle = '#ffd23f'; ctx.fillRect(S.W * 0.3, S.H * 0.12, S.W * 0.45 * Math.max(0, prog), 12);
    }
    if (showT > 0 && shown) { drawFish(ctx, S.W * 0.5, S.H * 0.55, 40 * shown.len, shown.col); text(ctx, shown.junk ? 'Sepatu bot… zonk!' : `${shown.name} · ${rp(shown.price)}`, S.W * 0.5, S.H * 0.7, 20, '#fff'); }
    if (msgT > 0) text(ctx, msg, S.W * 0.55, S.H * 0.25, 20, '#fff');
    pop.draw(ctx, dt);
  });
  function end() { if (end.d) return; end.d = 1; F.close(); done({ fish: catches.filter(f => !f.junk).length, junk: catches.filter(f => f.junk).length, value: catches.reduce((a, f) => a + f.price, 0), best: catches.filter(f => !f.junk).sort((a, b) => b.price - a.price)[0]?.name || null }); }
}

// =====================================================================
// 🥭 PETIK MANGGA (v0.22) — pohon mangga halaman kos.
// Geser GALAH ke mangga MATANG (kuning-oranye) lalu tahan sebentar → jatuh ke
// keranjang. Mangga hijau = mentah (jangan), cokelat = busuk. Hindari sarang tawon!
// =====================================================================
function paintPohon(x, W, H) {
  // v0.34: pohon mangga dilukis ulang — langit berawan, tembok & genteng kos bertekstur, batang berkulit kayu,
  // tajuk daun berlapis (gelap→terang) supaya setara gaya latar HD minigame lain
  let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sky = x.createLinearGradient(0, 0, 0, H * 0.6); sky.addColorStop(0, '#6fb8ee'); sky.addColorStop(1, '#d9f0ff'); x.fillStyle = sky; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(255,255,255,.85)'; for (let c = 0; c < 5; c++) { const cx = R() * W, cy = H * (0.05 + R() * 0.25); for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(cx + (k - 2) * 18, cy + (k % 2) * -8, 16 + R() * 12, 0, 7); x.fill(); } }
  // genteng
  const rt = H * 0.55, rb = H * 0.63; const rg = x.createLinearGradient(0, rt, 0, rb); rg.addColorStop(0, '#c0623a'); rg.addColorStop(1, '#8a3a1e'); x.fillStyle = rg; x.fillRect(0, rt, W, rb - rt);
  x.strokeStyle = 'rgba(60,20,10,.45)'; x.lineWidth = 1.5; for (let i = 0; i < W; i += 18) { x.beginPath(); x.moveTo(i, rt); x.quadraticCurveTo(i + 9, rt + 6, i + 18, rt); x.stroke(); x.beginPath(); x.moveTo(i, rt); x.lineTo(i, rb); x.stroke(); }
  x.beginPath(); x.moveTo(0, rt + (rb - rt) / 2); x.lineTo(W, rt + (rb - rt) / 2); x.stroke();
  // tembok plester + jendela
  const wg = x.createLinearGradient(0, rb, 0, H * 0.92); wg.addColorStop(0, '#efdcb8'); wg.addColorStop(1, '#e2c99c'); x.fillStyle = wg; x.fillRect(0, rb, W, H * 0.92 - rb);
  x.fillStyle = 'rgba(150,110,60,.08)'; for (let i = 0; i < 260; i++) { x.beginPath(); x.arc(R() * W, rb + R() * (H * 0.92 - rb), 1 + R() * 2.5, 0, 7); x.fill(); }
  for (const wx of [0.12, 0.8]) { x.fillStyle = '#7a5230'; x.fillRect(W * wx - 4, H * 0.67 - 4, W * 0.11 + 8, H * 0.17 + 8); const gl = x.createLinearGradient(0, H * 0.67, 0, H * 0.84); gl.addColorStop(0, '#bfe6ff'); gl.addColorStop(1, '#7fb3d6'); x.fillStyle = gl; x.fillRect(W * wx, H * 0.67, W * 0.11, H * 0.17); x.fillStyle = '#7a5230'; x.fillRect(W * (wx + 0.053), H * 0.67, 4, H * 0.17); }
  // rumput
  const gg = x.createLinearGradient(0, H * 0.9, 0, H); gg.addColorStop(0, '#7cb860'); gg.addColorStop(1, '#4e8a3c'); x.fillStyle = gg; x.fillRect(0, H * 0.9, W, H * 0.1);
  x.strokeStyle = '#3f7a2f'; x.lineWidth = 1.5; for (let i = 0; i < W; i += 6) { x.beginPath(); x.moveTo(i, H * 0.92); x.lineTo(i + 2 - R() * 4, H * 0.9 - R() * 8); x.stroke(); }
  // batang berkulit kayu
  const tx = W * 0.5, tw = W * 0.055;
  const bk = x.createLinearGradient(tx - tw, 0, tx + tw, 0); bk.addColorStop(0, '#4a3020'); bk.addColorStop(0.45, '#7b5537'); bk.addColorStop(1, '#3b2516');
  x.fillStyle = bk; x.beginPath(); x.moveTo(tx - tw * 1.3, H * 0.93); x.bezierCurveTo(tx - tw * 0.8, H * 0.75, tx - tw * 0.9, H * 0.6, tx - tw * 0.6, H * 0.42); x.lineTo(tx + tw * 0.6, H * 0.42); x.bezierCurveTo(tx + tw * 0.9, H * 0.6, tx + tw * 0.8, H * 0.75, tx + tw * 1.3, H * 0.93); x.closePath(); x.fill();
  x.strokeStyle = 'rgba(30,18,10,.5)'; x.lineWidth = 2; for (let k = 0; k < 9; k++) { const yy = H * (0.47 + k * 0.05); x.beginPath(); x.moveTo(tx - tw * 0.7, yy); x.quadraticCurveTo(tx, yy + 6, tx + tw * 0.6, yy - 3); x.stroke(); }
  x.lineCap = 'round';
  for (const [a, b, c, d, w] of [[0.5, 0.5, 0.22, 0.28, 14], [0.5, 0.47, 0.8, 0.25, 14], [0.5, 0.45, 0.52, 0.14, 12], [0.36, 0.38, 0.14, 0.2, 8], [0.68, 0.36, 0.88, 0.18, 8]]) {
    x.strokeStyle = '#4e3322'; x.lineWidth = w; x.beginPath(); x.moveTo(W * a, H * b); x.quadraticCurveTo(W * (a + c) / 2, H * Math.min(b, d) - 10, W * c, H * d); x.stroke();
    x.strokeStyle = 'rgba(140,100,70,.5)'; x.lineWidth = w * 0.35; x.beginPath(); x.moveTo(W * a, H * b - w * 0.2); x.quadraticCurveTo(W * (a + c) / 2, H * Math.min(b, d) - 10 - w * 0.2, W * c, H * d - w * 0.2); x.stroke();
  }
  // tajuk: gumpalan daun berlapis (belakang gelap → depan terang)
  const layers = [['#1e4d23', '#2e6b30', 0.9], ['#2b6a2e', '#3f8c3c', 1.0], ['#3a8a3a', '#5cad4a', 0.85]];
  layers.forEach(([dark, light, sz], L) => {
    for (let i = 0; i < 46; i++) {
      const lx = W * (0.06 + R() * 0.88), ly = H * (0.03 + R() * (0.42 - L * 0.04)), r = Math.min(W, H) * (0.05 + R() * 0.045) * sz;
      const g = x.createRadialGradient(lx - r * 0.35, ly - r * 0.4, r * 0.15, lx, ly, r); g.addColorStop(0, light); g.addColorStop(1, dark);
      x.fillStyle = g; x.beginPath(); x.arc(lx, ly, r, 0, 7); x.fill();
      x.fillStyle = 'rgba(190,240,150,.22)'; for (let k = 0; k < 4; k++) { x.beginPath(); x.ellipse(lx - r * 0.3 + R() * r * 0.6, ly - r * 0.5 + R() * r * 0.5, r * 0.18, r * 0.08, R() * 3, 0, 7); x.fill(); }
    }
  });
}

export function petikMangga(g, done) {
  const A = ACTIVITY.mangga;
  let t = 0, left = A.time, fin = false, picked = 0, unripe = 0, rotten = 0, stung = 0, msg = '', msgT = 0, shake = 0;
  const tip = { x: 0.5, y: 0.6 }, aim = { x: 0.5, y: 0.6 };
  const fruits = [];
  const spawnFruit = () => {
    for (let k = 0; k < 20; k++) {
      const x = 0.12 + Math.random() * 0.76, y = 0.12 + Math.random() * 0.36;
      if (fruits.some(f => !f.gone && Math.hypot(f.x - x, (f.y - y) * 0.6) < 0.07) || Math.hypot(x - A.nest.x, y - A.nest.y) < 0.1) continue;
      fruits.push({ x, y, ripe: Math.random() < 0.35 ? 1 : 0, age: 0, hold: 0, gone: false, fall: 0, vy: 0, rot: false });
      return;
    }
  };
  for (let i = 0; i < A.start; i++) spawnFruit();
  const pop = popups();
  const F = frame(g, '🥭 Petik Mangga', '<b>Geser galah</b> ke mangga <b>kuning-oranye</b> lalu tahan sebentar. Hijau = mentah, cokelat = busuk. <b>Awas sarang tawon!</b>', () => end());
  const { ctx, S } = F;
  F.dbg = () => ({ started: F.started, picked, fruits: fruits.filter(f => !f.gone && !f.fall).map(f => ({ x: f.x * S.W, y: f.y * S.H, ripe: f.ripe >= 1 && !f.rot })), nest: { x: A.nest.x * S.W, y: A.nest.y * S.H } });
  const say = (m, d = 0.9) => { msg = m; msgT = d; };
  const move = (e) => { const p = F.pt(e); aim.x = Math.max(0.04, Math.min(0.96, p.x / S.W)); aim.y = Math.max(0.05, Math.min(0.9, p.y / S.H)); };
  F.on(F.cv, 'pointerdown', move); F.on(F.cv, 'pointermove', move);
  const K = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] }, keys = new Set();
  F.on(window, 'keydown', (e) => { if (K[e.key]) { e.preventDefault(); keys.add(e.key); } });
  F.on(window, 'keyup', (e) => keys.delete(e.key));
  F.run((dt) => {
    t += dt; msgT -= dt; shake = Math.max(0, shake - dt);
    if (!fin) left = Math.max(0, left - dt);
    for (const k of keys) { aim.x = Math.max(0.04, Math.min(0.96, aim.x + K[k][0] * dt * 0.6)); aim.y = Math.max(0.05, Math.min(0.9, aim.y + K[k][1] * dt * 0.6)); }
    tip.x += (aim.x - tip.x) * Math.min(1, dt * 12); tip.y += (aim.y - tip.y) * Math.min(1, dt * 12);
    // tawon
    if (Math.hypot(tip.x - A.nest.x, (tip.y - A.nest.y) * 0.7) < 0.06 && shake <= 0) {
      stung++; left = Math.max(0, left - A.sting); shake = 0.6; say(`Disengat tawon! −${A.sting} dtk 🐝`, 1.2); g.sfx.bad(); haptic('bad');
      aim.y = Math.min(0.85, aim.y + 0.25);
    }
    for (const f of fruits) {
      if (f.gone) continue;
      if (f.fall) {   // jatuh ke keranjang
        f.vy += 1.8 * dt; f.y += f.vy * dt;
        if (f.y > 0.86) { f.gone = true; }
        continue;
      }
      f.age += dt;
      if (!f.ripe && f.age > A.ripenAfter[0] + Math.random() * 30 * dt * 0) { if (Math.random() < dt * A.ripenRate) f.ripe = 1; }
      if (f.ripe && !f.rot && f.age > A.rotAfter) { f.rot = Math.random() < dt * 0.35; }
      const near = Math.hypot(tip.x - f.x, (tip.y - f.y) * 0.75) < 0.045;
      f.hold = near ? f.hold + dt : Math.max(0, f.hold - dt * 2);
      if (f.hold >= A.hold) {
        f.fall = 1; f.vy = 0;
        if (f.rot) { rotten++; say('Busuk… 🤢', 0.8); pop.add('busuk', f.x * S.W, f.y * S.H, '#ff8a80', 18); }
        else if (!f.ripe) { unripe++; say('Masih mentah!', 0.8); pop.add('mentah', f.x * S.W, f.y * S.H, '#ff8a80', 18); g.sfx.tone(240, 0.06, { type: 'square', vol: 0.05 }); }
        else { picked++; pop.add('+1 🥭', f.x * S.W, f.y * S.H, '#ffd23f', 20); g.sfx.tone(700 + picked * 15, 0.06, { type: 'triangle', vol: 0.08 }); haptic('press'); }
        setTimeout(spawnFruit, 400);
      }
    }
    F.stat(`🥭 ${picked} matang · ⏱ ${Math.ceil(left)}`);
    if (left <= 0 && !fin) { fin = true; setTimeout(end, 500); }
  }, (dt) => {
    ctx.save(); if (shake) ctx.translate((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 8);
    drawBg(ctx, S, 'pohon', paintPohon);
    // sarang tawon + tawon berputar
    const nx = A.nest.x * S.W, ny = A.nest.y * S.H;
    // v0.34: sarang tawon berlapis kertas + lubang masuk
    ctx.strokeStyle = '#4e3322'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(nx, ny - 34); ctx.lineTo(nx, ny - 22); ctx.stroke();
    const ng = ctx.createRadialGradient(nx - 7, ny - 9, 3, nx, ny, 26); ng.addColorStop(0, '#e8cf94'); ng.addColorStop(1, '#a37b3e');
    ctx.fillStyle = ng; ctx.strokeStyle = '#2b2140'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(nx, ny, 19, 25, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(90,60,25,.55)'; ctx.lineWidth = 2; for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.ellipse(nx, ny + k * 8, 18 - Math.abs(k) * 2.5, 4, 0, 0, Math.PI); ctx.stroke(); }
    ctx.fillStyle = '#2b1a0c'; ctx.beginPath(); ctx.ellipse(nx, ny + 15, 5, 4, 0, 0, 7); ctx.fill();
    for (let k = 0; k < 3; k++) { const a = t * 3 + k * 2.1; ctx.fillStyle = '#fdd835'; ctx.beginPath(); ctx.arc(nx + Math.cos(a) * 30, ny + Math.sin(a * 1.3) * 18, 4, 0, 7); ctx.fill(); ctx.fillStyle = '#2b2140'; ctx.fillRect(nx + Math.cos(a) * 30 - 1, ny + Math.sin(a * 1.3) * 18 - 4, 2, 8); }
    // mangga
    for (const f of fruits) {
      if (f.gone) continue;
      const x = f.x * S.W, y = f.y * S.H, r = Math.min(S.W, S.H) * 0.028;
      if (!f.fall) { ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y - r * 1.8); ctx.lineTo(x, y - r); ctx.stroke(); }
      drawMango(ctx, x, y, r, f.rot ? 'rot' : f.ripe ? 'ripe' : 'raw', !f.fall);   // v0.34: mangga bergradasi + daun
      if (f.hold > 0) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r * 1.6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f.hold / A.hold); ctx.stroke(); }
    }
    // keranjang
    { const bw = S.W * 0.09, bx = S.W * 0.5, byy = S.H * 0.93, n = Math.min(6, picked);
      drawBasket(ctx, bx, byy, bw, 0);
      for (let i = 0; i < n; i++) drawMango(ctx, bx + (i - (n - 1) / 2) * bw * 0.32, byy - bw * 0.3 - (i % 2) * bw * 0.12, bw * 0.17, 'ripe', false);
      text(ctx, `${picked}`, bx, byy + bw * 0.12, 18); }
    // galah bambu dari bawah ke ujung
    const tx = tip.x * S.W, ty = tip.y * S.H;
    { const x0 = S.W * 0.5 + (tx - S.W * 0.5) * 0.3, y0 = S.H + 10;
      ctx.strokeStyle = '#2b2140'; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.strokeStyle = '#cfae62'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,240,190,.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0 - 2, y0); ctx.lineTo(tx - 2, ty); ctx.stroke();
      // ruas bambu
      const L = Math.hypot(tx - x0, ty - y0), ux = (tx - x0) / L, uy = (ty - y0) / L;
      ctx.strokeStyle = '#7a5a26'; ctx.lineWidth = 3; for (let d = 40; d < L - 10; d += 46) { const px = x0 + ux * d, py = y0 + uy * d; ctx.beginPath(); ctx.moveTo(px - uy * 5, py + ux * 5); ctx.lineTo(px + uy * 5, py - ux * 5); ctx.stroke(); } }
    ctx.strokeStyle = '#2b2140'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(tx + 6, ty - 6, 8, Math.PI * 0.6, Math.PI * 1.9); ctx.stroke();
    ctx.restore();
    if (msgT > 0) text(ctx, msg, S.W * 0.5, S.H * 0.55, 22, '#fff');
    pop.draw(ctx, dt);
  });
  function end() { if (end.d) return; end.d = 1; F.close(); done({ picked, unripe, rotten, stung }); }
}

// =====================================================================
// ⚖️ TIMBANGAN PAS (v0.27) — bantu Mbok Yem menimbang pesanan pembeli.
// Tap bahan untuk menaruh di timbangan sampai beratnya PAS dengan pesanan.
// Pas tepat = ⭐ sempurna, selisih ≤ 50 g = bagus, lebih dari itu = salah.
// =====================================================================
export function timbangPas(g, done) {
  const A = ACTIVITY.timbang;
  const ITEMS = [
    { id: 'cabai', ic: '🌶️', w: 50, name: 'Cabai' },
    { id: 'bawang', ic: '🧅', w: 100, name: 'Bawang' },
    { id: 'tomat', ic: '🍅', w: 150, name: 'Tomat' },
    { id: 'kentang', ic: '🥔', w: 250, name: 'Kentang' },
  ];
  const BUYERS = ['👩', '👵', '🧕', '👨', '👴', '👩‍🦱'];
  let t = A.time, fin = false, pile = [], round = 0, perfect = 0, good = 0, miss = 0, needle = 0, flash = 0, flashTxt = '', flashCol = '#fff';
  let target = 0, buyer = '👩';
  const pop = popups();
  const next = () => { round++; target = 50 * Math.round(rand(9, 30)); buyer = pick(BUYERS); pile = []; };
  next();
  const sum = () => pile.reduce((s, it) => s + it.w, 0);
  const F = frame(g, '⚖️ Timbangan Pas Mbok Yem', 'Tap bahan sampai berat <b>PAS</b> dengan pesanan, lalu <b>✅ Serahkan</b>. Salah taruh? <b>↩️ Ambil</b>.', () => end());
  const { ctx, S } = F;
  F.dbg = () => ({ target, sum: sum(), round, perfect, good, miss, started: F.started });
  const bar = F.tools(ITEMS.map((it, i) => `<button type="button" class="mgTool" data-i="${it.id}">${it.ic}<small>${i + 1} ${it.w} g</small></button>`).join('')
    + `<button type="button" class="mgTool" data-a="undo">↩️<small>Ambil</small></button><button type="button" class="mgTool on" data-a="ok">✅<small>Serahkan</small></button>`);
  const add = (id) => {
    if (!F.started || fin) return;
    const it = ITEMS.find(x => x.id === id); if (!it) return;
    if (pile.length >= 14) return;
    pile.push({ ...it, x: rand(-0.09, 0.09), rot: rand(-0.4, 0.4) }); g.sfx.tap();
  };
  const undo = () => { if (!F.started || fin || !pile.length) return; pile.pop(); g.sfx.tap(); };
  const submit = () => {
    if (!F.started || fin || !pile.length) return;
    const diff = Math.abs(sum() - target);
    if (diff === 0) { perfect++; flashTxt = 'PAS! ⭐'; flashCol = '#ffd23f'; g.sfx.good(); haptic('good'); pop.add(`+${rp(A.perPerfect)}`, S.W * 0.78, S.H * 0.32, '#ffd23f'); }
    else if (diff <= 50) { good++; flashTxt = `Selisih ${diff} g 👍`; flashCol = '#a5d6a7'; g.sfx.pop(); pop.add(`+${rp(A.perGood)}`, S.W * 0.78, S.H * 0.32, '#a5d6a7'); }
    else { miss++; flashTxt = `Meleset ${diff} g 😅`; flashCol = '#ff8a80'; g.sfx.bad(); haptic('bad'); }
    flash = 1.1; next();
  };
  bar.querySelectorAll('[data-i]').forEach(b => F.on(b, 'pointerdown', (e) => { e.stopPropagation(); add(b.dataset.i); }));
  F.on(bar.querySelector('[data-a="undo"]'), 'pointerdown', (e) => { e.stopPropagation(); undo(); });
  F.on(bar.querySelector('[data-a="ok"]'), 'pointerdown', (e) => { e.stopPropagation(); submit(); });
  F.on(window, 'keydown', (e) => {
    const i = '1234'.indexOf(e.key); if (i >= 0) add(ITEMS[i].id);
    if (e.key === 'Backspace' || e.key === 'z') undo();
    if (e.key === 'Enter' || e.key === ' ') { submit(); e.preventDefault(); }
  });
  F.run((dt) => {
    t -= dt; flash = Math.max(0, flash - dt);
    const w = sum(); needle += ((w / 1600) * Math.PI * 1.6 - needle) * Math.min(1, dt * 10);
    F.stat(`⏱️ ${Math.max(0, Math.ceil(t))} · ⭐ ${perfect} · 👍 ${good}`);
    if (t <= 0 && !fin) { fin = true; setTimeout(end, 300); }
  }, (dt) => {
    // v0.34: latar pasar dilembutkan (timbangan di gambar latar tidak lagi bersaing), timbangan & gelembung bicara digambar rapi
    drawBgSoft(ctx, S, 'pasar', paintPasar, 'blur(2.5px) brightness(0.75)');
    const cx = S.W * 0.58, base = S.H * 0.66;   // di atas deretan tombol
    // pembeli & pesanan (gelembung bicara berekor)
    sticker(ctx, buyer, S.W * 0.09, S.H * 0.24, 34, '#ffd23f');
    const bx = S.W * 0.17, by = S.H * 0.15, bw = S.W * 0.31, bh = S.H * 0.15;
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3; ctx.fillStyle = '#fffdf6';
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, bw, bh, 16) : ctx.rect(bx, by, bw, bh); ctx.fill();
    ctx.beginPath(); ctx.moveTo(bx + 2, by + bh * 0.45); ctx.lineTo(bx - 16, by + bh * 0.62); ctx.lineTo(bx + 4, by + bh * 0.7); ctx.fill(); ctx.restore();
    ctx.strokeStyle = '#2b2140'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, bw, bh, 16) : ctx.rect(bx, by, bw, bh); ctx.stroke();
    text(ctx, `Minta ${target >= 1000 ? (target / 1000).toFixed(2).replace('.', ',') + ' kg' : target + ' g'}`, bx + bw / 2, by + bh / 2, Math.min(30, S.W * 0.045), '#2b2140', 'center', '#fff');
    // timbangan: badan merah, muka jarum berskala, piring krom
    const dr = S.H * 0.13, dy = base - S.H * 0.02;
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(cx, base + S.H * 0.07, S.W * 0.17, S.H * 0.03, 0, 0, 7); ctx.fill();
    const body = ctx.createLinearGradient(cx - S.W * 0.15, 0, cx + S.W * 0.15, 0); body.addColorStop(0, '#b71c1c'); body.addColorStop(0.5, '#e53935'); body.addColorStop(1, '#8e1414');
    ctx.fillStyle = body; ctx.strokeStyle = '#2b2140'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx - S.W * 0.13, base - S.H * 0.17); ctx.lineTo(cx + S.W * 0.13, base - S.H * 0.17); ctx.lineTo(cx + S.W * 0.16, base + S.H * 0.07); ctx.lineTo(cx - S.W * 0.16, base + S.H * 0.07); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fafafa'; ctx.beginPath(); ctx.arc(cx, dy, dr, 0, 7); ctx.fill(); ctx.lineWidth = 4; ctx.stroke();
    ctx.strokeStyle = '#37474f'; ctx.lineWidth = 2;
    for (let k = 0; k <= 16; k++) { const a = -Math.PI * 0.8 + Math.PI * 1.6 * k / 16 - Math.PI / 2, r0 = dr * (k % 4 ? 0.8 : 0.7); ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0, dy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a) * dr * 0.9, dy + Math.sin(a) * dr * 0.9); ctx.stroke(); }
    ctx.save(); ctx.translate(cx, dy); ctx.rotate(-Math.PI * 0.8 + Math.min(Math.PI * 1.6, needle) - Math.PI / 2);
    ctx.strokeStyle = '#d32f2f'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-dr * 0.12, 0); ctx.lineTo(dr * 0.82, 0); ctx.stroke(); ctx.restore();
    ctx.fillStyle = '#2b2140'; ctx.beginPath(); ctx.arc(cx, dy, 5, 0, 7); ctx.fill();
    // piring timbang + tumpukan
    const panY = base - S.H * 0.2;
    ctx.fillStyle = '#90a4ae'; ctx.fillRect(cx - 5, panY, 10, base - S.H * 0.17 - panY);
    const pan = ctx.createLinearGradient(0, panY - S.H * 0.04, 0, panY + S.H * 0.04); pan.addColorStop(0, '#f5f7f8'); pan.addColorStop(0.5, '#b0bec5'); pan.addColorStop(1, '#78909c');
    ctx.fillStyle = pan; ctx.strokeStyle = '#2b2140'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(cx, panY, S.W * 0.17, S.H * 0.04, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    pile.forEach((it, i) => emoji(ctx, it.ic, cx + it.x * S.W + ((i % 5) - 2) * S.W * 0.035, panY - 14 - Math.floor(i / 5) * 26, 34, it.rot));
    const w = sum(), diff = w - target;
    text(ctx, `${w} g`, cx, dy - dr * 0.38, Math.min(20, S.W * 0.032), Math.abs(diff) === 0 && w ? '#ffd23f' : '#fff');
    if (flash > 0) text(ctx, flashTxt, S.W * 0.78, S.H * 0.22, Math.min(36, S.W * 0.05), flashCol);
    pop.draw(ctx, dt);
  });
  function end() { if (end.d) return; end.d = 1; F.close(); done({ perfect, good, miss }); }
}
