// =====================================================================
// characters.js — Karakter 2D Billboard Sprite.
// Setiap karakter punya <canvas> sendiri yang digambar ulang hanya saat
// frame animasi / ekspresi berubah. THREE.Sprite otomatis selalu
// menghadap kamera, sehingga tampil "2D di dunia 3D" (gaya 2.5D).
// =====================================================================
import * as THREE from 'three';
import { emoteTexture } from './textures.js';
import { CharacterModel, modelReady } from './characters3d.js';

const SKINS  = ['#f2c9a0', '#e0ac7e', '#c68b59', '#a8703f', '#8d5a2e'];
const SHIRTS = ['#2f80ed', '#eb5757', '#27ae60', '#f2994a', '#9b51e0', '#56ccf2', '#f2c94c', '#4f4f4f', '#e84393', '#00b894'];
const PANTS  = ['#2d3436', '#34495e', '#5d4037', '#3b5998', '#555'];
const HAIRS  = ['short', 'short', 'hijab', 'cap', 'peci', 'long', 'spiky'];
const HIJAB_COLORS = ['#e84393', '#6c5ce7', '#00b894', '#fdcb6e', '#2d3436', '#d63031'];

const pick = (a) => a[Math.floor(Math.random() * a.length)];

/** Tampilan pelanggan acak. */
export function randomLook() {
  return {
    skin: pick(SKINS), shirt: pick(SHIRTS), pants: pick(PANTS),
    hair: pick(HAIRS), hijab: pick(HIJAB_COLORS),
    hairColor: Math.random() < 0.85 ? '#1b1410' : '#6b3e1f',
  };
}

/** v0.13: warga kota (kadang lansia beruban/berkumis, kadang anak). */
export function townLook() {
  const L = randomLook();
  if (Math.random() < 0.22) { L.hairColor = '#d8d8d8'; L.hair = pick(['short', 'peci', 'hijab', 'short']); L.mustache = Math.random() < 0.5 && L.hair !== 'hijab'; L.shirt = pick(['#8d6e63', '#607d8b', '#a1887f', '#f5f5f5', '#795548']); }
  return L;
}

/** v0.13: bentuk tubuh acak → { kind, sx, sy, sz }. kids=false untuk pelanggan malam. */
export function randomBuild(kids = true) {
  const r = Math.random();
  if (kids && r < 0.12) return 'anak';
  if (r < 0.32) return 'gemuk';
  if (r < 0.5) return 'kurus';
  if (r < 0.64) return 'tinggi';
  return 'normal';
}

/** Tampilan sesuai arketipe pelanggan (lihat ARCHETYPES di config.js). */
export function lookFor(type) {
  const base = randomLook();
  switch (type) {
    case 'mahasiswa': // hoodie, kacamata, ransel
      return { ...base, shirt: pick(['#7b2d26', '#4a4a6a', '#2f4f4f', '#6b5b95']), hair: pick(['short', 'spiky', 'hijab', 'long']), glasses: true, backpack: true };
    case 'ojol': // jaket ungu, helm ungu (merek fiktif)
      return { ...base, shirt: '#7b3fb5', pants: '#2d3436', hair: 'helmet', jacket: true, hd: Math.random() < 0.5 ? 'ojol' : undefined };   // v0.31: separuh ojol pakai model HD
    case 'vlogger': // outfit cerah + kamera/HP di tangan
      return { ...base, shirt: pick(['#ff4fa3', '#ffb300', '#00c2d1']), hair: pick(['cap', 'long', 'hijab']), camera: true };
    case 'misterius': // jubah bertudung, mata menyala
      return { skin: '#cfc6df', shirt: '#2d1b4e', pants: '#1a1030', hair: 'hood', hairColor: '#1a1030', glowEyes: true };
    case 'skripsi': // hoodie/kaus, kacamata, laptop atau HP (mabar)
      return { ...base, shirt: pick(['#37474f', '#5c6bc0', '#455a64', '#8d6e63']), glasses: Math.random() < 0.6, laptop: Math.random() < 0.6, phone: true };
    case 'kritikus': // baret, kacamata, kumis, buku catatan
      return { skin: '#e0ac7e', shirt: '#1c1c22', pants: '#2d2d34', hair: 'beret', hairColor: '#1b1410', glasses: true, mustache: true, notebook: true, hd: 'kritikus' };
    case 'penumpang': // ransel, topi, HP — baru turun kereta
      return { ...base, shirt: pick(['#546e7a', '#8e44ad', '#c0392b', '#2c3e50']), hair: pick(['cap', 'short', 'hijab']), backpack: true, phone: true };
    case 'karyawan': // kemeja kantor, celana bahan, kacamata
      return { ...base, shirt: pick(['#e8eef4', '#bcd4ea', '#f3e6d8']), pants: '#2b2f3a', hair: pick(['short', 'hijab', 'long']), glasses: Math.random() < 0.5, phone: true };
    case 'pengamen':
      return { skin: '#b98352', shirt: '#6d7b7f', pants: '#3e2f25', hair: 'spiky', hairColor: '#2a1d14', guitar: true, bandana: true };
    default:
      return base;
  }
}

