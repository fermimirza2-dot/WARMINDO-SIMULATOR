// =====================================================================
// textures.js — Tekstur prosedural dari <canvas>.
// Semua grafis 2D (spanduk, glow lampu, bayangan, ikon emosi) digambar
// dengan kode supaya game tidak butuh file gambar.
// =====================================================================
import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function toTexture(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/**
 * Spanduk merah-kuning. Default: "WARMINDO" + nama di baris bawah.
 * custom=true (upgrade Spanduk Kustom): nama warung pemain jadi teks utama.
 */
export function bannerTexture(name = 'WARMINDO BAROKAH', custom = false, style = 'klasik') {
  // palet per tema warung (skins.js)
  const P = {
    klasik: custom
      ? { bg: ['#1f5fd1', '#123b8a'], band: '#ffd21f', text: '#ffe14a', stroke: '#0a1f4d', sub: '#fff' }
      : { bg: ['#d62020', '#a10f12'], band: '#ffd21f', text: '#ffe14a', stroke: '#5a0608', sub: '#fff' },
    cyber:  { bg: ['#14081f', '#05050b'], band: '#00f0ff', text: '#ff3fd8', stroke: '#2a0030', sub: '#7ff7ff', glow: '#ff3fd8' },
    sultan: { bg: ['#fbe58a', '#b8860b'], band: '#7a1020', text: '#5a0a14', stroke: '#fff4c2', sub: '#5a0a14' },
  }[style] || null;
  const pal = P || { bg: ['#d62020', '#a10f12'], band: '#ffd21f', text: '#ffe14a', stroke: '#5a0608', sub: '#fff' };
  const [c, g] = makeCanvas(512, 160);
  const grd = g.createLinearGradient(0, 0, 0, 160);
  grd.addColorStop(0, pal.bg[0]); grd.addColorStop(1, pal.bg[1]);
  g.fillStyle = grd; g.fillRect(0, 0, 512, 160);
  // garis atas & bawah
  g.fillStyle = pal.band; g.fillRect(0, 0, 512, 12); g.fillRect(0, 148, 512, 12);
  const main = custom ? name : 'WARMINDO';
  const sub = custom ? 'MIE • KOPI • ES TEH • 24 JAM' : name.replace(/^WARMINDO\s*/, '') + ' • MIE • KOPI • ES TEH';
  // kecilkan huruf sampai muat di spanduk
  let size = 86;
  do { g.font = `900 ${size}px "Arial Black", Impact, sans-serif`; size -= 4; } while (g.measureText(main).width > 480 && size > 30);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (pal.glow) { g.shadowColor = pal.glow; g.shadowBlur = 18; }      // efek neon
  g.lineWidth = 10; g.strokeStyle = pal.stroke; g.strokeText(main, 256, 70);
  g.fillStyle = pal.text; g.fillText(main, 256, 70);
  g.shadowBlur = 0;
  g.font = 'bold 24px Arial, sans-serif'; g.fillStyle = pal.sub;
  g.fillText(sub, 256, 127);
  return toTexture(c);
}

/** Plakat penghargaan kritikus (emas). */
export function plaqueTexture(count) {
  const [c, g] = makeCanvas(256, 160);
  const grd = g.createLinearGradient(0, 0, 256, 160);
  grd.addColorStop(0, '#fff1a8'); grd.addColorStop(0.5, '#d4a017'); grd.addColorStop(1, '#8a6d12');
  g.fillStyle = '#4a2c10'; g.fillRect(0, 0, 256, 160);
  g.fillStyle = grd; g.fillRect(10, 10, 236, 140);
  g.strokeStyle = '#5a3c08'; g.lineWidth = 4; g.strokeRect(20, 20, 216, 120);
  g.fillStyle = '#3a2200'; g.textAlign = 'center';
  g.font = 'bold 20px Arial'; g.fillText('PENGHARGAAN', 128, 52);
  g.font = 'bold 16px Arial'; g.fillText('KRITIKUS KULINER', 128, 76);
  g.font = '900 36px Arial'; g.fillText('★'.repeat(Math.min(5, count)), 128, 118);
  if (count > 5) { g.font = 'bold 16px Arial'; g.fillText(`× ${count}`, 128, 136); }
  return toTexture(c);
}

/** Papan menu kecil di gerobak. */
export function menuBoardTexture() {
  const [c, g] = makeCanvas(256, 200);
  g.fillStyle = '#1d2b22'; g.fillRect(0, 0, 256, 200);
  g.strokeStyle = '#8a6a3a'; g.lineWidth = 10; g.strokeRect(5, 5, 246, 190);
  g.fillStyle = '#fdf6d8'; g.font = 'bold 24px Arial'; g.textAlign = 'left';
  const rows = [['Mie Goreng', '8rb'], ['Mie Kuah', '8rb'], ['+ Telor', '4rb'], ['+ Kornet', '5rb'], ['Es Teh', '4rb'], ['Kopi', '4rb']];
  rows.forEach(([a, b], i) => {
    g.fillText(a, 20, 40 + i * 28);
    g.textAlign = 'right'; g.fillStyle = '#ffd21f'; g.fillText(b, 236, 40 + i * 28);
    g.textAlign = 'left'; g.fillStyle = '#fdf6d8';
  });
  return toTexture(c);
}

/** Cahaya bulat lembut untuk bohlam (dipakai dengan AdditiveBlending). */
export function glowTexture(color = '255,200,90') {
  const [c, g] = makeCanvas(128, 128);
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, `rgba(${color},1)`);
  grd.addColorStop(0.25, `rgba(${color},0.55)`);
  grd.addColorStop(1, `rgba(${color},0)`);
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = toTexture(c); t.userData.glow = color;   // v0.26: dipakai ekspor latar (warna cahaya)
  return t;
}

