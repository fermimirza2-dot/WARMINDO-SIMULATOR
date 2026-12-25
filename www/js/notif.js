// =====================================================================
// notif.js — v0.39: pengingat di HP (hanya Android, hanya bila pemain
// menyalakannya sendiri). Dijadwalkan saat game ditutup, dibatalkan saat
// dibuka. Aturan: paling banyak 1 per hari, tidak pernah 21.00–09.00,
// berhenti setelah pengingat ke-3 bila pemain tidak kembali.
// =====================================================================
import { SETORAN } from './config.js';
import { rp } from './economy.js';
import { setoranRate, setoranNow } from './setoran.js';
import { seasonEnd } from './musim.js';

const KEY = 'warmindo-notif', IDS = [3901, 3902, 3903], H = 3600000;
const plug = () => { const C = window.Capacitor; return (C && C.Plugins && C.Plugins.LocalNotifications) || null; };
const get = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const set = (v) => { try { localStorage.setItem(KEY, v); } catch { /* abaikan */ } };
export const canNotif = () => !!plug();
export const notifOn = () => canNotif() && get() === '1';
/** Tawaran sekali saja di menu utama, setelah pemain cukup kenal gamenya. */
export const shouldOffer = (e) => canNotif() && get() === null && e.day >= 4;
export const declineOffer = () => set('0');

/** Geser waktu yang jatuh di jam tenang ke pukul 09.00. */
export function quiet(t) {
  const d = new Date(t);
  if (d.getHours() >= 21) d.setDate(d.getDate() + 1);
  if (d.getHours() >= 21 || d.getHours() < 9) d.setHours(9, 0, 0, 0);
  return d;
}

/** Susun daftar pengingat (fungsi murni supaya mudah dites). */
export function plan(g, now = Date.now()) {
  const e = g.econ, out = [], name = e.warungName || 'Warungmu';
  const at = (days, hour) => { const d = new Date(now); d.setDate(d.getDate() + days); d.setHours(hour, 0, 0, 0); return d; };
  if (e.branch > 0 && !setoranNow(e, now).full) {
    const t = quiet(e.setoranAt + SETORAN.maxHours * H);
    out.push({ at: t, title: '📥 Setoran cabang sudah penuh', body: `${rp(Math.floor(setoranRate(e) * SETORAN.maxHours / 500) * 500)} siap diambil di ${name}.` });
  }
  const s = g.seasons && g.seasons.event, end = s && !g.seasons.st.got && seasonEnd(g.seasons.id, new Date(now));
  if (end) { const t = new Date(end); t.setDate(t.getDate() - 1); t.setHours(17, 0, 0, 0); out.push({ at: t, title: `${s.icon} ${s.name} tinggal sebentar`, body: 'Selesaikan misinya untuk membawa pulang tema khusus.' }); }
  out.push({ at: at(1, 18), title: '🍜 Pelanggan mulai datang', body: `Hari ke-${e.day} menunggu di ${name}. Misi harian baru sudah siap.` });
  out.push({ at: at(3, 18), title: '🐱 Si Oren kangen', body: `${name} masih tutup. Mampir sebentar, yuk?` });
  const days = new Set(), key = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  return out.filter(n => n.at.getTime() > now + 30 * 60000).sort((a, b) => a.at - b.at)
    .filter(n => { const k = key(n.at); if (days.has(k)) return false; days.add(k); return true; })
    .slice(0, IDS.length).map((n, i) => ({ ...n, id: IDS[i] }));
}

let chain = Promise.resolve();
const queue = (f) => (chain = chain.then(f).catch(() => false));
export function cancelNotif() { const P = plug(); if (!P) return Promise.resolve(false); return queue(() => P.cancel({ notifications: IDS.map(id => ({ id })) })); }
export function scheduleNotif(g) {
  const P = plug(); if (!P || !notifOn()) return Promise.resolve(false);
  return queue(async () => {
    await P.cancel({ notifications: IDS.map(id => ({ id })) });
    await P.schedule({ notifications: plan(g).map(n => ({ id: n.id, title: n.title, body: n.body, channelId: 'kabar', smallIcon: 'ic_stat_warung', iconColor: '#E53935', isExactNotification: false, schedule: { at: n.at } })) });
    return true;
  });
}
/** Nyalakan (meminta izin Android saat itu juga) / matikan. @returns {Promise<boolean>} keadaan akhir */
export async function setNotif(on) {
  const P = plug(); if (!P) return false;
  if (!on) { set('0'); await cancelNotif(); return false; }
  try {
    const r = await P.requestPermissions();
    if (r.display !== 'granted') { set('0'); return false; }
    await P.createChannel({ id: 'kabar', name: 'Kabar warung', description: 'Setoran penuh, event, dan pengingat', importance: 3 });
    set('1'); return true;
  } catch { set('0'); return false; }
}
