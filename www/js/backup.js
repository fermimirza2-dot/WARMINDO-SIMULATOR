// =====================================================================
// backup.js — v0.20: cadangan progres lewat KODE teks.
// Kode = WSIM1.<z|p>.<cek>.<base64url>  (z = dikompres deflate, p = polos)
// Disimpan pemain sendiri (WhatsApp ke diri sendiri, catatan, dll), lalu
// ditempel di HP baru untuk memulihkan. Tidak ada server.
// =====================================================================
import { ECONOMY } from './config.js';

const PREFIX = 'WSIM1';

function fnv(str) {   // checksum pendek untuk mendeteksi kode terpotong/salah ketik
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}
const toB64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const fromB64 = (s) => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };

async function pipe(u8, stream) {
  const out = new Response(new Blob([u8]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

/** Buat kode cadangan dari simpanan saat ini (null bila belum ada simpanan). */
export async function makeBackupCode() {
  let raw = null;
  try { raw = localStorage.getItem(ECONOMY.saveKey); } catch { /* storage tak tersedia */ }
  if (!raw) return null;
  const u8 = new TextEncoder().encode(raw);
  let mode = 'p', data = u8;
  if (typeof CompressionStream === 'function') {
    try { data = await pipe(u8, new CompressionStream('deflate-raw')); mode = 'z'; } catch { data = u8; mode = 'p'; }
  }
  return `${PREFIX}.${mode}.${fnv(raw)}.${toB64(data)}`;
}

/** Baca kode → objek simpanan. Melempar Error berbahasa Indonesia bila kode tidak valid. */
export async function readBackupCode(code) {
  const clean = String(code || '').replace(/\s+/g, '');
  const parts = clean.split('.');
  if (parts.length !== 4 || parts[0] !== PREFIX) throw new Error('Ini bukan kode cadangan Warmindo Simulator.');
  const [, mode, sum, b64] = parts;
  let u8;
  try { u8 = fromB64(b64); } catch { throw new Error('Kode rusak (ada huruf yang hilang atau salah).'); }
  if (mode === 'z') {
    if (typeof DecompressionStream !== 'function') throw new Error('HP/browser ini terlalu lama untuk membaca kode ini.');
    try { u8 = await pipe(u8, new DecompressionStream('deflate-raw')); } catch { throw new Error('Kode terpotong — pastikan disalin utuh.'); }
  }
  const raw = new TextDecoder().decode(u8);
  if (fnv(raw) !== sum) throw new Error('Kode tidak cocok — mungkin terpotong saat disalin.');
  let d;
  try { d = JSON.parse(raw); } catch { throw new Error('Isi kode tidak terbaca.'); }
  if (!d || typeof d.day !== 'number' || typeof d.money !== 'number') throw new Error('Kode tidak berisi data permainan.');
  return { raw, data: d };
}

/** Timpa simpanan dengan isi kode yang sudah diverifikasi. */
export function restoreBackup(raw) {
  localStorage.setItem(ECONOMY.saveKey, raw);
}