/** Bayangan blob di bawah karakter (pengganti shadow map yang berat). */
export function shadowTexture() {
  const [c, g] = makeCanvas(64, 64);
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(0,0,0,0.55)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  return toTexture(c);
}

/** Kepulan uap untuk partikel panci. */
export function steamTexture() {
  const [c, g] = makeCanvas(64, 64);
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grd.addColorStop(0, 'rgba(255,255,255,0.8)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  return toTexture(c);
}

/** Tekstur aspal dengan bintik halus. */
export function asphaltTexture() {
  // v0.13: aspal bertambal, retak, noda oli & jejak ban (terasa jalan kampung kota)
  const [c, g] = makeCanvas(256, 256);
  g.fillStyle = '#2d2f34'; g.fillRect(0, 0, 256, 256);
  // jejak ban (lebih terang) di tengah tiap lajur
  for (const v of [0.33, 0.67]) {
    const grd = g.createLinearGradient(0, v * 256 - 14, 0, v * 256 + 14);
    grd.addColorStop(0, 'rgba(70,72,78,0)'); grd.addColorStop(0.5, 'rgba(70,72,78,0.35)'); grd.addColorStop(1, 'rgba(70,72,78,0)');
    g.fillStyle = grd; g.fillRect(0, v * 256 - 14, 256, 28);
  }
  for (let i = 0; i < 3200; i++) {
    const v = 28 + Math.random() * 46;
    g.fillStyle = `rgba(${v},${v},${v + 4},0.55)`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  // tambalan aspal baru (lebih gelap) & lama (lebih terang)
  for (let i = 0; i < 3; i++) {
    g.fillStyle = i ? 'rgba(18,19,22,0.55)' : 'rgba(80,80,84,0.35)';
    const w = 30 + Math.random() * 50, h = 18 + Math.random() * 30;
    g.fillRect(Math.random() * (256 - w), Math.random() * (256 - h), w, h);
  }
  // retakan
  g.strokeStyle = 'rgba(10,10,12,0.7)'; g.lineWidth = 1.2;
  for (let i = 0; i < 6; i++) {
    let x = Math.random() * 256, y = Math.random() * 256;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 5; k++) { x += (Math.random() - 0.5) * 26; y += (Math.random() - 0.5) * 26; g.lineTo(x, y); }
    g.stroke();
  }
  // noda oli
  for (let i = 0; i < 4; i++) {
    const x = Math.random() * 256, y = (Math.random() < 0.5 ? 0.33 : 0.67) * 256 + (Math.random() - 0.5) * 30;
    const r = g.createRadialGradient(x, y, 1, x, y, 10 + Math.random() * 8);
    r.addColorStop(0, 'rgba(8,8,10,0.55)'); r.addColorStop(1, 'rgba(8,8,10,0)');
    g.fillStyle = r; g.fillRect(x - 20, y - 20, 40, 40);
  }
  const t = toTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Langit siang bergradasi (latar belakang). */
export function skyTexture(top = '#4fa8e6', mid = '#9fd3ee', bottom = '#e4f2f4') {
  const [c, g] = makeCanvas(4, 256);
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, top); grd.addColorStop(0.55, mid); grd.addColorStop(1, bottom);
  g.fillStyle = grd; g.fillRect(0, 0, 4, 256);
  return toTexture(c);
}

/** Kain spanduk kampung (teks dua baris). */
export function spandukTexture(line1, line2 = '', bg = '#c62828', fg = '#fff59d') {
  const [c, g] = makeCanvas(512, 160);
  g.fillStyle = bg; g.fillRect(0, 0, 512, 160);
  g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(10, 10, 492, 140);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '900 52px "Baloo 2", Impact, system-ui, sans-serif';
  const fit = (txt, size) => { g.font = `900 ${size}px "Baloo 2", Impact, system-ui, sans-serif`; let s = size; while (g.measureText(txt).width > 470 && s > 20) { s -= 2; g.font = `900 ${s}px "Baloo 2", Impact, system-ui, sans-serif`; } };
  if (line2) {
    fit(line1, 54); g.fillText(line1, 256, 58);
    g.fillStyle = '#ffffff'; fit(line2, 34); g.fillText(line2, 256, 116);
  } else { fit(line1, 64); g.fillText(line1, 256, 82); }
  return toTexture(c);
}

/** Tekstur serat kayu untuk meja & gerobak. */
export function woodTexture(base = '#8a5a2b') {
  const [c, g] = makeCanvas(128, 128);
  g.fillStyle = base; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 40; i++) {
    g.strokeStyle = `rgba(40,20,5,${0.08 + Math.random() * 0.12})`;
    g.lineWidth = 1 + Math.random() * 2;
    const y = Math.random() * 128;
    g.beginPath(); g.moveTo(0, y);
    g.bezierCurveTo(40, y + 4, 80, y - 4, 128, y + 2); g.stroke();
  }
  const t = toTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Ubin trotoar. */
export function tileTexture() {
  // v0.13: ubin trotoar dengan variasi warna, retak & lumut
  const [c, g] = makeCanvas(128, 128);
  g.fillStyle = '#6d6a66'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 32) for (let x = 0; x < 128; x += 32) {
    const v = 98 + Math.floor(Math.random() * 22);
    g.fillStyle = `rgb(${v},${v - 3},${v - 7})`; g.fillRect(x, y, 32, 32);
    if (Math.random() < 0.25) { g.fillStyle = 'rgba(70,110,50,0.25)'; g.fillRect(x, y + 26, 32, 6); }   // lumut di nat
    if (Math.random() < 0.2) { g.strokeStyle = 'rgba(40,38,35,0.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 4, y + 6); g.lineTo(x + 16, y + 18); g.lineTo(x + 28, y + 14); g.stroke(); }
  }
  for (let i = 0; i < 600; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`; g.fillRect(Math.random() * 128, Math.random() * 128, 1.5, 1.5); }
  g.strokeStyle = '#4e4b48'; g.lineWidth = 3;
  for (let i = 0; i <= 128; i += 32) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(128, i); g.stroke();
  }
  const t = toTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/**
 * Atlas fasad gedung: N fasad berbeda dalam SATU texture (128px per sel).
 * Semua gedung memakai satu material → digabung jadi 1 draw call.
 */
export function buildingAtlas(count) {
  const [c, g] = makeCanvas(128 * count, 256);
  for (let i = 0; i < count; i++) {
    const cell = buildingTexture(i + 3).image;
    g.drawImage(cell, i * 128, 0);
  }
  return toTexture(c);
}

/** Jendela gedung latar (kotak-kotak menyala acak). */
export function buildingTexture(seed = 1) {
  const [c, g] = makeCanvas(128, 256);
  g.fillStyle = '#1a1f2e'; g.fillRect(0, 0, 128, 256);
  let s = seed * 9301;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let y = 16; y < 240; y += 28) {
    for (let x = 12; x < 116; x += 26) {
      const lit = rnd() < 0.35;
      g.fillStyle = lit ? (rnd() < 0.5 ? '#ffd88a' : '#bfe3ff') : '#262c3d';
      g.fillRect(x, y, 16, 18);
    }
  }
  return toTexture(c);
}

// ---------------------------------------------------------------------
// Ikon emosi di atas kepala (digambar dengan bentuk, bukan emoji, agar
// tampil sama di semua HP).
// ---------------------------------------------------------------------
// ATLAS: semua ikon emosi digambar di SATU canvas (4×3 sel @96px).
// Tiap ikon = clone texture yang berbagi sumber gambar yang sama
// (satu upload ke GPU), hanya offset/repeat yang berbeda.
// v0.28: atlas 5×4 sel @128px. Gambar HD dari Gemini (assets/ui/emote_atlas.png)
// ditimpa ke canvas begitu termuat; sebelum itu (atau bila gagal) pakai gambar vektor.
const EMOTE_KINDS = ['love', 'happy', 'wait', 'impatient', 'angry', 'yum', 'money', 'wet', 'wifi', 'dizzy',
  'think', 'heart', 'broken', 'sleep', 'alert', 'music', 'biasa'];
const VECTOR_ONLY = new Set();      // v0.29: wifi kini juga HD
const CELL = 128, COLS = 5, ROWS = 4;
let atlasTex = null;
const emoteCache = {};

function buildEmoteAtlas() {
  const [c, g] = makeCanvas(CELL * COLS, CELL * ROWS);
  EMOTE_KINDS.forEach((kind, i) => {
    g.save();
    g.translate((i % COLS) * CELL, Math.floor(i / COLS) * CELL);
    g.scale(CELL / 96, CELL / 96);
    drawEmote(g, kind);
    g.restore();
  });
  atlasTex = toTexture(c);
  atlasTex.generateMipmaps = false;          // cegah warna sel tetangga "bocor"
  atlasTex.minFilter = THREE.LinearFilter;
  const img = new Image();
  img.onload = () => {
    EMOTE_KINDS.forEach((kind, i) => { if (!VECTOR_ONLY.has(kind)) g.clearRect((i % COLS) * CELL, Math.floor(i / COLS) * CELL, CELL, CELL); });
    g.drawImage(img, 0, 0);
    atlasTex.needsUpdate = true;             // semua clone berbagi Source → ikut terbarui
    window.__emoteHD = true;
  };
  img.src = 'assets/ui/emote_atlas.png';
}

export function emoteTexture(kind) {
  if (emoteCache[kind]) return emoteCache[kind];
  if (!atlasTex) buildEmoteAtlas();
  const i = Math.max(0, EMOTE_KINDS.indexOf(kind));
  const t = atlasTex.clone();               // berbagi Source → tidak ada upload tambahan
  t.repeat.set(1 / COLS, 1 / ROWS);
  t.offset.set((i % COLS) / COLS, 1 - (Math.floor(i / COLS) + 1) / ROWS);
  t.needsUpdate = true;
  return (emoteCache[kind] = t);
}

function drawEmote(g, kind) {
  // gelembung putih
  g.fillStyle = '#fff'; g.strokeStyle = '#222'; g.lineWidth = 4;
  g.beginPath(); g.arc(48, 42, 34, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(40, 74); g.lineTo(48, 90); g.lineTo(56, 74); g.fill();
  g.lineCap = 'round'; g.lineJoin = 'round';
  switch (kind) {
    case 'dizzy': { // pusing: spiral + bintang (v0.13 ketabrak)
      g.strokeStyle = '#7b5cff'; g.lineWidth = 4; g.beginPath();
      for (let a = 0; a < 14; a += 0.2) { const r = 3 + a * 1.6; const x = 48 + Math.cos(a) * r, y = 42 + Math.sin(a) * r * 0.8; a ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
      g.fillStyle = '#ffc107';
      for (const [sx, sy] of [[24, 22], [72, 26], [70, 60]]) {
        g.beginPath();
        for (let k = 0; k < 10; k++) { const r = k % 2 ? 4 : 9, a = k * Math.PI / 5 - Math.PI / 2; g.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r); }
        g.closePath(); g.fill();
      }
      break;
    }
    case 'love': { // hati merah
      g.fillStyle = '#e8304a';
      g.beginPath(); g.moveTo(48, 62);
      g.bezierCurveTo(20, 42, 26, 20, 48, 32);
      g.bezierCurveTo(70, 20, 76, 42, 48, 62); g.fill();
      break;
    }
    case 'happy': { // wajah senyum
      g.fillStyle = '#222';
      g.beginPath(); g.arc(37, 36, 4, 0, 7); g.arc(59, 36, 4, 0, 7); g.fill();
      g.lineWidth = 5; g.beginPath(); g.arc(48, 44, 14, 0.2, Math.PI - 0.2); g.stroke();
      break;
    }
    case 'wait': { // tiga titik
      g.fillStyle = '#555';
      [32, 48, 64].forEach(x => { g.beginPath(); g.arc(x, 42, 5, 0, 7); g.fill(); });
      break;
    }
    case 'impatient': { // tetes keringat + jam
      g.strokeStyle = '#d98b00'; g.lineWidth = 5;
      g.beginPath(); g.arc(48, 42, 18, 0, 7); g.stroke();
      g.beginPath(); g.moveTo(48, 42); g.lineTo(48, 30); g.moveTo(48, 42); g.lineTo(57, 46); g.stroke();
      break;
    }
    case 'angry': { // tanda marah (urat)
      g.strokeStyle = '#e02020'; g.lineWidth = 7;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
        g.beginPath();
        g.moveTo(48 + sx * 6, 42 + sy * 18); g.quadraticCurveTo(48 + sx * 6, 42 + sy * 6, 48 + sx * 18, 42 + sy * 6);
        g.stroke();
      });
      break;
    }
    case 'yum': { // mangkuk + uap
      g.fillStyle = '#f08a24';
      g.beginPath(); g.arc(48, 44, 18, 0, Math.PI); g.fill();
      g.strokeStyle = '#999'; g.lineWidth = 3;
      [40, 48, 56].forEach(x => { g.beginPath(); g.moveTo(x, 38); g.quadraticCurveTo(x - 5, 30, x, 20); g.stroke(); });
      break;
    }
    case 'wifi': { // sinyal Wi-Fi
      g.strokeStyle = '#1e88e5'; g.lineWidth = 6;
      [26, 17, 8].forEach(r => { g.beginPath(); g.arc(48, 56, r, Math.PI * 1.25, Math.PI * 1.75); g.stroke(); });
      g.fillStyle = '#1e88e5'; g.beginPath(); g.arc(48, 56, 4, 0, 7); g.fill();
      break;
    }
    case 'wet': { // tetes hujan biru
      g.fillStyle = '#3d8bff';
      [[36, 30], [58, 26], [48, 50]].forEach(([x, y]) => {
        g.beginPath(); g.moveTo(x, y - 12); g.quadraticCurveTo(x + 9, y + 2, x, y + 8); g.quadraticCurveTo(x - 9, y + 2, x, y - 12); g.fill();
      });
      break;
    }
    case 'money': { // koin
      g.fillStyle = '#f5c518'; g.strokeStyle = '#a07800'; g.lineWidth = 4;
      g.beginPath(); g.arc(48, 42, 20, 0, 7); g.fill(); g.stroke();
      g.fillStyle = '#a07800'; g.font = 'bold 22px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('Rp', 48, 43);
      break;
    }
    default: break;
  }
}
