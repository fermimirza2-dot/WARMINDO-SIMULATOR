// =====================================================================
// haptics.js — Getar ringan (tactile feedback) + efek "memantul" tombol.
//
// Urutan prioritas:
//   1) Plugin @capacitor/haptics (jika app dibungkus Capacitor & plugin terpasang)
//   2) navigator.vibrate() (Chrome Android / WebView dengan izin VIBRATE)
//   3) Tidak ada getar (iOS Safari, desktop) — game tetap jalan normal
// Pengaturan getar on/off disimpan di localStorage.
// =====================================================================

const KEY = 'warmindo-settings-v1';
let settings = { haptics: true };
try { settings = { ...settings, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { /* abaikan */ }

export function hapticsEnabled() { return settings.haptics; }
export function setHaptics(on) {
  settings.haptics = on;
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch (e) { /* abaikan */ }
}

// Pola getar (ms). Array = getar-jeda-getar.
const PATTERNS = {
  tap: 12,              // tombol biasa
  press: 30,            // tombol penting (Kompor, Sajikan, ANGKAT, Kasih Wi-Fi, ...)
  perfect: [30, 40, 30],// mie Al Dente
  money: 30,            // dapat uang / tip
  bad: [18, 30, 18],    // gagal / pelanggan kabur
  achieve: [25, 50, 25, 50, 60],
};

/** Getar sesuai jenis. Aman dipanggil di mana saja. */
export function haptic(kind = 'tap') {
  if (!settings.haptics) return;
  const ms = PATTERNS[kind] ?? PATTERNS.tap;
  try {
    const cap = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Haptics;
    if (cap && cap.impact) {
      cap.impact({ style: kind === 'tap' ? 'LIGHT' : kind === 'bad' || kind === 'achieve' ? 'HEAVY' : 'MEDIUM' });
      return;
    }
    if (navigator.vibrate) navigator.vibrate(ms);
  } catch (e) { /* perangkat tidak mendukung getar */ }
}

// Tombol yang dianggap "aksi penting" → getar 30 ms
const PRESS_SEL = '.act, .big, .mBtn.primary, .evBtn, .wifiBtn, .dirtyBtn, .ctxBtn, .buyBtn, .lift';
const BOUNCE_SEL = 'button, .bubble';

/**
 * Pasang sekali: efek memantul (scale bounce) + getar saat tombol ditekan,
 * dan kunci gestur zoom / pull-to-refresh / long-press menu.
 */
export function installTouchPolish() {
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest && e.target.closest(BOUNCE_SEL);
    if (!b || b.disabled) return;
    b.classList.remove('tapBounce');
    void b.offsetWidth;                // restart animasi
    b.classList.add('tapBounce');
    haptic(b.matches(PRESS_SEL) ? 'press' : 'tap');
  }, { passive: true });
  document.addEventListener('animationend', (e) => {
    if (e.animationName === 'tapBounce') e.target.classList.remove('tapBounce');
  });

  // --- Anti-zoom & anti tarik-untuk-refresh ---
  // iOS Safari mengabaikan user-scalable=no; blok gestur pinch:
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(t => document.addEventListener(t, (e) => e.preventDefault()));
  // double-tap zoom
  document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
  // long-press memunculkan menu salin/simpan gambar
  document.addEventListener('contextmenu', (e) => { if (!e.target.closest('input')) e.preventDefault(); });
  // pinch (2 jari) & geser halaman, kecuali di area yang memang bisa di-scroll
  document.addEventListener('touchmove', (e) => {
    if (e.touches.length > 1) { e.preventDefault(); return; }
    if (!e.target.closest('#sheet, #modalCard, #trayItems')) e.preventDefault();
  }, { passive: false });
}
