# Warmindo Simulator 2.5D — v0.41.0

> v0.41.0 (11 efek visual): noise prosedural, bump, roughness, AO kontak, bayangan bulan, subsurface, pantulan datar, fresnel rim, kabut rendah, bloom, ACES. Bahan di `vfxmat.js`, pass layar di `vfx.js`. Hemat = mati semua; Sedang/Tinggi bertingkat; HP lambat melepas pantulan lalu bloom dulu. Banding: `window.__noVfx = 1`.
> v0.40.1: istilah "taruhan" di lomba warga diganti "lomba/juara" agar sesuai jawaban rating konten Play Console.
> v0.40.0 (persiapan Play Console): App ID & unit iklan berhadiah AdMob milik Fermi Mirza Studio, `ADS.testing: true` sampai rilis produksi; email kontak di `privacy.html`.

> v0.39.0 (suara asli, latar cabang, retensi): **23 rekaman suara** dalam satu paket `assets/audio/efek.json` (`scripts/pak-suara.py`; dibuat dengan ElevenLabs; bila gagal dimuat kembali ke nada sintetis). **Latar cabang 2–4** `kota_kampus|stasiun|kantor.jpg` (`BRANCH_BG` di `bg.js`). **Ekonomi** (`econ-sim.mjs` kini mencakup misi, beruntun, setoran, Tur): biaya kota 4 jt +35%, **Modal Cabang** (`buyModal`), target bintang 5 di Tur turun setelah hari ke-7. **Pengingat** `notif.js` (opt-in, maks 1/hari, 09–21). **Cadangan Google** `simpan.js` + `res/xml/cadangan*.xml` (hanya `CapacitorStorage.xml`). Tes: `tests/reg_v39.py`.

> v0.38.0 (rasa & suasana): **malam pertama** langsung memasak (1 ketukan; absen, koran & jalan-jalan mulai hari ke-2), tutorial 2 pelanggan tanpa bisa gagal, QRIS mulai malam ke-5, misi awal terpilih (`STARTER_QUESTS`). **Efek** `fx.js` (koin, bintang, konfeti), beruntun `COMBO`, papan target. **Event** `musim.js` (Tahun Baru, Imlek, Ramadan, Lebaran, 17-an: dekorasi, misi, tema). **Latar 6 kota** `assets/bg/kota_*.jpg` dari `scripts/render-kota.py` (Blender) + `post-latar.py`. Tes: `tests/reg_v38.py`.

> v0.37.0 (mudah dipakai & main jangka panjang): `menus.js` — menu awal 1 tombol besar + ubin, menu Jeda ringkas, satu layar **⚙️ Pengaturan**, Toko bertab + **Saran** (`goals.js`). HUD saldo tidak lagi tertutup. Isi baru: **🗺️ Tur Nusantara** (`tur.js`, 6 kota setelah tamat, berulang tanpa batas), **🏅 Jalur Juragan** gratis 28 hari + misi mingguan (`jalur.js`), **📥 Setoran cabang** saat game ditutup (`setoran.js`). Iklan (`ads.js`): 5 penempatan opsional, jatah harian `ADS.caps`, izin UMP sebelum iklan pertama, hadiah setelah iklan ditutup. Field save baru: `tour`, `jalur`, `setoranAt`. Tes: `tests/reg_v37.py`.

> v0.36.0 (persiapan rilis): halaman **🙏 Kredit & Lisensi** (menu awal & Jeda; paket mobil CC-BY 4.0 oleh zairiq-123 wajib dicantumkan). Ojol hijau → **ungu fiktif** (`tokoh/ojol.glb`, potret, gambar toko). Mode grafis **Hemat**: `assets/lite/*` (`scripts/aset-lite.py`), 30 fps, dipilih otomatis di HP RAM ≤2 GB, dan mutu turun sendiri bila tetap berat (`gfxmode.js`; pilihan pemain dihormati). Tes: `tests/reg_hemat_kredit.py`.

> v0.35.0 (QC dagang warung): gas habis maks 2×/malam & bobot tetap (dulu 5–6×, ±Rp110rb), regulator 3 putaran; pelanggan hari 1–7 sabar +20% & penalti hari mulai hari ke-8; ulasan ≥3★ tak menurunkan rating, pergi dari antrean = 2,5★; QRIS 20%→12%; meja kotor dilap sendiri setelah 10 dtk; aduk minuman 1 tap; Racik/Kompor otomatis lanjut ke Minum; balon pesanan tidak menumpuk + bar sabar lebih tebal + kedip merah; tombol konteks (online/bersihkan) jadi chip; panel dapur ringkas di kanan bawah + panci beranimasi; koran pagi 3 berita + "Selengkapnya". Bot QC: `/home/claude/qcwarung` (lihat tests/README bila dipindah).

