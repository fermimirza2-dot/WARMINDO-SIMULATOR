# Build Android (Capacitor) — Warmindo Simulator 2.5D

Kebutuhan di PC: **Node.js 18+**, **JDK 17**, **Android Studio** (beserta Android SDK).

## 1. Pasang Capacitor & buat proyek Android (sekali saja)

```bash
npm install
npm run cap:install     # @capacitor/core, cli, android, app, haptics
npm run cap:add         # membuat folder android/
```

`capacitor.config.json` sudah menunjuk ke folder `www/` (`"webDir": "www"`).

## 2. Edit `android/app/src/main/AndroidManifest.xml`

Tambahkan izin getar (untuk `navigator.vibrate`) tepat di dalam `<manifest>`:

```xml
<uses-permission android:name="android.permission.VIBRATE" />
```

Kunci layar ke mode potret: tambahkan atribut ini ke tag `<activity android:name=".MainActivity" ...>`:

```xml
android:screenOrientation="portrait"
```

Game ini tidak butuh internet. Izin `INTERNET` bawaan Capacitor boleh dibiarkan (dipakai WebView lokal), dan tidak ada data yang dikirim keluar.

## 3. Build & coba di HP

```bash
npm run cap:sync        # salin www/ ke proyek Android
npm run cap:open        # buka di Android Studio → Run ▶ ke HP (USB debugging aktif)
# atau langsung buat APK debug:
npm run apk             # hasil: android/app/build/outputs/apk/debug/app-debug.apk
```

## 4. Rilis ke Google Play

1. Di Android Studio: **Build → Generate Signed Bundle / APK → Android App Bundle**, lalu buat *keystore* baru. Simpan file keystore dan passwordnya baik-baik, karena wajib dipakai untuk setiap update.
2. Ganti `versionCode` dan `versionName` di `android/app/build.gradle` setiap rilis.
3. Ikon aplikasi: **klik kanan `res` → New → Image Asset**.
4. Unggah file `.aab` ke Google Play Console.

## 5. Iklan berhadiah (AdMob), opsional

Game sudah memanggil plugin AdMob secara otomatis jika terpasang. Langkahnya:

```bash
npm i @capacitor-community/admob
npx cap sync android
```

Tambahkan App ID AdMob di `AndroidManifest.xml`, di dalam `<application>`:

```xml
<meta-data
    android:name="com.google.android.gms.ads.APPLICATION_ID"
    android:value="ca-app-pub-3940256099942544~3347511713"/>
```

Nilai di atas adalah **App ID tes resmi Google**, sedangkan unit iklan tes ada di `ADS.rewardedAdUnitId` (`www/js/config.js`). Sebelum rilis:
1. Buat akun AdMob, lalu daftarkan aplikasi dan buat unit iklan **Rewarded**.
2. Ganti App ID di manifest dan `rewardedAdUnitId` di config dengan milikmu.
3. Di `www/js/ads.js`, ubah `initializeForTesting: true` menjadi `false`.
4. Cek nama method di dokumentasi versi plugin yang dipasang (`prepareRewardVideoAd` / `showRewardVideoAd`), karena bisa berbeda antar versi.
5. Play Console mewajibkan **Kebijakan Privasi** dan pengisian **Data safety** untuk aplikasi beriklan. Tandai juga "Berisi iklan".

## Catatan teknis

- Tombol **Back** Android membuka menu jeda (lewat plugin `@capacitor/app`).
- Saat aplikasi ke background (tombol Home / pindah aplikasi), game otomatis dijeda, audio dibisukan, render dihentikan, dan progres disimpan.
- Getar memakai plugin `@capacitor/haptics` jika terpasang, dan beralih ke `navigator.vibrate` jika tidak. Pemain bisa mematikannya di menu Jeda.
- Progres tersimpan di `localStorage` WebView dan tetap aman saat aplikasi ditutup. Data baru terhapus kalau aplikasi di-uninstall atau "Hapus data".
