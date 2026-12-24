// =====================================================================
// orders.js — Membuat pesanan acak, menghitung harga, dan menilai
// hasil masakan pemain (isi "nampan") terhadap pesanan pelanggan.
// =====================================================================
import { ico } from './icons.js';
import { NOODLES, TOPPINGS, DRINKS, SNACKS, SNACK_COOK } from './config.js';
import { RECIPES, recipeAvailable } from './recipes.js';

// ---------- Menu yang sudah dibuka (diisi Game dari data upgrade) ----------
let UNLOCKED = new Set();
// Peluang pelanggan memilih Mie Kuah (naik saat hujan, diatur WeatherSystem)
let KUAH_P = 0.45;
export function setKuahBias(p) { KUAH_P = p; }
const pickNoodle = () => (Math.random() < KUAH_P ? 'kuah' : 'goreng');

/** Pesanan efektif: minuman yang sudah diantar asisten tidak perlu disajikan lagi. */
export function effectiveOrder(c) {
  if (!c || !c.order) return null;
  return c.drinkServed ? { ...c.order, drink: null } : c.order;
}
export function setUnlocked(ids) { UNLOCKED = new Set(ids); }
/** Item tersedia jika tidak terkunci atau sudah dibeli di Toko. */
export function isAvail(item) {
  if (!item || item.hidden) return false;
  if (item.recipe) return DISCOVERED.has(item.id);
  return !item.locked || UNLOCKED.has(item.id);
}
// Resep rahasia yang sudah ditemukan (diisi Game)
let DISCOVERED = new Set();
export function setDiscovered(ids) { DISCOVERED = new Set(ids); }
const SPECIAL_CHANCE = 0.3;
// v0.24: topping andalan pilihan pemain → lebih sering dipesan
let FEATURED = null;
export function setFeatured(id) { FEATURED = id && TOPPINGS[id] ? id : null; }

// v0.37: menu khas kota Tur Nusantara → jauh lebih sering dipesan selama di kota itu
let KHAS = null;
export function setKhas(id) { KHAS = id; }

/** Kadang pelanggan pesan menu spesial yang resepnya sudah terbuka. */
function maybeSpecial(o) {
  const list = RECIPES.filter(r => DISCOVERED.has(r.id) && recipeAvailable(r, isAvail));
  if (!list.length || Math.random() > (KHAS ? 0.45 : SPECIAL_CHANCE)) return o;
  const kh = KHAS && Math.random() < 0.6 && list.find(x => x.id === KHAS);
  const rest = KHAS ? list.filter(x => x.id !== KHAS) : list;
  const r = kh || rest[Math.floor(Math.random() * rest.length)];
  if (!r) return o;
  if (r.drink) return { ...o, drink: r.drink };
  return { noodle: r.noodle || 'goreng', anyNoodle: r.noodle === null, toppings: [...r.toppings], drink: o.drink, special: r.id, label: r.name };
}
/** Camilan yang alatnya sudah dibeli (Panggangan / Wajan). */
let TOOLS = new Set();
export function setSnackTools(ids) { TOOLS = new Set(ids); }
export const availSnacks = () => Object.values(SNACKS).filter(s => TOOLS.has(s.tool));
/** Tambahkan camilan ke pesanan secara acak (v0.9). */
function maybeSnack(o, p = SNACK_COOK.orderChance) {
  const list = availSnacks();
  if (list.length && !o.snack && Math.random() < p) o.snack = list[Math.floor(Math.random() * list.length)].id;
  return o;
}
export const availToppings = () => Object.values(TOPPINGS).filter(isAvail);
export const availDrinks = () => Object.values(DRINKS).filter(isAvail);
const pickDrink = () => { const d = availDrinks(); return d[Math.floor(Math.random() * d.length)].id; };

/** Pesanan acak. Semakin tinggi hari, semakin banyak topping. */
export function randomOrder(day = 1) {
  const o = { noodle: null, toppings: [], drink: null };
  const extra = Math.min(0.2, (day - 1) * 0.04); // tambahan peluang topping per hari
  if (Math.random() < 0.78) {
    o.noodle = pickNoodle();
    const chance = { telur: 0.55, cabai: 0.35, sayur: 0.28, kornet: 0.22, keju: 0.22, bakso: 0.25 };
    for (const id of Object.keys(chance)) if (isAvail(TOPPINGS[id]) && Math.random() < chance[id] + extra + (id === FEATURED ? 0.3 : 0)) o.toppings.push(id);
    if (o.toppings.length > 3) o.toppings.length = 3;
    if (Math.random() < 0.6) o.drink = pickDrink();
  } else {
    o.drink = pickDrink();
  }
  return maybeSnack(maybeSpecial(o));
}

