// =====================================================================
// skins.js — Tema warung (kosmetik) yang diganti REAL-TIME:
//   Klasik · Cyberpunk Tongkrongan · Sultan Emas
// Mengubah warna material gerobak (material khusus, tidak dipakai objek
// lain), warna & kekuatan lampu bohlam, warna terpal, tekstur spanduk,
// dan menyalakan lampu neon untuk tema Cyberpunk. Tidak ada objek baru
// per frame: semua hanya ganti properti → tetap 60 fps.
// =====================================================================
import { SKINS } from './config.js';

export function activeSkin(econ) { return SKINS[econ.skin] || SKINS.klasik; }

export function applySkin(game) {
  const s = activeSkin(game.econ), w = game.world, m = w.skinMats;
  m.body.color.set(s.body);
  m.bodyDark.color.set(s.bodyDark);
  m.trim.color.set(s.trim);
  m.roof.color.set(s.roof);
  m.pole.color.set(s.pole);
  // emisi kecil untuk tema emas/neon supaya terlihat "menyala"
  m.trim.emissive.set(s.neon ? s.trim : s.id === 'sultan' ? '#5a4500' : '#000000');
  m.body.emissive.set(s.id === 'sultan' ? '#2a1f00' : '#000000');
  for (const b of w.bulbs) {
    b.light.color.set(s.bulb);
    b.base = s.bulbIntensity;
    b.glow.material.color.set(s.bulb);
    b.bulb.material.color.set(s.bulbMesh);
  }
  game.facilities.setTarpColor(s.tarp);
  game.facilities.setNeon(!!s.neon || game.econ.owns('neon'));   // v0.19: upgrade Papan Neon
  if (w.setCartHD) { w.setCartHD(s.id === 'klasik' || !!s.hdTint); w.tintCartHD && w.tintCartHD(s.hdTint || null); }   // v0.33: gerobak HD hanya untuk tema Klasik
  game.facilities.setBanner(game.econ.warungName, game.econ.owns('spanduk'), s.banner);
}
