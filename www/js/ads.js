// =====================================================================
// ads.js — Kerangka iklan berhadiah (Rewarded Ads).
//
//   showRewardedAd(onSuccess, { reason })
//
// • Jika aplikasi dibungkus Capacitor DAN plugin AdMob terpasang
//   (@capacitor-community/admob), wrapper ini memakai iklan sungguhan.
// • Jika tidak (browser / sebelum SDK dipasang), tampil modal SIMULASI
//   "Menonton Iklan Sponsor 3 detik…" supaya alur hadiah mudah diuji.
//
// Hadiah HANYA diberikan lewat onSuccess setelah iklan selesai ditonton.
// =====================================================================
import { ADS } from './config.js';

let hooks = { onStart: () => {}, onEnd: () => {} };
let busy = false;

/** Game memasang hook untuk menjeda game & membisukan audio selama iklan. */
export function setAdHooks(h) { hooks = { ...hooks, ...h }; }

/** Apakah SDK AdMob (Capacitor) tersedia? */
function admob() {
  const P = window.Capacitor && window.Capacitor.Plugins;
  return P && P.AdMob ? P.AdMob : null;
}

let admobReady = false;
async function initAdmob(A) {
  if (admobReady) return;
  await A.initialize({ initializeForTesting: ADS.testing });
  admobReady = true;
}

/**
 * Tampilkan iklan berhadiah.
 * @param {Function} onSuccess  dipanggil jika iklan ditonton sampai selesai
 * @param {object} [opts]       { reason: teks hadiah, mis. "Gandakan keuntungan" }
 * @returns {Promise<boolean>}  true jika hadiah diberikan
 */
export async function showRewardedAd(onSuccess, opts = {}) {
  if (busy) return false;
  busy = true;
  hooks.onStart();
  let rewarded = false;
  try {
    const A = admob();
    if (A) {
      // --- Iklan sungguhan (Capacitor AdMob) ---
      // Cek nama method di dokumentasi versi plugin yang kamu pasang.
      await initAdmob(A);
      await A.prepareRewardVideoAd({ adId: ADS.rewardedAdUnitId, isTesting: ADS.testing });
      const reward = await A.showRewardVideoAd();
      rewarded = !!reward;
    } else {
      // --- Simulasi untuk pengujian ---
      rewarded = await simulateAd(opts.reason || 'Hadiah');
    }
  } catch (e) {
    console.warn('Iklan gagal dimuat:', e);
    rewarded = false;
  }
  hooks.onEnd();
  busy = false;
  if (rewarded && onSuccess) onSuccess();
  return rewarded;
}

/** Modal iklan simulasi dengan hitung mundur. Pemain bisa batal (tanpa hadiah). */
function simulateAd(reason) {
  return new Promise((resolve) => {
    const el = document.createElement('div');
    el.id = 'adOverlay';
    el.innerHTML = `
      <div class="adBox" role="dialog" aria-label="Iklan sponsor">
        <small>IKLAN SPONSOR · SIMULASI</small>
        <div class="adArt"><span>🍜</span><b>Saus Sambal Nusantara</b><em>Pedasnya pas, hangatnya terasa</em></div>
        <p>Menonton iklan sponsor <b id="adCount">${ADS.simulateSeconds}</b> detik…</p>
        <div class="adBar"><i id="adBar"></i></div>
        <p class="adReason">🎁 Hadiah: ${reason}</p>
        <div class="adBtns">
          <button type="button" class="adSkip" id="adSkip">Batal (tanpa hadiah)</button>
          <button type="button" class="adClaim" id="adClaim" disabled>Klaim hadiah</button>
        </div>
      </div>`;
    document.getElementById('app').appendChild(el);
    const total = ADS.simulateSeconds * 1000, t0 = performance.now();
    let raf = 0;
    const tick = () => {
      const k = Math.min(1, (performance.now() - t0) / total);
      el.querySelector('#adBar').style.width = (k * 100).toFixed(0) + '%';
      el.querySelector('#adCount').textContent = Math.ceil((1 - k) * ADS.simulateSeconds);
      if (k < 1) raf = requestAnimationFrame(tick);
      else { const b = el.querySelector('#adClaim'); b.disabled = false; b.textContent = '✓ Klaim hadiah'; }
    };
    raf = requestAnimationFrame(tick);
    const done = (ok) => { cancelAnimationFrame(raf); el.remove(); resolve(ok); };
    el.querySelector('#adSkip').onclick = () => done(false);
    el.querySelector('#adClaim').onclick = () => done(true);
  });
}
