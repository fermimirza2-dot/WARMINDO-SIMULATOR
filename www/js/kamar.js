// =====================================================================
// kamar.js — Interior kamar kos (v0.14).
//
// Kamar dibangun jauh dari peta kota (ROOM.x, ROOM.z) supaya kamera
// jelajah cukup "pindah" ke sana. Tampilan dollhouse: dinding belakang &
// kiri tinggi, dinding depan & kanan rendah (terpotong) agar isi kamar
// terlihat dari kamera isometrik.
// =====================================================================
import * as THREE from 'three';
import { ROOM } from './config.js';
import { propModel, hasProp } from './props3d.js';

const mat = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function buildRoom(scene) {
  const O = new THREE.Vector3(ROOM.x, 0, ROOM.z);
  const g = new THREE.Group(); g.position.copy(O);
  const W = ROOM.w / 2, D = ROOM.d / 2;
  const obstacles = [];
  const block = (x0, x1, z0, z1) => obstacles.push({ x0: O.x + x0, x1: O.x + x1, z0: O.z + z0, z1: O.z + z1 });

  // ----- lantai keramik putih -----
  const tile = canvasTex(128, 128, (x, w, h) => {
    x.fillStyle = '#e9e4da'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 228 + Math.random() * 14; x.fillStyle = `rgb(${v},${v - 4},${v - 12})`; x.fillRect(i * 32 + 1, j * 32 + 1, 30, 30); }
    x.strokeStyle = '#b9b1a3'; x.lineWidth = 2; for (let i = 0; i <= 128; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 128); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(128, i); x.stroke(); }
  });
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.repeat.set(ROOM.w / 1.6, ROOM.d / 1.6);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.w, ROOM.d), mat('#ffffff', { map: tile, name: 'Keramik' }));
  floor.rotation.x = -Math.PI / 2; g.add(floor);
  // sekeliling kamar gelap (bukan langit)
  const dark = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: '#1d1826' }));
  dark.rotation.x = -Math.PI / 2; dark.position.y = -0.02; g.add(dark);

  // ----- dinding -----
  const wallM = mat('#f6e2b8'), skirtM = mat('#8d6e4f'), wallTop = mat('#d8c39a');
  const wall = (w, h, d, x, y, z, m = wallM) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.userData.noCast = true; g.add(b); return b; };
  wall(ROOM.w + 0.3, 3.0, 0.15, 0, 1.5, -D - 0.08);                 // belakang
  wall(0.15, 3.0, ROOM.d + 0.3, -W - 0.08, 1.5, 0);                 // kiri
  wall(ROOM.w + 0.3, 0.06, 0.17, 0, 3.02, -D - 0.08, wallTop); wall(0.17, 0.06, ROOM.d + 0.3, -W - 0.08, 3.02, 0, wallTop);
  wall(ROOM.w + 0.3, 0.4, 0.15, 0, 0.2, D + 0.08);                  // depan (rendah)
  wall(0.15, 0.4, ROOM.d + 0.3, W + 0.08, 0.2, 0);                  // kanan (rendah)
  wall(ROOM.w, 0.14, 0.04, 0, 0.07, -D + 0.01, skirtM); wall(0.04, 0.14, ROOM.d, -W + 0.01, 0.07, 0, skirtM);

  // ----- perabot (model Blender) -----
  const put = (name, x, z, rot = 0) => {
    if (!hasProp(name)) return null;
    const m = propModel(name); m.position.set(x, 0, z); m.rotation.y = rot; g.add(m); return m;
  };
  // v0.33.2: kasur dipanjangkan 20% ke arah depan (dulu kepala tokoh HD menembus tembok saat bangun tidur)
  let bedFront = -0.42;
  const kasur = put('kasur', -2.6, -1.4);
  if (kasur) {
    g.updateMatrixWorld(true);
    const b0 = new THREE.Box3().setFromObject(kasur);
    kasur.scale.z = 1.2; g.updateMatrixWorld(true);
    const b1 = new THREE.Box3().setFromObject(kasur);
    kasur.position.z += b0.min.z - b1.min.z;             // sisi bantal tetap menempel tembok
    g.updateMatrixWorld(true);
    bedFront = b0.min.z + (b1.max.z - b1.min.z) - ROOM.z; // ROOM.z: kamar digeser jauh dari kota
  }
  block(-W, -2.05, -D, bedFront);
  put('lemari', -0.75, -2.42); block(-1.42, -0.08, -D, -2.1);
  put('meja_belajar', 1.65, -2.4); block(0.93, 2.37, -D, -2.05);
  put('kursi', 1.6, -1.72, Math.PI); block(1.33, 1.87, -2.02, -1.45);
  put('dispenser', 3.05, -2.45); block(2.83, W, -D, -2.22);
  put('jemuran', 3.0, 0.9, -Math.PI / 2); block(2.75, W, 0.35, 1.45);
  const win = put('jendela', 1.65, -D + 0.02); if (win) win.position.y = 0.05;
  put('pintu', -W + 0.02, 1.3, Math.PI / 2);

  // karpet & poster & jam dinding
  const rug = canvasTex(256, 160, (x, w, h) => {
    x.fillStyle = '#b23a48'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#ffd166'; x.lineWidth = 8; x.strokeRect(10, 10, w - 20, h - 20);
    x.strokeStyle = '#06d6a0'; x.lineWidth = 4; x.strokeRect(24, 24, w - 48, h - 48);
    x.fillStyle = '#ffd166'; for (let i = 0; i < 5; i++) { x.beginPath(); x.arc(48 + i * 40, h / 2, 9, 0, 7); x.fill(); }
  });
  const carpet = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.6), mat('#ffffff', { map: rug }));
  carpet.rotation.x = -Math.PI / 2; carpet.position.set(0.4, 0.012, 0.5); g.add(carpet);
  const poster = canvasTex(200, 260, (x, w, h) => {
    x.fillStyle = '#1a237e'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#ffd54f'; x.font = '900 34px "Baloo 2", Impact, sans-serif'; x.textAlign = 'center';
    x.fillText('WARMINDO', w / 2, 60); x.fillText('JAYA!', w / 2, 98);
    x.font = '80px serif'; x.fillText('🍜', w / 2, 190);
    x.fillStyle = '#fff'; x.font = '700 18px "Baloo 2", sans-serif'; x.fillText('Target: 10 cabang 💪', w / 2, 240);
  });
  const pst = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.3), new THREE.MeshLambertMaterial({ map: poster }));
  pst.position.set(-W + 0.01, 1.75, -0.9); pst.rotation.y = Math.PI / 2; g.add(pst);
  const clock = canvasTex(128, 128, (x) => {
    x.fillStyle = '#fff'; x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fill();
    x.strokeStyle = '#333'; x.lineWidth = 7; x.stroke();
    x.lineWidth = 6; x.beginPath(); x.moveTo(64, 64); x.lineTo(64, 24); x.moveTo(64, 64); x.lineTo(92, 64); x.stroke();
  });
  const jam = new THREE.Mesh(new THREE.CircleGeometry(0.28, 20), new THREE.MeshLambertMaterial({ map: clock }));
  jam.position.set(0.15, 2.45, -D + 0.01); g.add(jam);

  scene.add(g);
  g.visible = false;

  const at = (x, z) => ({ x: O.x + x, z: O.z + z });
  return {
    group: g, obstacles,
    bounds: { x0: O.x - W + 0.3, x1: O.x + W - 0.25, z0: O.z - D + 0.3, z1: O.z + D - 0.3 },
    door: at(-W + 0.45, 1.3), bed: at(-1.85, -1.45), bedCenter: at(-2.6, bedFront - 0.12), wakeStand: at(-1.7, -1.15),
    karpet: at(0.4, 0.5), dispenser: at(3.0, -1.85), meja: at(1.6, -1.15), lemariFront: at(-0.75, -1.6),
    inside: (p) => Math.abs(p.x - O.x) < 20 && Math.abs(p.z - O.z) < 20,
  };
}
