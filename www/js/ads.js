// =====================================================================
// ads.js — Iklan berhadiah (Rewarded Ads). Selalu pilihan pemain, tidak
// pernah muncul sendiri.
//
//   showRewardedAd(onSuccess, { reason, place })
//   adLeft(place) → sisa jatah hari ini (0 = sembunyikan tombolnya)
//
// • Capacitor + @capacitor-community/admob → iklan sungguhan. Sebelum iklan
//   pertama, formulir izin Google (UMP) ditampilkan bila wilayahnya wajib.
// • Browser → modal SIMULASI 3 detik.
// Hadiah HANYA diberikan lewat onSuccess setelah iklan selesai ditonton.
// =====================================================================
import { ADS } from './config.js';
import { track } from './analytics.js';

let hooks = { onStart: () => {}, onEnd: () => {}, onFail: () => {} };
let busy = false;

/** Game memasang hook untuk menjeda game & membisukan audio selama iklan. */
export function setAdHooks(h) { hooks = { ...hooks, ...h }; }

// ---------------- Jatah harian (tanggal HP) ----------------
const KEY = 'warmindo-ads-day';
function quota() {
  const d = new Date().toDateString();
  let q = null; try { q = JSON.parse(localStorage.getItem(KEY)); } catch { q = null; }
  return q && q.d === d && q.n ? q : { d, n: {} };
}
export function adLeft(place) {
  const n = quota().n, all = Object.values(n).reduce((a, b) => a + b, 0);
  return Math.max(0, Math.min((ADS.caps[place] ?? 3) - (n[place] || 0), ADS.caps.total - all));
}
function use(place) { const q = quota(); q.n[place] = (q.n[place] || 0) + 1; try { localStorage.setItem(KEY, JSON.stringify(q)); } catch { /* abaikan */ } }

// ---------------- AdMob ----------------
/** Apakah SDK AdMob (Capacitor) tersedia? */
function admob() {
  const P = window.Capacitor && window.Capacitor.Plugins;
  return P && P.AdMob ? P.AdMob : null;
}
let ready = null, loadedAt = 0, privacyForm = false;
const setup = (A) => ready || (ready = (async () => {
  let ok = true;
  try {
    let c = await A.requestConsentInfo();
    if (!c.canRequestAds && c.isConsentFormAvailable) c = await A.showConsentForm();
    ok = c.canRequestAds !== false; privacyForm = c.privacyOptionsRequirementStatus === 'REQUIRED';
  } catch (e) { console.warn('Izin iklan tidak bisa diperiksa:', e); ok = false; }
  if (!ok) { ready = null; throw new Error('Iklan belum diizinkan'); }
  await A.initialize({ initializeForTesting: ADS.testing });
})().catch((e) => { ready = null; throw e; }));
async function preload(A) {
  if (Date.now() - loadedAt < 50 * 60000) return;      // iklan termuat kedaluwarsa ±1 jam
  await A.prepareRewardVideoAd({ adId: ADS.rewardedAdUnitId, isTesting: ADS.testing });
  loadedAt = Date.now();
}
/** Perlu tombol "Pilihan privasi iklan" di Pengaturan? */
export const needsAdPrivacy = () => privacyForm;
export async function openAdPrivacy() { const A = admob(); if (A) { try { await A.showPrivacyOptionsForm(); } catch (e) { console.warn(e); } } }

async function realAd(A) {
  await setup(A); await preload(A);
  // hadiah diterima SEBELUM iklan ditutup → tunggu tertutup dulu supaya game tidak jalan di belakang iklan
  let h = null, closed;
  const gone = new Promise(r => { closed = r; });
  try { h = await A.addListener('onRewardedVideoAdDismissed', () => closed()); } catch { closed(); }
  try {
    const reward = await A.showRewardVideoAd();
    await Promise.race([gone, new Promise(r => setTimeout(r, 90000))]);
    return !!reward;
  } finally { loadedAt = 0; h && h.remove && h.remove(); setTimeout(() => preload(A).catch(() => {}), 1500); }
}

/**
 * Tampilkan iklan berhadiah.
 * @returns {Promise<boolean>}  true jika hadiah diberikan
 */
export async function showRewardedAd(onSuccess, opts = {}) {
  const place = opts.place || 'lain';
  if (busy || adLeft(place) <= 0) return false;
  busy = true;
  hooks.onStart(); track('ad_open', { place });
  let rewarded = false, failed = false;
  try {
    const A = admob();
    rewarded = A ? await realAd(A) : await simulateAd(opts.reason || 'Hadiah');
  } catch (e) {
    failed = String((e && e.code) || '') !== 'REWARDED_AD_CANCELLED';
    console.warn('Iklan tidak selesai:', e);
  }
  hooks.onEnd();
  busy = false;
  if (rewarded) { use(place); track('ad_reward', { place }); if (onSuccess) onSuccess(); }
  else if (failed) { track('ad_fail', { place }); hooks.onFail(); }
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
