// =====================================================================
// worldtex.js — v0.30: tekstur lukisan Gemini (tembok, bata, rolling door,
// genteng, kayu) dipasang ke material kota lewat proyeksi triplanar di
// painterly.js. Tanpa UV, tanpa Blender, berlaku siang & malam.
// Ruko yang catnya biru-gelap diganti pastel agar kota lebih ceria.
// Matikan: window.__noWorldTex = 1.
// =====================================================================
import * as THREE from 'three';

const DIR = 'assets/tex/';
const PASTEL = ['#f3e3c3', '#cfe8dc', '#f6d2bd', '#cfe0f0', '#efe6b8', '#e8cfe0', '#d9ead0'];
const DARK_RUKO = ['#2a3b4a', '#2c3550', '#2d3f3a', '#35303f', '#3a3a2c', '#3b2f45', '#40342a'];
// nama material → tekstur. k = kekuatan, s = skala (ulangan per meter), mode 'mix' = ganti warna
const RULES = [
  { name: 'WallDark', tex: 'tembok', k: 0.55, s: 0.35, color: '#e9dcc4' },
  { name: 'HouseWall', tex: 'tembok', k: 0.5, s: 0.35 },
  { name: 'HouseWall2', tex: 'bata', k: 0.45, s: 0.6 },
  { name: 'Shutter', tex: 'rolling', k: 0.75, s: 0.6, color: '#d7dde0' },
  { name: 'ShutterDark', tex: 'rolling', k: 0.75, s: 0.6, color: '#9aa6ad' },
  { name: 'RoofTile', tex: 'genteng', k: 0.8, s: 0.6, mode: 'mix' },
  { name: 'Wood', tex: 'kayu', k: 0.45, s: 0.8 },
  { name: 'WoodDark', tex: 'kayu', k: 0.45, s: 0.8 },
  { name: 'DoorWood', tex: 'kayu', k: 0.45, s: 0.8 },
  { name: 'Bench', tex: 'kayu', k: 0.4, s: 0.9 },
  { name: 'Gapura', tex: 'bata', k: 0.35, s: 0.7 },
  ...DARK_RUKO.map((h, i) => ({ name: 'c:' + h, tex: 'tembok', k: 0.55, s: 0.35, color: PASTEL[i % PASTEL.length] })),
];
const BY = new Map(RULES.map(r => [r.name, r]));

const cache = {};
function load(name) {
  if (cache[name]) return cache[name];
  const t = new THREE.TextureLoader().load(DIR + name + '.jpg', tex => {
    // rata-rata warna → normalisasi agar mode kali tidak menggelapkan
    try {
      const c = document.createElement('canvas'); c.width = c.height = 16;
      const x = c.getContext('2d'); x.drawImage(tex.image, 0, 0, 16, 16);
      const d = x.getImageData(0, 0, 16, 16).data; const m = [0, 0, 0];
      for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) m[k] += Math.pow(d[i + k] / 255, 2.2);
      const n = d.length / 4; t.userData.norm.set(n / Math.max(m[0], 1e-3), n / Math.max(m[1], 1e-3), n / Math.max(m[2], 1e-3));
    } catch (e) { /* biarkan 1,1,1 */ }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.userData.norm = new THREE.Vector3(1.4, 1.4, 1.4);
  return (cache[name] = t);
}

let applied = 0;
/** Pasang tekstur ke semua material yang cocok (aman dipanggil berulang). */
export function applyWorldTex(scene) {
  if (window.__noWorldTex) return 0;
  let n = 0;
  scene.traverse(o => {
    if (!o.isMesh) return;
    for (const m of (Array.isArray(o.material) ? o.material : [o.material])) {
      if (!m || !m.isMeshLambertMaterial || m.userData.tri !== undefined) continue;
      const r = BY.get(m.name);
      if (!r) { m.userData.tri = null; continue; }
      const tex = load(r.tex);
      if (r.color) m.color.set(r.color);
      m.userData.tri = { tex, scale: r.s, k: r.k, norm: tex.userData.norm, mode: r.mode || 'mul' };
      m.needsUpdate = true; n++;
    }
  });
  applied += n;
  return n;
}
export function worldTexCount() { return applied; }