/**
 * Pesanan sesuai arketipe pelanggan.
 *  - mahasiswa : mie polos (sering kuah banyak), kadang es teh
 *  - ojol      : "Mie Dok-dok" (mie kuah + telor + sayur) & kopi saset
 *  - vlogger   : menu lengkap biar fotogenik
 *  - misterius : benar-benar acak
 */
export function orderFor(type, day = 1) {
  const o = orderForBase(type, day);
  if (type === 'kritikus') return o;
  return maybeSnack(o, type === 'skripsi' ? 0.45 : type === 'ojol' ? 0.12 : SNACK_COOK.orderChance);
}

function orderForBase(type, day) {
  if (type === 'mahasiswa') {
    const kuah = Math.random() < Math.max(0.7, KUAH_P);
    return { noodle: kuah ? 'kuah' : 'goreng', toppings: kuah ? ['kuahbanyak'] : [], drink: Math.random() < 0.4 ? 'esteh' : null };
  }
  if (type === 'ojol') {
    return maybeSpecial({ noodle: 'kuah', toppings: ['telur', 'sayur'], drink: 'kopi', label: 'Mie Dok-dok (telor + sayur)' });
  }
  if (type === 'skripsi') { // cuma pesan minuman murah, tapi minta Wi-Fi
    return { noodle: null, toppings: [], drink: Math.random() < 0.6 ? 'esteh' : 'kopi', wantsWifi: true };
  }
  if (type === 'penumpang') { // buru-buru: mie goreng + telor, es teh
    return { noodle: 'goreng', toppings: ['telur'], drink: Math.random() < 0.7 ? 'esteh' : null, label: 'Mie goreng telor, cepet ya!' };
  }
  if (type === 'karyawan') {  // lembur: menu lengkap + kopi
    const n = pickNoodle();
    const t = ['telur', 'kornet', 'keju', 'bakso', 'sayur'].filter(x => isAvail(TOPPINGS[x]) && Math.random() < 0.5).slice(0, 3);
    if (!t.length) t.push('telur');
    return { noodle: n, toppings: t, drink: isAvail(DRINKS.kopisusu) && Math.random() < 0.6 ? 'kopisusu' : 'kopi' };
  }
  if (type === 'vlogger') {
    const n = pickNoodle();
    const fancy = ['telur', 'kornet', 'keju', 'bakso', 'cabai'].filter(t => isAvail(TOPPINGS[t]) && Math.random() < 0.6);
    if (!fancy.length) fancy.push('telur');
    if (DISCOVERED.size && Math.random() < 0.5) { const sp = maybeSpecial({ drink: 'esteh' }); if (sp.special) return sp; }
    return { noodle: n, toppings: fancy.slice(0, 3), drink: isAvail(DRINKS.kopisusu) && Math.random() < 0.5 ? 'kopisusu' : 'esteh' };
  }
  if (type === 'misterius') {
    const n = pickNoodle();
    const tops = availToppings().map(t => t.id).filter(t => (t !== 'kuahbanyak' || n === 'kuah') && Math.random() < 0.4);
    return { noodle: n, toppings: tops.slice(0, 4), drink: pickDrink() };
  }
  return randomOrder(day);
}

export function orderPrice(o) {
  let p = 0;
  const sp = o.special && RECIPES.find(r => r.id === o.special);
  if (sp) p += sp.price;                      // menu spesial: harga premium
  else {
    if (o.noodle) p += NOODLES[o.noodle].price;
    for (const t of o.toppings) p += TOPPINGS[t].price;
  }
  if (o.drink) p += DRINKS[o.drink].price;
  if (o.snack) p += SNACKS[o.snack].price;
  return p;
}