/** Tampilan Mas penjual warmindo (pemain). */
/**
 * v0.20.2: tokoh utama orisinal bergaya anime — rambut acak-acakan menyapu ke belakang, kaos merah bata, jins gelap.
 * Siang tanpa celemek (celemek kaku seperti papan saat berjalan); malam di balik gerobak tetap bercelemek.
 */
export function playerLook(night = false) {
  return { skin: '#d9a273', shirt: '#b83a2e', pants: '#2c3a52', hair: 'hero', hairColor: '#2a1a12', apron: night, towel: false, hd: 'pak_mirza' };   // v0.31: model HD
}

const W = 128, H = 192;      // ukuran canvas sprite
const WORLD_H = 1.75;         // tinggi karakter dalam unit dunia

/**
 * v0.11: karakter 3D dari Blender (characters3d.js). Kelas 2D lama tetap ada
 * sebagai cadangan jika model .glb gagal dimuat (mis. WebView lama).
 */
export function CharacterSprite(look, shadowTex) {
  return modelReady() ? new CharacterModel(look, shadowTex) : new CharacterSprite2D(look, shadowTex);
}

export class CharacterSprite2D {
  constructor(look, shadowTex) {
    this.look = look;
    this.anim = 'idle';     // idle | walk | sit | eat | cook
    this.mood = 'neutral';  // happy | neutral | annoyed | angry
    this.t = Math.random() * 10;
    this.frameKey = '';
    this.blink = false;

    this.canvas = document.createElement('canvas');
    this.canvas.width = W; this.canvas.height = H;
    this.ctx = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;

    // Root group: posisi dunia karakter (di lantai)
    this.group = new THREE.Group();

    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, transparent: true, alphaTest: 0.15 }));
    this.sprite.center.set(0.5, 0);              // anchor di kaki
    this.sprite.scale.set(WORLD_H * W / H, WORLD_H, 1);
    this.sprite.userData.character = this;       // untuk raycast (tap pelanggan)
    this.group.add(this.sprite);

    // Bayangan blob
    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.5),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
    );
    sh.rotation.x = -Math.PI / 2; sh.position.y = 0.02;
    this.group.add(sh);
    this.shadow = sh;

    // Ikon emosi di atas kepala
    this.emote = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false }));
    this.emote.scale.set(0.55, 0.55, 1);
    this.emote.position.y = WORLD_H + 0.35;
    this.emote.visible = false;
    this.emote.renderOrder = 10;
    this.group.add(this.emote);
    this.emoteKind = null;
    this.emotePop = 0;

    this.draw();
  }

  /**
   * Dipakai ulang dari pool: ganti tampilan & kembalikan ke kondisi awal
   * tanpa membuat canvas/texture/material baru.
   */
  reset(look) {
    this.look = look;
    this.anim = 'idle'; this.mood = 'neutral';
    this.t = Math.random() * 10;
    this.frameKey = '';
    this.setEmote(null);
    this.emote.position.set(0, WORLD_H + 0.35, 0);
    this.group.position.set(0, 0, 0);
    this.group.visible = true;
    this.draw();
  }

  setAnim(a) { this.anim = a; }
  setMood(m) { this.mood = m; }

  /** Tampilkan ikon emosi (love, happy, wait, impatient, angry, yum, money) atau null. */
  setEmote(kind) {
    if (kind === this.emoteKind) return;
    this.emoteKind = kind;
    if (!kind) { this.emote.visible = false; return; }
    this.emote.material.map = emoteTexture(kind);
    this.emote.material.needsUpdate = true;
    this.emote.visible = true;
    this.emotePop = 0;
  }

  update(dt) {
    this.t += dt;
    // berkedip sesekali
    const blinkPhase = (this.t % 3.7);
    this.blink = blinkPhase > 3.55;

    let frame = 0;
    if (this.anim === 'walk') frame = Math.floor(this.t * 7) % 4;
    else if (this.anim === 'eat') frame = Math.floor(this.t * 3) % 2;
    else if (this.anim === 'cook') frame = Math.floor(this.t * 4) % 2;
    else if (this.anim === 'play') frame = Math.floor(this.t * 5) % 2;
    else frame = Math.floor(this.t * 1.5) % 2; // napas idle

    const key = `${this.anim}|${frame}|${this.mood}|${this.blink}`;
    if (key !== this.frameKey) { this.frameKey = key; this.draw(frame); }

    // efek "pop" ikon emosi
    if (this.emote.visible) {
      this.emotePop = Math.min(1, this.emotePop + dt * 5);
      const s = 0.55 * (this.emotePop < 1 ? 0.4 + 0.6 * Math.sin(this.emotePop * Math.PI * 0.75) / Math.sin(Math.PI * 0.75) : 1);
      this.emote.scale.set(s, s, 1);
      // saat duduk ikon digeser ke samping kepala agar tidak tertutup balon pesanan
      const seated = this.anim === 'sit' || this.anim === 'eat';
      this.emote.position.x = seated ? 0.55 : 0;
      this.emote.position.y = (seated ? WORLD_H - 0.15 : WORLD_H + 0.35) + Math.sin(this.t * 3) * 0.04;
    }
  }

  // -------------------------------------------------------------------
  // Menggambar karakter gaya chibi di canvas. frame dipakai untuk
  // variasi animasi (langkah kaki, napas, tangan menyuap).
  // -------------------------------------------------------------------
  draw(frame = 0) {
    const g = this.ctx, L = this.look;
    g.clearRect(0, 0, W, H);
    g.lineJoin = 'round'; g.lineCap = 'round';
    const OUT = '#1c1410';

    const sitting = this.anim === 'sit' || this.anim === 'eat';
    // napas / langkah: tubuh naik-turun
    let bob = 0;
    if (this.anim === 'walk') bob = (frame % 2) * -3;
    else if (!sitting) bob = frame * -1.5;
    const cx = 64;
    const bodyTop = (sitting ? 92 : 80) + bob;
    const bodyBot = (sitting ? 146 : 140) + bob;

    // ---------- Kaki ----------
    g.fillStyle = L.pants; g.strokeStyle = OUT; g.lineWidth = 3;
    if (sitting) {
      // paha menekuk ke depan, betis pendek
      this.rr(cx - 24, bodyBot - 6, 22, 30, 6); this.rr(cx + 2, bodyBot - 6, 22, 30, 6);
      g.fillStyle = '#222';
      this.rr(cx - 26, bodyBot + 20, 24, 10, 4); this.rr(cx + 2, bodyBot + 20, 24, 10, 4);
    } else {
      let lUp = 0, rUp = 0;
      if (this.anim === 'walk') { lUp = frame === 1 ? 8 : 0; rUp = frame === 3 ? 8 : 0; }
      this.rr(cx - 20, bodyBot - 8, 17, 50 - lUp, 6);
      this.rr(cx + 3, bodyBot - 8, 17, 50 - rUp, 6);
      g.fillStyle = '#222';
      this.rr(cx - 23, bodyBot + 36 - lUp, 21, 10, 4);
      this.rr(cx + 2, bodyBot + 36 - rUp, 21, 10, 4);
    }

    // ---------- Ransel (di belakang badan) ----------
    if (L.backpack) { g.fillStyle = '#2c3e50'; this.rr(cx - 34, bodyTop + 4, 68, 46, 10); }

    // ---------- Badan / baju ----------
    g.fillStyle = L.shirt;
    this.rr(cx - 28, bodyTop, 56, bodyBot - bodyTop, 14);
    if (L.apron) { // celemek hijau
      g.fillStyle = '#2e7d4f';
      this.rr(cx - 20, bodyTop + 14, 40, bodyBot - bodyTop - 8, 6);
      g.fillStyle = '#ffd21f'; g.fillRect(cx - 8, bodyTop + 26, 16, 4);
    }
    if (L.jacket) { // garis jaket ojol
      g.fillStyle = '#0b6e3d'; g.fillRect(cx - 2, bodyTop + 4, 4, bodyBot - bodyTop - 8);
      g.fillStyle = '#ffe14a'; g.fillRect(cx - 26, bodyTop + 30, 52, 5);
    }
    if (L.backpack) { // tali ransel
      g.strokeStyle = '#1b2631'; g.lineWidth = 5;
      g.beginPath(); g.moveTo(cx - 16, bodyTop + 2); g.lineTo(cx - 14, bodyTop + 40); g.moveTo(cx + 16, bodyTop + 2); g.lineTo(cx + 14, bodyTop + 40); g.stroke();
      g.strokeStyle = OUT; g.lineWidth = 3;
    }
    if (L.towel) { // handuk kecil di bahu
      g.fillStyle = '#f2994a'; this.rr(cx + 8, bodyTop - 2, 18, 30, 5);
    }

    // ---------- Tangan ----------
    g.fillStyle = L.shirt;
    let la = 0, ra = 0; // sudut ayunan
    if (this.anim === 'walk') { la = frame < 2 ? 0.35 : -0.35; ra = -la; }
    this.arm(cx - 30, bodyTop + 6, la, L);
    if (this.anim === 'eat' && frame === 1) {
      // tangan kanan menyuap ke mulut
      g.save(); g.translate(cx + 26, bodyTop + 10); g.rotate(-2.4);
      g.fillStyle = L.shirt; this.rr(-7, 0, 14, 34, 7);
      g.fillStyle = L.skin; g.beginPath(); g.arc(0, 36, 7, 0, 7); g.fill(); g.stroke();
      g.restore();
    } else if (this.anim === 'cook') {
      g.save(); g.translate(cx + 26, bodyTop + 8); g.rotate(frame ? -0.9 : -0.6);
      g.fillStyle = L.shirt; this.rr(-7, 0, 14, 32, 7);
      g.fillStyle = L.skin; g.beginPath(); g.arc(0, 34, 7, 0, 7); g.fill(); g.stroke();
      // sutil
      g.strokeStyle = '#888'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 34); g.lineTo(0, 58); g.stroke();
      g.restore();
    } else {
      this.arm(cx + 30, bodyTop + 6, ra, L);
    }

    // ---------- Properti di tangan ----------
    if (L.guitar) { // gitar kecil melintang badan
      g.save(); g.translate(cx - 4, bodyTop + 36); g.rotate(-0.5);
      g.fillStyle = '#a0522d'; g.strokeStyle = OUT; g.lineWidth = 3;
      g.beginPath(); g.ellipse(0, 0, 20, 16, 0, 0, 7); g.fill(); g.stroke();
      g.fillStyle = '#2a1a0a'; g.beginPath(); g.arc(0, 0, 5, 0, 7); g.fill();
      g.fillStyle = '#6b3b1b'; this.rr(16, -4, 40, 8, 3);
      g.restore();
      // tangan memetik (frame bergantian)
      g.fillStyle = L.skin; g.beginPath(); g.arc(cx - 6 + frame * 4, bodyTop + 40, 7, 0, 7); g.fill(); g.stroke();
    }
    if (L.laptop) { // laptop terbuka di pangkuan/tangan
      g.fillStyle = '#b0bec5'; g.strokeStyle = OUT; g.lineWidth = 2;
      this.rr(cx - 26, bodyTop + 30, 52, 8, 2);                 // alas
      g.fillStyle = '#263238'; this.rr(cx - 24, bodyTop + 6, 48, 26, 3); // layar
      g.fillStyle = '#4fc3f7'; g.fillRect(cx - 19, bodyTop + 11, 38, 16);
      g.fillStyle = '#fff'; g.fillRect(cx - 15, bodyTop + 14, 22, 2); g.fillRect(cx - 15, bodyTop + 19, 28, 2); // "BAB IV"
    } else if (L.phone) { // HP miring: mabar
      g.fillStyle = '#111'; g.strokeStyle = OUT; g.lineWidth = 2;
      this.rr(cx - 20, bodyTop + 16, 40, 20, 4);
      g.fillStyle = '#7c4dff'; g.fillRect(cx - 16, bodyTop + 19, 32, 14);
    }
    if (L.camera) { // HP/kamera vlog di tangan kanan
      g.fillStyle = '#111'; g.strokeStyle = OUT; g.lineWidth = 2;
      this.rr(cx + 30, bodyTop + 18, 22, 16, 3);
      g.fillStyle = '#5ad1ff'; g.beginPath(); g.arc(cx + 41, bodyTop + 26, 5, 0, 7); g.fill();
      g.fillStyle = '#ff3b3b'; g.beginPath(); g.arc(cx + 49, bodyTop + 20, 2.5, 0, 7); g.fill(); // lampu REC
    }

    // ---------- Kepala ----------
    const hy = bodyTop - 30, hr = 32;
    if (L.hair === 'hijab') {
      g.fillStyle = L.hijab; g.strokeStyle = OUT; g.lineWidth = 3;
      g.beginPath(); g.arc(cx, hy, hr + 7, Math.PI, 0); g.lineTo(cx + hr + 12, bodyTop + 22); g.lineTo(cx - hr - 12, bodyTop + 22); g.closePath(); g.fill(); g.stroke();
    }
    g.fillStyle = L.skin; g.strokeStyle = OUT; g.lineWidth = 3;
    g.beginPath(); g.arc(cx, hy, hr, 0, Math.PI * 2); g.fill(); g.stroke();

    // rambut / penutup kepala
    g.fillStyle = L.hairColor;
    switch (L.hair) {
      case 'short':
        g.beginPath(); g.arc(cx, hy - 2, hr + 1, Math.PI * 1.02, Math.PI * 1.98); g.quadraticCurveTo(cx, hy - 12, cx - hr, hy - 4); g.fill(); break;
      case 'spiky':
        g.beginPath(); g.moveTo(cx - hr, hy - 2);
        for (let i = 0; i <= 6; i++) g.lineTo(cx - hr + i * (hr * 2 / 6), hy - hr - (i % 2 ? 14 : 2));
        g.lineTo(cx + hr, hy - 2); g.quadraticCurveTo(cx, hy - 14, cx - hr, hy - 2); g.fill(); break;
      case 'long':
        g.beginPath(); g.arc(cx, hy - 2, hr + 3, Math.PI, 0); g.lineTo(cx + hr + 4, hy + 30); g.lineTo(cx + hr - 6, hy + 30); g.lineTo(cx + hr - 8, hy - 6);
        g.quadraticCurveTo(cx, hy - 16, cx - hr + 8, hy - 6); g.lineTo(cx - hr + 6, hy + 30); g.lineTo(cx - hr - 4, hy + 30); g.closePath(); g.fill(); break;
      case 'cap':
        g.fillStyle = L.shirt === '#eb5757' ? '#2f80ed' : '#eb5757';
        g.beginPath(); g.arc(cx, hy - 6, hr, Math.PI, 0); g.fill(); g.stroke();
        this.rr(cx - 6, hy - 10, hr + 16, 8, 4); break;
      case 'peci':
        g.fillStyle = '#151515'; this.rr(cx - hr + 4, hy - hr - 6, (hr - 4) * 2, 20, 4); break;
      case 'hijab':
        g.fillStyle = L.hijab; g.beginPath(); g.arc(cx, hy, hr + 7, Math.PI * 1.05, Math.PI * 1.95); g.quadraticCurveTo(cx, hy - 20, cx - hr - 6, hy - 6); g.fill(); break;
      case 'beret': // baret merah marun miring
        g.fillStyle = '#7a1020'; g.beginPath(); g.ellipse(cx + 4, hy - hr + 4, hr + 4, 12, -0.15, 0, Math.PI * 2); g.fill(); g.stroke();
        g.beginPath(); g.arc(cx + 6, hy - hr - 6, 4, 0, 7); g.fill(); break;
      case 'helmet': // helm ungu ojol + kaca helm
        g.fillStyle = '#7b3fb5'; g.beginPath(); g.arc(cx, hy - 2, hr + 5, Math.PI * 0.95, Math.PI * 2.05); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = 'rgba(40,60,80,.55)'; this.rr(cx - hr + 2, hy - 14, (hr - 2) * 2, 10, 4); break;
      case 'hood': // tudung ungu gelap menutupi kepala
        g.fillStyle = '#2d1b4e'; g.beginPath(); g.arc(cx, hy - 2, hr + 8, Math.PI * 0.85, Math.PI * 2.15); g.lineTo(cx + hr + 4, hy + 24); g.lineTo(cx - hr - 4, hy + 24); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = 'rgba(20,10,40,.55)'; g.beginPath(); g.arc(cx, hy + 2, hr - 2, Math.PI, 0); g.fill(); break;
      default: break;
    }

    if (L.notebook) { // buku catatan kritikus
      g.fillStyle = '#f5f0e1'; g.strokeStyle = OUT; g.lineWidth = 2;
      this.rr(cx - 34, bodyTop + 22, 22, 28, 3);
      g.strokeStyle = '#9e9e9e'; g.lineWidth = 1.5;
      for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(cx - 30, bodyTop + 30 + i * 5); g.lineTo(cx - 16, bodyTop + 30 + i * 5); g.stroke(); }
      g.strokeStyle = OUT;
    }
    if (L.bandana) { g.fillStyle = '#d63031'; this.rr(cx - hr, hy - 18, hr * 2, 9, 4); }

    // ---------- Wajah (ekspresi) ----------
    this.face(cx, hy + 4);
    if (L.glasses) { // kacamata
      g.strokeStyle = '#1c1410'; g.lineWidth = 3;
      g.beginPath(); g.arc(cx - 11, hy + 4, 8, 0, 7); g.moveTo(cx + 19, hy + 4); g.arc(cx + 11, hy + 4, 8, 0, 7);
      g.moveTo(cx - 3, hy + 4); g.lineTo(cx + 3, hy + 4); g.stroke();
    }
    if (L.mustache) { // kumis tebal
      g.fillStyle = '#1b1410';
      g.beginPath(); g.ellipse(cx - 6, hy + 14, 8, 3.5, 0.2, 0, 7); g.ellipse(cx + 6, hy + 14, 8, 3.5, -0.2, 0, 7); g.fill();
    }
    if (L.glowEyes) { // mata ungu menyala
      g.fillStyle = '#e3b5ff';
      g.beginPath(); g.arc(cx - 11, hy + 4, 4.5, 0, 7); g.arc(cx + 11, hy + 4, 4.5, 0, 7); g.fill();
    }
    // kirim ulang canvas ke GPU (hanya saat frame/ekspresi berubah)
    this.tex.needsUpdate = true;
  }

  face(x, y) {
    const g = this.ctx;
    g.strokeStyle = '#1c1410'; g.fillStyle = '#1c1410'; g.lineWidth = 3;
    // mata
    if (this.blink) {
      g.beginPath(); g.moveTo(x - 15, y); g.lineTo(x - 7, y); g.moveTo(x + 7, y); g.lineTo(x + 15, y); g.stroke();
    } else {
      g.beginPath(); g.arc(x - 11, y, 4, 0, 7); g.arc(x + 11, y, 4, 0, 7); g.fill();
    }
    // alis & mulut sesuai mood
    g.lineWidth = 3;
    switch (this.mood) {
      case 'happy':
        g.beginPath(); g.arc(x, y + 8, 9, 0.15, Math.PI - 0.15); g.stroke();
        g.fillStyle = 'rgba(255,110,110,0.45)';
        g.beginPath(); g.arc(x - 18, y + 9, 5, 0, 7); g.arc(x + 18, y + 9, 5, 0, 7); g.fill();
        break;
      case 'annoyed':
        g.beginPath(); g.moveTo(x - 17, y - 11); g.lineTo(x - 6, y - 8); g.moveTo(x + 17, y - 11); g.lineTo(x + 6, y - 8); g.stroke();
        g.beginPath(); g.moveTo(x - 7, y + 15); g.lineTo(x + 7, y + 14); g.stroke();
        break;
      case 'angry':
        g.lineWidth = 4;
        g.beginPath(); g.moveTo(x - 17, y - 13); g.lineTo(x - 5, y - 6); g.moveTo(x + 17, y - 13); g.lineTo(x + 5, y - 6); g.stroke();
        g.beginPath(); g.arc(x, y + 20, 8, Math.PI + 0.3, -0.3); g.stroke();
        g.fillStyle = 'rgba(230,40,40,0.45)';
        g.beginPath(); g.arc(x - 18, y + 9, 6, 0, 7); g.arc(x + 18, y + 9, 6, 0, 7); g.fill();
        break;
      default:
        g.beginPath(); g.arc(x, y + 10, 6, 0.3, Math.PI - 0.3); g.stroke();
    }
  }

  arm(x, y, angle, L) {
    const g = this.ctx;
    g.save(); g.translate(x, y); g.rotate(angle);
    g.fillStyle = L.shirt; this.rr(-7, 0, 14, 36, 7);
    g.fillStyle = L.skin; g.beginPath(); g.arc(0, 38, 7, 0, 7); g.fill(); g.stroke();
    g.restore();
  }

  /** Rounded rect terisi + outline. */
  rr(x, y, w, h, r) {
    const g = this.ctx;
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
    g.fill(); g.stroke();
  }

  dispose() {
    this.tex.dispose();
    this.sprite.material.dispose();
    this.emote.material.dispose();
    this.shadow.geometry.dispose();
    this.shadow.material.dispose();
  }
}