> v0.34.0: Visual 10 minigame dirombak. Sprite HD dirender dari model 3D (Blender Workbench, `assets/mg/spr/*.webp`): Pak Mirza 5 pose senam & duduk mancing, kiper Bang Sueb, Bang Kumis (Pak Bejo bersarung tinju) 5 pose, skuter HD untuk cuci motor. Latar sibuk dilembutkan (`drawBgSoft`), ikon jadi stiker (`sticker`), telur/keranjang/mangga/layangan/sarung tinju/timbangan/noda digambar ulang, gawang 3D + penanda bidikan penalti, pohon mangga dilukis ulang. Hadiah: cuci 20rb→12rb, penalti 3rb→5rb/gol, layangan 5rb→8rb, ikan +55–75%, tunggu umpan 1,4–4→0,9–2,5 dtk. Tes: `tests/reg_minigame_visual.py`.

> v0.33.3: Semua mobil lalu lintas pakai paket "24 urban cars" (`assets/mobil_hd.glb`, 19 model dipakai; jenazah/klasik/Porsche/limusin dibuang), pikap → van Transit, angkot 100% HD. Semua motor (lalu lintas, parkir di pangkalan & warung, motor sewaan) pakai skuter HD dengan warna bodi beragam (`vehicleHD(..., tint)`). Kendaraan HD dimuat bersama aset utama saat boot.

> v0.33.2: Kasur kamar kos dipanjangkan 20% & posisi bangun tidur dimulai dari ujung kaki kasur (kepala tak lagi tembus tembok). Lalu lintas 18 → 11 kendaraan. Papan nama lokasi diperkecil (Ojek/Kamling 1.7, lainnya 2.0).

> v0.33.1: Lalu lintas tidak lagi saling tembus (`gapAhead` menghitung kendaraan yang sudah tumpang; angkot ngetem cek lajur pinggir & tunggu lajur tengah kosong; respawn cek semua lajur searah). Kendaraan awal diganti ke HD begitu model HD selesai dimuat (`Traffic.rebuildModels`). Lab Simulasi Lalu Lintas: tekan F9 di PC (`js/simlab.js`).

> v0.33: Gerobak HD (`assets/gerobak_hd.glb`, Tencent AI → Blender ±40 rb segitiga) menggantikan gerobak lama untuk tema Klasik (tema Cyberpunk/Sultan tetap gerobak lama yang bisa diwarnai) — `world.setCartHD()` dipanggil `skins.js`. Kendaraan HD (`assets/kendaraan_hd.glb`: angkot, bajaj, becak, mobil, van, motor) dipilih dari sheet Tencent (potongan yang utuh saja), depan = +X, diskalakan ke panjang model lama; peluang pakai HD di `traffic.js` (HD_PICK). Tes: `tests/reg_gerobak_kendaraan_hd.py`.