/** Nama pesanan yang enak dibaca, mis. "Mie Kuah Pedas + Telor". */
export function orderLines(o) {
  const lines = [];
  if (o.noodle) {
    const pedas = o.toppings.includes('cabai');
    let name = NOODLES[o.noodle].name + (pedas ? ' Pedas' : '');
    const others = o.toppings.filter(t => t !== 'cabai' && t !== 'kuahbanyak').map(t => TOPPINGS[t].name);
    if (others.length) name += ' + ' + others.join(' + ');
    if (o.special) name = '⭐ ' + o.label;
    else if (o.label) name = o.label + (pedas ? ' pedas' : '');
    if (o.toppings.includes('kuahbanyak')) name += ' (kuah banyak ya!)';
    if (!o.toppings.length) name += ' polos';
    lines.push({ icon: NOODLES[o.noodle].icon, text: name });
  }
  if (o.snack) lines.push({ icon: SNACKS[o.snack].icon, text: SNACKS[o.snack].name });
  if (o.drink) lines.push({ icon: DRINKS[o.drink].icon, text: DRINKS[o.drink].name });
  return lines;
}

/** Ikon ringkas untuk balon pesanan di atas kepala. */
export function orderIcons(o) {
  // v0.29: HTML ikon HD (emoji sebagai cadangan)
  const icons = [];
  if (o.noodle) icons.push(ico(NOODLES[o.noodle]));
  for (const t of o.toppings) icons.push(ico(TOPPINGS[t]));
  if (o.snack) icons.push(ico(SNACKS[o.snack]));
  if (o.drink) icons.push(ico(DRINKS[o.drink]));
  return icons;
}

/**
 * Nilai nampan vs pesanan.
 * @returns {{score:number, notes:string[]}} score 0..1, notes = catatan kesalahan
 */
export function evaluate(tray, o) {
  const notes = [];
  let total = 0, weight = 0;

  // ----- Mie + topping (bobot 2) -----
  if (o.noodle) {
    weight += 2;
    let s = 0;
    if (!tray.noodle) notes.push('Mie-nya mana?');
    else {
      if (tray.noodle.type !== o.noodle && !o.anyNoodle) { s = 0.3; notes.push(`Salah mie, mintanya ${NOODLES[o.noodle].name}`); }
      else if (tray.noodle.quality === 'pas') s = 1;
      else if (tray.noodle.quality === 'mentah') { s = 0.55; notes.push('Mie masih keras'); }
      else { s = 0.5; notes.push('Mie kelembekan'); }
      // topping
      const want = new Set(o.toppings), have = tray.toppings;
      for (const t of want) if (!have.has(t)) { s -= 0.2; notes.push(`Kurang ${TOPPINGS[t].name.toLowerCase()}`); }
      for (const t of have) if (!want.has(t)) { s -= 0.1; notes.push(`Nggak minta ${TOPPINGS[t].name.toLowerCase()}`); }
    }
    total += Math.max(0, s) * 2;
  } else if (tray.noodle) {
    notes.push('Nggak pesan mie');
  }

  // ----- Minuman (bobot 1) -----
  if (o.drink) {
    weight += 1;
    if (!tray.drink) notes.push('Minumnya lupa');
    else if (tray.drink !== o.drink) { total += 0.3; notes.push(`Mintanya ${DRINKS[o.drink].name}`); }
    else total += 1;
  } else if (tray.drink) {
    notes.push('Nggak pesan minum');
  }

  // ----- Camilan (bobot 1) -----
  if (o.snack) {
    weight += 1;
    if (!tray.snack) notes.push(`${SNACKS[o.snack].name} lupa`);
    else if (tray.snack.id !== o.snack) { total += 0.3; notes.push(`Mintanya ${SNACKS[o.snack].name}`); }
    else if (tray.snack.quality === 'pas') total += 1;
    else { total += 0.55; notes.push(tray.snack.quality === 'gosong' ? 'Camilannya gosong' : 'Camilannya masih pucat'); }
  } else if (tray.snack) {
    notes.push('Nggak pesan camilan');
  }

  let score = weight ? total / weight : 0;
  if (!o.noodle && tray.noodle) score *= 0.85;
  if (!o.drink && tray.drink) score *= 0.95;
  if (!o.snack && tray.snack) score *= 0.95;
  return { score: Math.max(0, Math.min(1, score)), notes };
}

/** Isi nampan kosong. */
export function emptyTray() {
  return { noodle: null, toppings: new Set(), drink: null, snack: null };
}

export function trayIsEmpty(t) {
  return !t.noodle && t.toppings.size === 0 && !t.drink && !t.snack;
}
