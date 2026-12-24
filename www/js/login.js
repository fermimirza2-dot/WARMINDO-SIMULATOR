// =====================================================================
// login.js — Kalender Absen Harian Juragan (30 hari).
//
// Saat game dibuka, tanggal sistem (new Date().toDateString()) dibanding
// dengan tanggal absen terakhir di save. Jika berbeda → modal absen.
// Hadiah naik bertahap; hari ke-7/14/21/28 = dekorasi 3D spesial,
// hari ke-30 = Tema Sultan Emas. Setelah hari ke-30, kalender berulang.
// Absen tidak harus beruntun (ramah untuk pemain santai).
// =====================================================================
import { LOGIN_REWARDS, DECOR, SKINS } from './config.js';
import { rp } from './economy.js';

const today = () => new Date().toDateString();

export class LoginCalendar {
  constructor(game) { this.g = game; }

  get state() {
    const e = this.g.econ;
    if (!e.login) e.login = { last: null, count: 0 };
    return e.login;
  }

  /** Belum absen hari ini? */
  isDue() { return this.state.last !== today(); }

  /** Indeks hari kalender berikutnya (0..29). */
  get nextIndex() { return this.state.count % 30; }

  label(r) {
    if (r.skin) return `${SKINS[r.skin].icon} ${SKINS[r.skin].name}`;
    if (r.decor) return `${DECOR[r.decor].icon} ${DECOR[r.decor].name}`;
    return `${rp(r.money)} + ${r.tokens} 🎟️`;
  }

  /** Tampilkan modal absen; onDone dipanggil setelah klaim. */
  show(onDone) {
    const g = this.g, idx = this.nextIndex, cycle = Math.floor(this.state.count / 30) + 1;
    const cells = LOGIN_REWARDS.map((r, i) => {
      const cls = i < idx ? 'got' : i === idx ? 'now' : '';
      const big = r.skin || r.decor;
      const ic = r.skin ? SKINS[r.skin].icon : r.decor ? DECOR[r.decor].icon : '💰';
      return `<div class="cal ${cls} ${big ? 'spec' : ''}"><small>${r.day}</small><span>${i < idx ? '✓' : ic}</span>${!big ? `<em>${r.tokens}🎟️</em>` : ''}</div>`;
    }).join('');
    const r = LOGIN_REWARDS[idx];
    g.ui.modal(`
      <h2>📅 Absen Harian Juragan</h2>
      <p class="lead">Hari absen ke-<b>${idx + 1}</b>${cycle > 1 ? ` · putaran ${cycle}` : ''}. Hadiah hari ini:</p>
      <div class="calToday">${this.label(r)}</div>
      <div class="calGrid">${cells}</div>
      <p class="saved">Tidak harus beruntun · tiap hari ke-7 dekorasi · hari ke-30 Tema Sultan</p>`, [
      { label: '🎁 Klaim Hadiah Absen', cls: 'primary', onClick: () => { this.claim(); onDone && onDone(); } },
    ]);
  }

  claim() {
    const g = this.g, e = g.econ, r = LOGIN_REWARDS[this.nextIndex];
    let msg;
    if (r.skin) {
      if (e.skinsOwned.has(r.skin)) { e.tokens += 5; msg = `Tema sudah dimiliki → +5 🎟️`; }
      else { e.skinsOwned.add(r.skin); msg = `Tema ${SKINS[r.skin].name} terbuka! Pasang di Toko → Tema Warung`; }
    } else if (r.decor) {
      if (e.decor.has(r.decor)) { e.tokens += 3; msg = `Dekorasi sudah ada → +3 🎟️`; }
      else { e.decor.add(r.decor); msg = `${DECOR[r.decor].name} terpasang di warung!`; }
    } else {
      e.money += r.money; e.tokens += r.tokens;
      msg = `+${rp(r.money)} & +${r.tokens} Token Gacha`;
    }
    this.state.last = today();
    this.state.count += 1;
    if (g.jalur) g.jalur.onEvent('login');   // v0.37
    e.save();
    g.applyUpgrades();
    g.sfx.unlock(); g.sfx.achieve();
    g.ui.toast('📅 ' + msg, 'good');
  }
}