> v0.32: +3 tokoh HD (sari=Mbak Sari langganan, kritikus=Kritikus Kuliner, pak_bejo=bapak di pos kamling). Render 3D dijeda selama minigame 2D (#mg) tampil — timer minigame tidak melambat di HP lemah, hemat baterai.

> v0.31: 6 tokoh HD dari Tencent AI (`assets/tokoh/*.glb`, ±7 rb segitiga, tekstur 1024) dipasang ke kerangka & 14 animasi `karakter.glb` lewat `scripts/tokoh-hd-rig.py` (bpy: ambil figur hadap-depan, rampingkan, luruskan lengan pose-A, pindahkan sendi, bobot kulit). `look.hd` di `characters3d.js` memilih model HD (tokoh lama dipakai dulu lalu diganti otomatis). Pemetaan: pak_mirza=tokoh utama, gojek=Bang Jago + separuh ojol, dek_yusuf_pelayan=Mas Pelayan, nenek_karsiyem=Nenek, mbok_sarti=pedagang pasar, bang_sueb=tukang parkir baru. Tes: `tests/reg_tokoh_hd.py`.

> v0.30: tekstur dunia Gemini (`assets/tex/*.jpg`, 512 px) dipasang via shader triplanar di `painterly.js` (`material.userData.tri`), aturan per nama material di `js/worldtex.js`; ruko biru-gelap → pastel. Ikon adaptif baru (latar gambar `ic_launcher_background`), splash & ilustrasi zona baru, aset Play Store di `store/` (5 screenshot berbingkai berisi tangkapan game). Render latar siang Blender (`WarmindoAssets/latar_siang/`, `scripts/post-siang.py`) disimpan sebagai cadangan, belum dipasang. Tes: `tests/reg_worldtex.py`.

> v0.29: aset HD batch 2 — `assets/ui/ic_*.png` (ikon HUD, tombol aksi, bahan & minuman; `js/icons.js` memetakan id → gambar, emoji jadi cadangan), 10/10 resep bergambar, potret pembicara di dialog (`porFor`), logo menu, kertas koran & latar cerita, latar minigame HD `assets/mg/*.jpg` (petik mangga tetap vektor), ilustrasi zona `assets/zones/*.jpg` di Peta Kampung + kartu judul saat pindah. Toast kini bisa HTML (`kind` berisi `html`). Tes: `tests/reg_aset_b2.py`.

> v0.28: aset HD dari Gemini di `www/assets/ui/` — atlas emosi 5×4 @128px (`emote_atlas.png`, fallback vektor; jenis baru think/heart/broken/sleep/alert/music/biasa), UI kit (panel, pita judul, tombol merah/krem via `border-image`), potret (rival, Pak RT, kritikus, pelatih tinju, kucing, Mbak Koki), ikon resep (geprek, mercon, keju lumer), latar boot, ikon launcher + splash WebP; aset Play Store di `store/`. Tes: `tests/reg_aset_hd.py`.

> v0.27: kamera sedikit zoom out (malam viewH 10.2 / siang zoom 1.05; latar lukisan dirender ulang 26×21 unit, 2816×2274), semua popup/HUD/tulisan papan area lebih kecil (PC & HP landscape), ⚖️ minigame **Timbangan Pas** di pasar (upah + diskon belanja 10% hari itu), 🪑 **nongkrong** di pangkalan ojek & 🛖 **pos kamling** (duduk, waktu ×cepat, tenaga pulih, gosip/kabar; `SIT_SPOTS` di config). Tes: `tests/reg_nongkrong.py`.

> v0.26: **visual bergaya lukisan**. (1) Latar malam pra-render: `www/js/bg.js` + `www/assets/bg/latar_malam.jpg` (Blender Cycles + Kuwahara + Freestyle + dekor pot & lampu hias; sumber `WarmindoAssets/latar/warung_malam.blend`). Objek latar asli (userData.bg, ditandai `tagBg`) dipindah ke layer tersembunyi; bentuknya digabung jadi 1 proxy depth-only. Objek realtime (`userData.rt`: gerobak, meja, kursi) + karakter/kendaraan tetap 3D. Otomatis kembali ke 3D di layar super lebar atau saat jelajah siang. Ekspor ulang adegan: `scripts/export-latar.py, scripts/post-latar.py` (Playwright + GLTFExporter). (2) `www/js/painterly.js`: shader Lambert global — sapuan kuas ruang-dunia + tinta tepi + AO vertex. `properti.glb` kini berisi AO hasil bake Blender (`blend/properti_lukis.blend`; `properti.blend` asli tidak diubah). Tes: `tests/reg_latar.py`.

> v0.25: **pedagang kaki lima** di sekitar warung saat malam (`www/js/vendors.js`): nasi goreng, sate madura, pecel lele, martabak, angkringan + pembeli nongkrong, tukang bakso keliling ("ting-ting"). Tanpa PointLight, badan gerobak di-merge, animasi latar ~30 fps; mode grafis Rendah = versi ringan. Disembunyikan saat jelajah siang. Gerobak Mas Bro juga tanpa PointLight.

> v0.24: **biar nggak bosan** — `www/js/juragan.js`: 🏷️ atur harga 5 tingkat + menu andalan; 👥 3 pelanggan langganan bercerita (5 bab, mulai bab 2 cuma bilang "yang biasa", perk permanen saat tamat); 🏪 Warung Mas Bro (saingan 3 malam tiap 10 hari, menang dengan 12 pelanggan ⭐5); 🎆 event musiman ikut tanggal HP (tahun baru, Ramadan, 17-an, musim hujan); 🎓 skill juragan (XP → 4 skill × 3 level); 5 resep rahasia baru. v0.23: tombol 🔒 tutup sementara / selesai jualan. Tes: `tests/reg_juragan.py`, `tests/reg_tutup.py`.

> v0.22: minigame baru **🎣 Mancing** (empang Pak Haji dekat pangkalan ojek: lempar–sangkut–tarik dengan meter tegangan senar; lele/nila/mas/gurame/sepatu bot) & **🥭 Petik Mangga** (pohon di halaman kos: galah ke mangga matang, hindari mentah/busuk & sarang tawon). **🐔 Tangkap Ayam** kini bisa diulang. Tes: `tests/qa_mancing_mangga.py`.

> v0.21: **🥊 Tinju Kampung** di sasana ujung timur taman (minigame tanding kartun: hindar arah berlawanan saat lawan ancang-ancang, tahan, pukul saat lawan pusing; tanpa darah) & **🛵 Sewa Motor** di pangkalan (Rp6.000, 90 dtk keliling bebas lintas area, turun kapan saja). Sengaja tanpa fitur memukul warga/merebut kendaraan agar tetap rating **Semua Umur**. v0.20.1–0.20.2: Senam lebih santai & tokoh vektor tajam, tokoh utama orisinal bergaya anime (rambut `hair_hero`), animasi **lari** (otomatis setelah 1,1 dtk jalan, Shift di PC, bisa dimatikan di menu Jeda), papan area lebih kecil.

> v0.20: **💾 Cadangan progres** (menu awal & Jeda → salin kode `WSIM1.…`, tempel di HP baru; `backup.js`). **Musik suasana**: pasar (koplo + suling), hujan, jam sibuk (≥5 pelanggan menunggu), minigame (chiptune + kendang) — `/music/compose.py`, berpindah otomatis lewat `game.musicScene()`. **Analitik** (`analytics.js`): kejadian `session_start, day_start, shift_end, minigame_end, zone_enter, hit, branch_open, ending` disimpan lokal & ikut di laporan 🐞; terkirim ke Firebase hanya bila plugin dipasang (lihat bawah). **Keseimbangan**: minimal 7 hari di tiap lokasi sebelum ekspansi & 5 hari sebelum tamat (pemain jago tamat ±hari 27, rata-rata ±30), syarat omzet turun 2%/hari setelah 10 hari tertahan (maks 20%) untuk pemain santai — `node scripts/econ-sim.mjs`.
>
> **Analitik Firebase (opsional):** buat proyek di console.firebase.google.com → tambah aplikasi Android `id.warmindo.simulator` → unduh `google-services.json` ke `android/app/` → `npm i @capacitor-firebase/analytics firebase && npx cap sync android`. `track()` otomatis ikut mengirim. **Wajib** perbarui `privacy.html` (bagian data) & formulir *Data safety* (App interactions / Analytics) sebelum rilis.

> v0.19.1–0.19.6: model 3D kini termuat di versi web (GLB dirakit di memori; halaman artifact memblokir fetch data:), gerak karakter halus (percepatan, arah hadap dari input, langkah sesuai kecepatan, kamera halus), Senam Pagi jadi game ritme (tempo naik, FEVER), **kota dipecah per area** (`ZONES` di config; jalan ke ujung = pindah area, tombol 🗺️ Peta / tombol M), minigame **bisa diulang** (hadiah 100/50/30/20%, bonus pelanggan hanya main pertama), Esc/Back hanya memilih tombol aman, tabrakan saat ngojek (jatuh, order batal, ganti spion), kotak menu lebih ringkas, latar bergambar untuk semua minigame, tips sekali tampil untuk fitur baru. **Gerbang QA:** `npm run qa` (`tests/run-qa.sh`) memainkan semua minigame & kegiatan lewat alur pemain + regresi; `npm run release` otomatis menjalankannya dulu.

> v0.19: **Konten tengah & akhir game.** *Tombol Back/Esc* kini selalu bekerja: tutup minigame → tutup pop-up (tombol Kembali/Tutup/Oke) → tutup panel dapur → menu Jeda → konfirmasi keluar di menu awal. *⭐ Naik Kelas* (Toko, tidak hilang saat buka cabang): Gerobak Stainless / Kaca Premium / Kios Modern (harga jual +10/20/35%, tampak di gerobak), Kipas Dinding Ganda, Papan Neon (+15% pelanggan), Speaker Dangdut (+20% tip), Freezer (sayur tak layu); sebagian butuh cabang tertentu. *Ciri tiap cabang:* Kampus lebih banyak mahasiswa, Stasiun punya 🚆 Penumpang Kereta Terakhir, Perkantoran punya 💼 Karyawan Lembur. *Event mingguan* (hari 6, 13, 20, …): Malam Minggu, Tanggal Gajian, Pasar Malam, Festival Kuliner (`weekly.js`). *Tamat 👑 Juragan Warmindo* saat omzet Rp6 jt di cabang terakhir → layar statistik perjalanan + 20 token, lalu *Mode Juragan* dengan Tantangan Harian beruntun (`ending.js`). Syarat cabang kini +80% per cabang. *Minigame:* latar bergambar (kamar, pasar), partikel saat berhasil, bip hitung mundur, jingle hasil.

> v0.18: **Perbaikan hasil QC.** *Performa:* geometri statis kota digabung per petak 18 m (draw call ±40% lebih sedikit), culling karakter dengan bola batas tetap, bayangan siang hanya untuk objek dekat, model manusia didesimasi (3,6k segitiga). *Rilis:* kunci tanda tangan (`release/`, **cadangkan!**), `npm run release` (sync → minify terser → AAB + APK rilis), kebijakan privasi (`www/privacy.html`, tautan di menu awal), log error lokal + menu 🐞 Laporkan Masalah, `APP_VERSION`. *Audio:* musik prosedural siang/malam + ambience kota (`assets/audio/*.ogg`, sakelar Musik di menu Jeda), klakson/“ting”/tabrakan. *Visual:* zoom kamera jelajah 1,25×, tekstur aspal/ubin/langit/spanduk. *UI/onboarding:* fitur malam dibuka bertahap (`UNLOCK`: kejadian hari 2, online hari 3, bon hari 4, razia hari 5) dengan berita pengumuman, antrean toast, font min 12 px, tombol ⌨️ Spasi/E/Enter. *Animasi:* 4 aksi baru (carry, ride, talk, look) — pelayan membawa nampan, ojek naik motor, NPC mengobrol/menoleh. *Ekonomi (hasil simulasi 30 hari, `node scripts/econ-sim.mjs`):* syarat cabang 3,2 jt lalu +60% per cabang, harga upgrade besar ±40% lebih mahal → pemain rata-rata buka cabang hari ±10/18/28; menu Jeda → **📊 Statistik** (7 hari terakhir, disimpan lokal). *Kode:* aktivitas jelajah dipindah ke `explore-activities.js`.

> v0.17: **Karakter berproporsi manusia.** Model chibi diganti tubuh semi-realistis ±7 kepala (karakter.blend; cadangan chibi: `blend/karakter_chibi_backup.blend`): badan/kaki/lengan menyambung mulus (loft), lutut & siku, tangan + jempol, sepatu bersol, leher, rahang, hidung, telinga, mata berputih, alis. Rig, nama tulang, 9 animasi & 25 aksesori sama (rambut, hijab, helm ojol, peci, topi, baret, tudung, bandana, kacamata, kumis, mulut/alis ekspresi, tas, handuk, celemek, kamera, HP, buku, laptop, gitar) → kode game tetap kompatibel; animasi duduk/makan pinggul diturunkan 0,36 agar pas di kursi. `MODEL_SCALE` 1.08. Perbaikan landscape: kartu event & tombol konteks tidak lagi menyempitkan nampan.

> v0.16: **Visual HD.** Semua aset properti di Blender diberi bevel membulat (2 segmen untuk gerobak/kendaraan/perabot, 1 segmen untuk bangunan & ornamen jauh) + smooth-by-angle & harden normals (cadangan low-poly: `blend/properti_lowpoly_backup.blend`). Material tidak lagi flat-shading. Renderer: MSAA selalu aktif, bayangan lembut (PCFSoft, peta 2048 di mode Tinggi), kompilasi shader di latar belakang saat siang↔malam. Menu Jeda → **🎨 Grafis: Rendah / Sedang / Tinggi (HD)** (disimpan; default Tinggi untuk HP kuat). Perbaikan: keluar kamar selalu menghentikan animasi bangun.

> v0.15: **Landscape & minigame bermekanik beragam.** APK Android kini terkunci horizontal (`sensorLandscape`); UI landscape: HUD ringkas, nampan + tombol aksi satu baris, panel dapur jadi panel samping kanan (warung tetap terlihat), modal lebar dengan tombol berdampingan, kamera lebih lega. Minigame layar penuh di `minigames.js` (canvas, sentuh/mouse/keyboard, hitung mundur 3-2-1): 🤸 Senam Pagi = **swipe** berirama · 🧹 Rapikan Kamar (baru) = **seret & lepas** · 🥚 Tangkap Telur (baru, pasar) = **gerakkan keranjang** · 🧽 Cuci Motor = **ganti alat** semprot→sabun→lap · ⚽ Penalti = **tarik-lepas** ala ketapel · 🪁 Adu Layangan = **kemudikan** & sambar tali lawan · 🤝 Tawar di pasar/grosir = **negosiasi** (slider diskon, penjual menawar balik, kesabaran 3×). Perbaikan: kamera kembali ke warung saat malam walau sore hari pemain sedang jauh.

> v0.14: **Bangun di kamar kos & minigame di tiap lokasi.** Setiap pagi (termasuk hari pertama) karakter bangun di 🛏️ kamar kos (interior baru, `kamar.js`: kasur, lemari, meja belajar, dispenser galon, jemuran, poster, karpet), lalu keluar ke kota. Hari pertama dipandu tanda kuning: keluar kamar → jalan ke warung → buka (tutorial malam). Di warung kini ada pilihan **Buka** atau **Tutup (libur)**. Minigame baru (sekali per hari, angka di `ACTIVITY`): 🤸 Senam Pagi (ritme, +⚡) · 💧 minum & 📱 cek HP di kamar · 🐔 Tangkap Ayam Lepas di pasar (kejar di peta 3D, hadiah uang + telur) · 🧽 Cuci Motor di pangkalan ojek (gosok lumpur) · 👵 Bantu Nenek Nyebrang di depan warung (kawal lewat lalu-lintas; ketabrak = gagal) · 🪁 Adu Layangan di taman (tahan/lepas) · 🍜 beli Bakso Keliling (+⚡) saat gerobak lewat. Kode minigame layar di `minigames.js`. Aset Blender baru: lemari, meja_belajar, dispenser, jemuran, pintu, jendela, ayam.

> v0.13.1: **Bisa ketabrak.** Menyelonong ke jalan tepat di depan kendaraan yang melaju → karakter terpental, terbaring pusing (💫) ±2 detik, lalu bangun lagi (−5 ⚡). Kendaraan berhenti & membunyikan klakson. Berdiri lama di jalan tetap aman (sopir sempat melihat & mengerem). Tidak berlaku saat narik ojek.

> v0.13: **Kota hidup & khas Indonesia.** Aset Blender baru (properti.glb): mobil, angkot, pickup sayur, bajaj, sepeda onthel, becak, gerobak bakso, tiang listrik (+trafo) dengan kabel kusut, spanduk kampung, bendera merah putih, umbul-umbul, pos ronda, pot bunga, parabola, bak sampah. Lalu-lintas lajur kiri (`traffic.js`): kendaraan berpengendara, motor menyalip, rem untuk kendaraan di depan & pemain (+klakson), pelan di polisi tidur, angkot ngetem di depan pasar, tukang bakso "ting-ting", pejalan kaki di trotoar seberang; juga lewat saat malam dengan sorot lampu. Visual: bayangan matahari asli saat siang (shadow map mengikuti pemain), langit gradasi, aspal bertambal/retak, ubin berlumut, zebra cross, selokan, variasi tubuh karakter (gemuk/kurus/tinggi/anak) & warga lansia. Kendaraan dipanggang jadi mesh berwarna vertex (`bakedModel`, props3d.js) supaya draw call kecil. `window.__noTraffic = 1` mematikan lalu-lintas.

> v0.12.1: kontrol jalan tanpa lingkaran joystick (geser di mana saja di layar); perbaikan: buka cabang dari Toko saat siang kini menutup mode jelajah dengan benar.

> v0.12: **Jelajah kota siang hari.** Karakter utama bebas bergerak (joystick virtual kiri bawah, tombol aksi kanan bawah; WASD/panah di PC). Siang 06.00–17.30 (6 menit nyata), lalu pilih buka warung atau libur. Lokasi: 🧺 Pasar (5 lapak, lebih murah, tawar sekali per lapak), 🛵 Pangkalan Ojek (narik ojek antar penumpang + gosip cuaca/kritikus/nobar malam ini), 🏠 Kos (tidur siang/sampai sore), ⚽ Taman (adu penalti & bagi brosur → pelanggan malam ini +maks 30%). ⚡ Tenaga 100/hari. Grosir pesan-antar di layar koran kini kena ongkir +12%. Kode: `explore.js`, `town.js`, `joystick.js`; angka di `DAY`, `TOWN`, `ACTIVITY` (config.js). Aktif setelah tutorial; `window.__noExplore = 1` mematikan (tes otomatis).

> v0.11: **Aset 3D baru dari Blender** (low-poly chibi). `assets/karakter.glb`: 1 model + rig + 9 animasi (idle, walk, sit, eat, cook, angry, happy, play, wave) + 26 aksesori; warna per karakter lewat palet 16×1 (1 material/karakter). `assets/properti.glb`: gerobak, meja, kursi, stasiun racik/minum, kompor, tabung gas, krat, tong, motor, ruko 2 & 3 lantai, lampu jalan, pohon, kipas, TV, meja kecil. Kode: `characters3d.js`, `props3d.js`; jika gagal dimuat otomatis kembali ke grafis lama. Sumber Blender ada di `Desktop/WarmindoAssets/blend/` (karakter.blend, properti.blend). Loader: `js/vendor/addons/` (GLTFLoader, SkeletonUtils, BufferGeometryUtils dari three r169, MIT).

> v0.10: **Pegawai sejak awal**: Abang Asisten (Rp30rb, gaji 15rb/hari: meja + minuman), Mbak Koki (Rp50rb, gaji 30rb: rebus + racik otomatis, 85% Al Dente, balon ✅ saat siap), Mas Pelayan (Rp100rb, gaji 35rb, butuh Koki: antar masakan + minuman ke meja). Camilan & pesanan online tetap dikerjakan pemain. Kode: `staff.js` (Assistant, Cook, Waiter), `Game.serveTray()`.

> v0.9.2: bar rebus mie lebih cepat (3,3 detik, zona hijau tetap lebar), roti bakar & pisang goreng juga lebih cepat.

> v0.9.1: perbaikan balon pesanan pelanggan yang hampir marah tidak bisa ditap (bentrok nama animasi CSS `shake`).

> v0.8.1: tempo lebih santai (shift 7 menit, pelanggan lebih jarang & lebih sabar), zona Al Dente lebih lebar, aduk saset 2×, tombol "⚡ Racik Sesuai Pesanan".

Game simulasi warmindo malam hari (HTML5 + Three.js), mobile-first, **100% offline**, siap dibungkus Capacitor untuk Google Play.

## Struktur folder

```
warmindo-sim/
├─ www/                         ← folder web yang dibungkus Capacitor (webDir)
│  ├─ index.html
│  ├─ css/style.css
│  ├─ fonts/                    ← Baloo 2 (woff2, lisensi SIL OFL)
│  ├─ js/
│  │  ├─ main.js                ← titik masuk (type="module")
│  │  ├─ game.js … (24 modul)   ← lihat tabel di bawah
│  │  └─ vendor/three.module.min.js
│  └─ licenses/                 ← lisensi Three.js (MIT) & Baloo 2 (OFL)
├─ android-setup/ANDROID.md     ← langkah build APK/AAB
├─ capacitor.config.json        ← webDir: "www"
├─ package.json                 ← skrip serve / cap / apk
└─ build.mjs                    ← opsional: gabung jadi 1 file HTML
```

## File eksternal lokal (sudah disertakan di zip)

Semua dependensi pihak ketiga **sudah ada di folder `www/`**, jadi tidak ada lagi yang perlu diunduh. Kalau ingin mengunduh ulang sendiri:

| File | Versi | Sumber unduhan | Simpan ke |
|---|---|---|---|
| `three.module.min.js` | Three.js r169 (0.169.0) | `https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.min.js` | `www/js/vendor/` |
| `baloo-2-latin-500-normal.woff2` | @fontsource/baloo-2 5.3.0 | `https://cdn.jsdelivr.net/npm/@fontsource/baloo-2@5.3.0/files/baloo-2-latin-500-normal.woff2` | `www/fonts/` |
| `baloo-2-latin-700-normal.woff2` | 〃 | `…/files/baloo-2-latin-700-normal.woff2` | `www/fonts/` |
| `baloo-2-latin-800-normal.woff2` | 〃 | `…/files/baloo-2-latin-800-normal.woff2` | `www/fonts/` |

> Catatan: sejak r160, Three.js **tidak lagi menyediakan `three.min.js`** (versi UMD/global). Yang tersedia adalah versi ES module `three.module.min.js`, sehingga dimuat lewat *import map*.

Tag yang dipakai di `www/index.html`:

```html
<link rel="stylesheet" href="css/style.css">

<script type="importmap">
{ "imports": { "three": "./js/vendor/three.module.min.js" } }
</script>

<script type="module" src="js/main.js"></script>
```

Font dimuat dari `css/style.css` lewat `@font-face { src: url(../fonts/…woff2) }`. Ikon memakai emoji sistem, tekstur dibuat dengan Canvas, dan suara dengan Web Audio API. Tidak ada gambar atau audio eksternal.

## Menjalankan di PC

ES module tidak bisa dibuka lewat `file://`, jadi jalankan server lokal:

```bash
npm install
npm run serve          # buka http://localhost:8080
```

Opsional: `npm run bundle` membuat `dist/warmindo-single.html`, yaitu satu file berisi semua kode dan font, praktis untuk dibagikan.

## Build Android

Lihat **`android-setup/ANDROID.md`**. Ringkasnya:

```bash
npm run cap:install && npm run cap:add   # sekali saja
npm run apk                              # APK debug
```

## Modul (www/js/)

| File | Isi |
|---|---|
| config.js | Semua angka tuning: menu, harga, timing, cuaca, nobar, **PERF** (batas fps & pixel ratio) |
| main.js | Titik masuk, pasang polish sentuh, sembunyikan layar muat |
| game.js | Orkestrator: renderer, kamera isometrik, loop (cap 60 fps, kualitas adaptif), input, lifecycle |
| world.js | Lingkungan 3D low-poly + **static batching** & cache geometri/material |
| props.js | **Object pool** mangkuk & gelas (material bersih/kotor dipakai bersama) |
| haptics.js | Getar (Capacitor Haptics / `navigator.vibrate`), efek pantul tombol, kunci zoom/pull-to-refresh |
| characters.js | Karakter 2D billboard (canvas) + `reset()` untuk pooling |
| customers.js | State machine pelanggan + **pool karakter**, cache meja kotor |
| orders.js | Pesanan, harga, penilaian nampan |
| kitchen.js | Kompor 1–3 tungku, Racik, Minum, Racik Campuran |
| economy.js | Saldo, rating, upgrade, resep, gelar, statistik seumur hidup, simpan/muat |
| clock.js | Jam shift 18.00–03.00 |
| facilities.js | Objek 3D upgrade (di-batch per grup) |
| weather.js | Cuaca + hujan 3D (satu buffer, jumlah tetes adaptif) |
| staff.js | Abang Asisten |
| cat.js | Kucing oren |
| nobar.js | Nobar Timnas |
| recipes.js | Resep rahasia, harga cabai |
| achievements.js | 15 gelar |
| events.js | Gas habis, pengamen (sprite dipakai ulang), VIRAL |
| qris.js | Cek bukti QRIS |
| audio.js | Web Audio (+ suspend/resume saat background) |
| particles.js | Uap panci (pool sprite) |
| textures.js | Tekstur prosedural + **atlas** ikon emosi & fasad gedung |
| ui.js | HUD (tulis DOM hanya saat berubah), balon, **pool floating text**, bar aksi jempol, panel misi |
| tutorial.js | **Tahap 7:** onboarding hari ke-1 dengan tangan penunjuk (polling kondisi game, tanpa menyisipkan kode ke modul lain) |
| quests.js | **Tahap 7:** 3 misi harian acak, progres via `track(event)`, klaim hadiah |
| branches.js | **Tahap 7:** ekspansi cabang (prestige): reset uang & kompor, bonus harga +30%/cabang, tema malam |
| ads.js | **Tahap 7:** `showRewardedAd(onSuccess)`. Memakai AdMob Capacitor jika terpasang, kalau tidak tampil simulasi 3 detik |
| login.js | **Tahap 8:** Absen Harian Juragan, kalender 30 hari (`new Date().toDateString()`), tidak harus beruntun |
| gacha.js | **Tahap 8:** mesin kapsul + Album Nostalgia 12 item, bonus pasif permanen (`bonuses()`) |
| critic.js | **Tahap 8:** boss Kritikus Kuliner Galak tiap hari ke-7, 2 pesanan berurutan wajib Al Dente → Plakat + Warung Viral 2 hari |
| skins.js | **Tahap 8:** Tema Warung (Klasik / Cyberpunk Tongkrongan / Sultan Emas): ganti material, lampu, dan spanduk secara langsung |
| stock.js | **v0.9:** stok bahan, Belanja ke Grosir (harga harian, tawar-menawar), beli eceran saat habis, sayur layu |
| online.js | **v0.9:** pesanan ojol online: notifikasi HP, terima, bungkus, driver menunggu, batas waktu |
| night.js | **v0.9:** Buku Bon (ngutang), mati lampu (lilin/genset), razia trotoar |

## Variasi gameplay (v0.9)

- **Grosir & stok:** tiap pagi belanja per pak (lebih murah) + mini-game 🤝 Tawar. Memasak memakai stok; stok habis = eceran +60%. Sayur layu separuh tiap malam.
- **Pesanan online:** mulai setelah tutorial. Terima lewat tombol hijau, masak, Sajikan = dibungkus (styrofoam Rp1.000, potongan aplikasi 10%). Batas 80 detik.
- **Camilan:** beli Panggangan Roti (Roti Bakar: balik 2 sisi) / Wajan (Pisang Goreng: goreng + tiriskan) di Toko. Tombol Camilan muncul di bar bawah.
- **Kejadian malam:** ngutang (catat bon / tolak), mati lampu (lilin Rp2.000 atau Genset Mini dari Toko), razia trotoar mulai hari ke-2 (rapikan 7 barang atau denda Rp25.000).
- Angka di `SNACKS`, `SNACK_COOK`, `STOCK`, `ONLINE`, `NIGHT` pada `config.js`.

## Meta-game (Tahap 8)

- **Absen:** hadiah hari 1–6 berupa uang + token 🎟️; tiap hari ke-7 dekorasi (lampu hias, tanaman, radio, umbul-umbul); hari ke-30 tema Sultan Emas gratis.
- **Gacha:** 1 token per putaran. Token dari absen dan klaim Misi Harian (+1). Item dobel ditukar uang. Peluang: Biasa 10 · Langka 5 · Legendaris 2.
- **Kritikus:** datang 19.30 di hari ke-7, 14, 21, dst. Kesabaran ketat. Gagal: rating −0.35. Berhasil: bayaran 2,5×, Plakat di gerobak, pelanggan +60% selama 2 hari.
- **Tema:** tab "Tema Warung" di Toko. Semua angka ada di `LOGIN_REWARDS`, `COLLECTION`, `CRITIC`, `SKINS` pada `config.js`.

## Monetisasi (iklan berhadiah)

Semua hadiah lewat satu pintu, yaitu `showRewardedAd(onSuccess, { reason })` di `www/js/ads.js`. Dua titik pemasangan:
1. **Laporan Keuangan Harian:** "📺 Gandakan Keuntungan 2×". Muncul jika untung, sekali per laporan.
2. **Saldo menipis** (< Rp10.000): "📺 Modal Darurat +Rp25.000" di bar aksi jempol, maksimal 2× per hari.

Tanpa plugin AdMob, yang tampil adalah iklan simulasi. Untuk iklan sungguhan, lihat bagian AdMob di `android-setup/ANDROID.md`. Semua angka ada di `ADS` pada `config.js`.

## Debug

- `window.__game.timeScale = 4` mempercepat waktu game.
- `window.__game.fps` menampilkan fps rata-rata.
- `window.__game.renderer.info.render.calls` menampilkan jumlah draw call.
- `window.__game.econ.branchOmzet = 2500000` langsung memenuhi syarat buka cabang.
- `localStorage.clear()` lalu muat ulang untuk mencoba tutorial lagi.
- `window.__noLogin = 1` (sebelum game dimuat) melewati modal absen, dipakai tes otomatis.

## Simpan otomatis

Kunci `localStorage`: `warmindo-sim-save-v1` (progres, format v6: termasuk stok bahan, buku bon, token, koleksi, absen, plakat, dekorasi, tema) dan `warmindo-settings-v1` (getar).

Progres disimpan pada saat-saat berikut:
- tiap 15 detik selama shift,
- saat jeda atau aplikasi masuk background,
- setelah membeli upgrade,
- saat laporan harian muncul.

Kalau aplikasi ditutup di tengah shift, hari itu diulang dari jam 18.00 dengan saldo terakhir.
