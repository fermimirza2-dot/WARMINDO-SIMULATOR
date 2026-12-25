// =====================================================================
// main.js — Titik masuk. Menyalakan Game setelah DOM siap.
// =====================================================================
import { Game } from './game.js';
import { installTouchPolish } from './haptics.js';
import { loadCharacterModel, loadHDCharacter } from './characters3d.js';
const HD_TOKOH = ['pak_mirza', 'ojol', 'dek_yusuf_pelayan', 'nenek_karsiyem', 'mbok_sarti', 'bang_sueb_tukang_parkir', 'sari', 'kritikus', 'pak_bejo'];
import { loadPropModels, loadGerobakHD, loadKendaraanHD, loadMobilHD } from './props3d.js';
import { LITE_AT_BOOT } from './gfxmode.js';
import { restoreIfEmpty } from './simpan.js';
import { installErrorLog } from './errlog.js';
import { installPainterly } from './painterly.js';   // v0.26: gaya lukis untuk objek 3D
installPainterly();
installErrorLog();   // v0.17.1: catat galat sedini mungkin

/** Ambil .gltf.json (buffer base64 di dalamnya) lalu susun jadi ArrayBuffer GLB tanpa fetch data:URI. */
async function gltfJsonToGlb(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`);
  const json = await r.json();
  const b64 = json.buffers[0].uri.split(',')[1];
  const bin = atob(b64), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  delete json.buffers[0].uri;
  json.buffers[0].byteLength = u8.length;
  let js = new TextEncoder().encode(JSON.stringify(json));
  const jsPad = (4 - (js.length % 4)) % 4, binPad = (4 - (u8.length % 4)) % 4;
  const jl = js.length + jsPad, bl = u8.length + binPad, total = 12 + 8 + jl + 8 + bl;
  const out = new ArrayBuffer(total), dv = new DataView(out), o8 = new Uint8Array(out);
  dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
  dv.setUint32(12, jl, true); dv.setUint32(16, 0x4E4F534A, true); o8.set(js, 20); o8.fill(0x20, 20 + js.length, 20 + jl);
  const b0 = 20 + jl;
  dv.setUint32(b0, bl, true); dv.setUint32(b0 + 4, 0x004E4942, true); o8.set(u8, b0 + 8);
  return out;
}

async function boot() {
  try { (await import('./analytics.js')).track('session_start', { v: (await import('./errlog.js')).APP_VERSION }); } catch { /* abaikan */ }
  const canvas = document.getElementById('scene');
  // v0.11: muat model karakter 3D (Blender) dulu; gagal → pakai karakter 2D lama
  if (!window.__no3d) {   // __no3d: paksa grafis lama (debug / pembanding performa)
    // .glb (APK) dulu; versi web memakai .gltf.json (isi sama) bila .glb tidak tersedia
    // v0.19.1: halaman artifact melarang fetch(data:…), jadi .gltf.json dirakit ulang jadi GLB di memori
    const tryLoad = (fn, base) => fn(`assets/${base}.glb`).catch(async () => fn({ data: await gltfJsonToGlb(`assets/${base}.gltf.json`) }));
    // v0.36: mode Rendah → versi ringan (assets/lite); bila tak ada, pakai versi penuh
    const tryHD = (fn, base) => LITE_AT_BOOT ? tryLoad(fn, 'lite/' + base).catch(() => tryLoad(fn, base)) : tryLoad(fn, base);
    // v0.33.3: kendaraan HD dimuat bareng aset utama supaya motor parkir di kota (dibangun saat start) sudah HD
    const vehHD = window.__noHD ? Promise.resolve(false) : Promise.all([
      tryHD(loadKendaraanHD, 'kendaraan_hd').catch(e => { console.warn('Kendaraan HD gagal', e); return false; }),
      tryLoad(loadMobilHD, 'mobil_hd').catch(e => { console.warn('Mobil HD gagal', e); return false; }),
    ]);
    const [ch, pr] = await Promise.allSettled([tryLoad(loadCharacterModel, 'karakter'), tryLoad(loadPropModels, 'properti'), vehHD]);
    if (ch.status === 'rejected') console.warn('Model karakter 3D gagal dimuat, pakai sprite 2D', ch.reason);
    if (pr.status === 'rejected') console.warn('Model properti gagal dimuat, pakai bentuk lama', pr.reason);
    // v0.31: tokoh HD (Tencent + Blender) — dimuat di latar; tokoh lama dipakai dulu lalu diganti otomatis
    if (ch.status === 'fulfilled' && !window.__noHD) {
      for (const n of HD_TOKOH) tryHD((u) => loadHDCharacter(n, u), 'tokoh/' + n).catch(e => console.warn('Tokoh HD gagal', n, e));
    }
    // v0.33: gerobak HD (dimuat di latar; gerobak lama tampil dulu)
    if (pr.status === 'fulfilled' && !window.__noHD) tryHD(loadGerobakHD, 'gerobak_hd').catch(e => console.warn('Gerobak HD gagal', e));

  }
  // v0.39: pasang ulang / HP baru → ambil simpanan dari Cadangan Google sebelum game dibuat
  await restoreIfEmpty();
  installTouchPolish();               // bounce + getar + anti-zoom
  try {
    window.__game = new Game(canvas); // diekspos untuk debugging di console
    // v0.33.1: Lab Simulasi Lalu Lintas untuk uji di PC — tekan F9 (atau buka dengan #lab di URL)
    const openLab = () => import('./simlab.js').then(m => m.toggleSimLab(window.__game));
    window.addEventListener('keydown', (e) => { if (e.key === 'F9') { e.preventDefault(); openLab(); } });
    if (/[#?&]lab\b/.test(location.href)) setTimeout(openLab, 4000);
    const boot = document.getElementById('boot');
    if (boot) { boot.classList.add('hide'); setTimeout(() => boot.remove(), 400); }
  } catch (err) {
    console.error(err);
    document.getElementById('fatal').textContent = 'Gagal memulai game: ' + err.message + '. Pastikan WebGL aktif di browser.';
    document.getElementById('fatal').style.display = 'block';
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
