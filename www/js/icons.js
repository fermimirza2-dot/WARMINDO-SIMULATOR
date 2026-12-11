// v0.29: ikon HD dari Gemini (assets/ui/*.png). Emoji tetap jadi cadangan & teks alt.
import { NOODLES, TOPPINGS, DRINKS, SNACKS } from './config.js';

const P = 'assets/ui/';
const MAP = {
  noodle: { goreng: 'ic_goreng', kuah: 'ic_kuah' },
  topping: { telur: 'ic_telur', cabai: 'ic_cabai', sayur: 'ic_sayur', kornet: 'ic_kornet', keju: 'ic_keju', bakso: 'ic_bakso', kuahbanyak: 'ic_kuahbanyak' },
  drink: { esteh: 'ic_esteh', kopi: 'ic_kopi', kopisusu: 'ic_kopisusu', estehjumbo: 'ic_estehjumbo', josu: 'food_josu', tehtarik: 'food_tehtarik', begadang: 'food_begadang', aneh: 'ic_aneh' },
  snack: { rotibakar: 'ic_rotibakar', pisgor: 'ic_pisgor' },
};
const TABLES = { noodle: NOODLES, topping: TOPPINGS, drink: DRINKS, snack: SNACKS };
for (const [kind, m] of Object.entries(MAP)) for (const [id, f] of Object.entries(m)) if (TABLES[kind][id]) TABLES[kind][id].img = P + f + '.png';

/** HTML ikon: gambar HD bila ada, kalau tidak emoji. */
export function ico(o, cls = 'ic') {
  if (!o) return '';
  return o.img ? `<img class="${cls}" src="${o.img}" alt="${o.icon || ''}" draggable="false">` : (o.icon || '');
}
/** Ikon UI lepas (HUD/tombol). */
export function uiIco(name, alt = '', cls = 'ic') { return `<img class="${cls}" src="${P}${name}.png" alt="${alt}" draggable="false">`; }

/** Ganti emoji di tombol HUD statis dengan ikon HD (dipanggil sekali saat start). */
export function installHudIcons() {
  const set = (id, name, alt, sel) => { const b = document.getElementById(id); if (!b) return; const t = sel ? b.querySelector(sel) : b; if (t) t.innerHTML = uiIco(name, alt, 'hudIc'); };
  set('btnShop', 'ic_toko', '🛒'); set('btnPause', 'ic_jeda', '❚❚');
  set('btnOpenClose', 'ic_tutup', '🔒'); set('btnBook', 'ic_buku', '📖');
  set('btnPhoto', 'ic_kamera', '📷'); set('btnQuest', 'ic_misi', '🎯'); set('btnBuang', 'ic_buang', '🗑');
  set('btnKompor', 'ic_kompor', '🔥', '.ic'); set('btnRacik', 'ic_racik', '🥚', '.ic'); set('btnMinum', 'ic_esteh', '🧋', '.ic');
  set('btnCamilan', 'ic_rotibakar', '🍞', '.ic'); set('btnSaji', 'ic_saji', '🍽️', '.ic');
  const st = document.querySelector('#hud .pill.star .st'); if (st) st.innerHTML = uiIco('ic_rating', '★', 'pillIc');
  const mo = document.querySelector('#hud .pill.money .lbl'); if (mo) mo.insertAdjacentHTML('beforebegin', uiIco('ic_uang', '', 'pillIc lead'));
  const cl = document.querySelector('#hud .pill.clock .lbl'); if (cl) cl.insertAdjacentHTML('beforebegin', uiIco('ic_jam', '', 'pillIc lead'));
}

// v0.29: potret pembicara (nama yang tampil di dialog → file potret)
const SPEAKER = { 'Bang Ucok': 'por_ucok', 'Bang Jago': 'por_jago', 'Pak Bejo': 'por_bejo', 'Pak Darto': 'por_pakrt', 'Mbok Yem': 'por_mbokyem', 'Nenek': 'por_nenek', 'Bang Kumis': 'por_pelatih', 'Mbak Sari': 'por_sari' };
export function porFor(name, cls = 'porIc xs') {
  const k = Object.keys(SPEAKER).find(n => name.includes(n));
  return k ? `<img class="${cls}" src="${P}${SPEAKER[k]}.png" alt="">` : '';
}
export function porImg(file, cls = 'porIc') { return `<img class="${cls}" src="${P}${file}.png" alt="">`; }
