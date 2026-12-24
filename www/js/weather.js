// =====================================================================
// weather.js — Cuaca dinamis: Cerah → Gerimis → Hujan Deras.
//   • Partikel hujan 3D (LineSegments) + suara hujan + petir
//   • Lampu & kabut meredup saat hujan
//   • Pesanan Mie Kuah naik (setKuahBias)
//   • Terpal Samping (upgrade) diturunkan otomatis saat hujan
// =====================================================================
import * as THREE from 'three';
import { WEATHER } from './config.js';
import { setKuahBias } from './orders.js';
import { branchInfo } from './branches.js';

const MAX_DROPS = 1600;
const AREA = { x0: -9, x1: 9, z0: -4, z1: 10, top: 9 };

export class WeatherSystem {
  constructor(game) {
    this.g = game;
    this.type = WEATHER.types.cerah;
    this.timer = 30;
    this.flash = 0;
    this.thunderT = 8;
    this.buildRain();
    this.apply(true);
  }

  /** Kualitas adaptif: kurangi jumlah tetes hujan di HP lambat (0..1). */
  setQuality(q) {
    this.quality = q;
    this.rain.geometry.setDrawRange(0, Math.floor(this.type.drops * q) * 2);
  }

  /** 0 = cerah, 1 = gerimis, 2 = deras */
  get rainLevel() { return this.type.id === 'deras' ? 2 : this.type.id === 'gerimis' ? 1 : 0; }

  buildRain() {
    const pos = new Float32Array(MAX_DROPS * 6);
    this.speeds = new Float32Array(MAX_DROPS);
    for (let i = 0; i < MAX_DROPS; i++) {
      const x = AREA.x0 + Math.random() * (AREA.x1 - AREA.x0);
      const z = AREA.z0 + Math.random() * (AREA.z1 - AREA.z0);
      const y = Math.random() * AREA.top;
      pos.set([x, y, z, x - 0.04, y - 0.35, z + 0.02], i * 6);
      this.speeds[i] = 11 + Math.random() * 5;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.rain = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#a9cfff', transparent: true, opacity: 0.55 }));
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    this.g.scene.add(this.rain);
  }

  /** Mulai hari: cuaca awal acak (lebih sering cerah). */
  reset() {
    // v0.12: cuaca malam bisa sudah "diramal" saat jelajah siang (gosip pangkalan ojek)
    const f = this.g.forcedWeather; this.g.forcedWeather = null;
    const rainy = (this.g.seasons ? this.g.seasons.rainMult : 1) * ((this.g.tur && this.g.tur.mods.rain) || 1);   // v0.24: musim hujan lebih sering gerimis
    this.set(f || (Math.random() < 0.65 / rainy ? 'cerah' : 'gerimis'), true);
  }

  set(id, silent = false) {
    this.type = WEATHER.types[id];
    this.timer = WEATHER.minDur + Math.random() * (WEATHER.maxDur - WEATHER.minDur);
    if (id === 'deras') this.timer *= 0.75;
    this.apply(silent);
  }

  apply(silent) {
    const t = this.type, g = this.g, w = g.world;
    setKuahBias(Math.max(t.kuah, (g.seasons && g.seasons.kuahBias) || 0));
    this.rain.visible = t.drops > 0;
    this.rain.geometry.setDrawRange(0, Math.floor(t.drops * (this.quality || 1)) * 2);
    this.rain.material.opacity = t.id === 'deras' ? 0.6 : 0.45;
    // redupkan langit & lampu bulan
    const dim = t.id === 'deras' ? 0.78 : t.id === 'gerimis' ? 0.88 : 1;
    w.hemi.intensity = 1.9 * dim;
    this.baseHemi = 1.9 * dim;
    w.moon.intensity = 0.9 * dim;
    // kamera berjarak ~30 unit: kabut tipis di belakang saja supaya warung tetap jelas
    g.scene.fog.near = t.id === 'deras' ? 28 : t.id === 'gerimis' ? 30 : 22;
    g.scene.fog.far = t.id === 'deras' ? 40 : 44;
    // warna kabut mengikuti langit cabang; saat hujan sedikit lebih abu-abu
    const sky = branchInfo(g.econ).sky;
    g.scene.fog.color.set(sky);
    if (t.id !== 'cerah') g.scene.fog.color.lerp(this._grey || (this._grey = new THREE.Color('#2a3448')), 0.35);
    g.sfx.setRain(t.id === 'deras' ? 2 : t.id === 'gerimis' ? 1 : 0);
    g.facilities.setSideTarp(t.id !== 'cerah');
    if (!silent) {
      const msg = { cerah: '🌙 Hujan reda, langit cerah lagi', gerimis: '🌦️ Gerimis… pelanggan mulai pesan Mie Kuah',
        deras: g.econ.owns('terpalsamping') ? '⛈️ Hujan deras! Terpal samping diturunkan' : '⛈️ Hujan deras! Pelanggan di meja luar bakal kabur' }[t.id];
      g.ui.toast(msg, t.id === 'cerah' ? 'good' : 'warn');
    }
  }

  update(dt, playing) {
    // ----- partikel hujan jatuh -----
    if (this.rain.visible) {
      const a = this.rain.geometry.attributes.position, p = a.array;
      const n = Math.floor(this.type.drops * (this.quality || 1));
      for (let i = 0; i < n; i++) {
        const k = i * 6, dy = this.speeds[i] * dt;
        p[k + 1] -= dy; p[k + 4] -= dy;
        if (p[k + 4] < 0) { const y = AREA.top + Math.random() * 2; p[k + 1] = y; p[k + 4] = y - 0.35; }
      }
      a.needsUpdate = true;
    }

    // ----- petir saat deras -----
    if (this.type.id === 'deras') {
      this.thunderT -= dt;
      if (this.thunderT <= 0) { this.thunderT = 9 + Math.random() * 12; this.flash = 0.25; this.g.sfx.thunder(); }
    }
    if (this.flash > 0) {
      this.flash -= dt;
      this.g.world.hemi.intensity = this.flash > 0 ? 4 : this.baseHemi;
    }

    // ----- pergantian cuaca (hanya saat warung buka) -----
    if (!playing) return;
    this.timer -= dt;
    if (this.timer <= 0) {
      const cur = this.type.id;
      // cuaca bergeser bertahap: deras jarang langsung muncul dari cerah
      const next = cur === 'cerah' ? (Math.random() < 0.7 ? 'gerimis' : 'cerah')
        : cur === 'gerimis' ? (Math.random() < 0.45 ? 'deras' : Math.random() < 0.6 ? 'cerah' : 'gerimis')
        : (Math.random() < 0.6 ? 'gerimis' : 'cerah');
      if (next !== cur) this.set(next); else this.timer = WEATHER.minDur;
    }
  }
}
