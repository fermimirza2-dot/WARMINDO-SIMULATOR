// =====================================================================
// gacha.js — Mesin Kapsul & Album Koleksi Nostalgia.
//
// 1 Token Gacha = 1 putaran. 12 item dengan kelangkaan biasa / langka /
// legendaris. Item yang dimiliki memberi BONUS PASIF permanen yang
// dihitung langsung di mekanik game (lihat bonuses()). Item kembar
// ditukar jadi uang.
// =====================================================================
import { COLLECTION, RARITY_WEIGHT, GACHA } from './config.js';
import { rp } from './economy.js';
import { showRewardedAd, adLeft } from './ads.js';

/** Total bonus pasif dari koleksi. Dipanggil saat koleksi berubah (bukan tiap frame). */
export function bonuses(owned) {
  const b = { tip: 0, patience: 0, price: 0, cost: 0, spawn: 0, green: 0, cat: 0 };
  for (const it of COLLECTION) if (owned.has(it.id)) b[it.bonus] += it.value;
  return b;
}

function roll() {
  const total = COLLECTION.reduce((t, it) => t + RARITY_WEIGHT[it.rarity], 0);
  let r = Math.random() * total;
  for (const it of COLLECTION) { r -= RARITY_WEIGHT[it.rarity]; if (r <= 0) return it; }
  return COLLECTION[0];
}

const RLABEL = { biasa: 'Biasa', langka: 'Langka', legendaris: 'LEGENDARIS' };

export class Gacha {
  constructor(game) { this.g = game; }

  /** Putar 1 kapsul. @returns {{item, dup:boolean, refund:number}|null} */
  spin() {
    const e = this.g.econ;
    if (e.tokens < GACHA.cost) return null;
    e.tokens -= GACHA.cost;
    const item = roll();
    const dup = e.collection.has(item.id);
    let refund = 0;
    if (dup) { refund = GACHA.dupRefund[item.rarity]; e.money += refund; }
    else e.collection.add(item.id);
    e.bump('gacha');
    e.save();
    this.g.refreshBonuses();
    return { item, dup, refund };
  }

  /** Modal mesin gacha + album. back() dipanggil saat ditutup. */
  open(back) {
    const g = this.g;
    const resumeTo = g.state === 'playing' || g.state === 'closing' ? g.state : null;
    if (resumeTo) { g.state = 'gacha'; g.sfx.stopBoil(); }
    const close = () => {
      g.ui.closeModal();
      if (resumeTo) { g.state = resumeTo; g.last = performance.now(); }
      else back && back();
    };
    let last = null;
    const render = (anim = false) => {
      const e = g.econ, b = bonuses(e.collection);
      const pct = (v) => `+${Math.round(v * 100)}%`;
      const totals = [
        b.tip && `Tip ${pct(b.tip)}`, b.patience && `Kesabaran ${pct(b.patience)}`, b.price && `Harga ${pct(b.price)}`,
        b.cost && `Modal −${Math.round(b.cost * 100)}%`, b.spawn && `Pelanggan ${pct(b.spawn)}`,
        b.green && `Zona Al Dente ${pct(b.green)}`, b.cat && `Hoki +${b.cat}d`,
      ].filter(Boolean);
      const album = COLLECTION.map(it => e.collection.has(it.id)
        ? `<div class="alb ${it.rarity}"><span>${it.img ? `<img src="${it.img}" alt="">` : it.icon}</span><b>${it.name}</b><small>${it.desc}</small></div>`
        : `<div class="alb miss"><span>❔</span><b>???</b><small>${RLABEL[it.rarity]}</small></div>`).join('');
      const result = last ? `<div class="gRes ${last.item.rarity} ${anim ? 'pop' : ''}">
          <span>${last.item.icon}</span><div><small>${RLABEL[last.item.rarity]}${last.dup ? ' · kembar' : ' · BARU!'}</small>
          <b>${last.item.name}</b><em>${last.dup ? `Ditukar jadi ${rp(last.refund)}` : last.item.desc}</em></div></div>` : '';
      g.ui.modal(`
        <h2>🎁 Koleksi & Gacha</h2>
        <div class="gMachine ${anim ? 'shake' : ''}">
          <div class="gDome"><i></i><i></i><i></i><i></i><i></i></div>
          <div class="gBase"><span>🎟️ ${e.tokens} token</span></div>
        </div>
        ${result}
        <div class="row"><button type="button" class="big hot" id="gSpin" ${e.tokens < GACHA.cost ? 'disabled' : ''}>Putar Kapsul (${GACHA.cost} 🎟️)</button>${adLeft('token') ? `<button type="button" class="big adTok" id="gAd">📺 +1 token gratis (${adLeft('token')}×)</button>` : ''}</div>
        <p class="hint2">Token didapat dari Misi Harian (+1 tiap klaim) dan Absen Harian.</p>
        <h4 class="albH">Album Nostalgia ${e.collection.size}/${COLLECTION.length}</h4>
        <div class="bonusLine">${totals.length ? 'Bonus aktif: ' + totals.join(' · ') : 'Belum ada bonus. Kumpulkan item!'}</div>
        <div class="album">${album}</div>`, [{ label: 'Tutup', cls: 'primary', onClick: close }]);
      const ad = g.ui.el.modalCard.querySelector('#gAd');
      if (ad) ad.addEventListener('click', () => showRewardedAd(() => { g.econ.tokens += 1; g.econ.bump('ads'); g.econ.save(); g.sfx.good(); render(); }, { reason: '1 Token Gacha', place: 'token' }));
      const btn = g.ui.el.modalCard.querySelector('#gSpin');
      btn.addEventListener('click', () => {
        btn.disabled = true;
        g.ui.el.modalCard.querySelector('.gMachine').classList.add('shake');
        g.sfx.ratchet();
        setTimeout(() => {               // kapsul jatuh setelah animasi singkat
          last = this.spin();
          if (!last) return render();
          if (last.item.rarity === 'legendaris') { g.sfx.viral(); g.ui.shout('LEGENDARIS! ✨', 'purple'); g.fx && g.fx.confetti(80); }
          else g.sfx.good();
          g.checkAch();
          render(true);
        }, 900);
      });
    };
    render();
  }
}
