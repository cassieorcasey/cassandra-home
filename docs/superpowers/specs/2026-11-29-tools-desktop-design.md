# Tools Desktop: Design

Tanggal: 2026-11-29 · Status: disetujui (2026-11-29)

## Maksud

Pengguna ingin pintu masuk kedua di Home menuju halaman baru yang khusus memajang project-project
buatannya sendiri (mulai dari LocalKey). Halaman itu meniru desktop cutefish.my.id: wallpaper
penuh, jam besar yang berjalan sesuai waktu sekarang, dan folder **Projects**. Isi project (katalog,
detail, README) dibangun **di halaman itu sendiri**, bukan membuka situs lain.

Referensi yang dicoba langsung di browser (2026-11-29):
- `cutefish.my.id`: di bawah "What are you looking here?" ada tab pil **CutefishOS** | **cutefishaep**.
  Memencet *cutefishaep* membuka dialog "lemme redirect you to my desktop" dengan garis
  bergelombang yang terisi plus hitung mundur 5 dtk, tombol langsung, dan "Not Now". Setelah itu
  pindah ke `/home`.
- `cutefish.my.id/home`: teks kecil "My time right now:", jam besar (Unbounded, angka tabular),
  tanggal + WIB (klik → WITA/WIT), grid folder, wallpaper bukit + matahari.
- Folder *Projects* → panel di tengah layar: kolom cari, kartu unggulan yang bisa digeser, daftar
  project. Pilih satu → detail: ← Back, ikon, nama, versi, jumlah file, format, tab platform
  (Web/Windows/Android), Download, README lengkap.

## Keputusan pengguna

- Pintu masuk = tab pil seperti *cutefishaep* di halaman depan cutefish.
- Isi desktop: **satu folder "Projects"** (pilihan A), bukan ikon per project.
- Project awal: **LocalKey** saja.
- Tampilan desktop mengikuti cutefish, termasuk jam real-time.

## Tujuan

1. Di Home, di bawah "Which app are you opening today?", muncul dua tab pil **Apps** | **Tools**.
   Apps aktif = tampilan sekarang, tidak berubah.
2. Memencet **Tools** membuka dialog pengalihan (gaya cutefish, teks Cassandra) yang menghitung
   mundur 3 dtk, lalu membuka halaman Tools. Ada tombol "Buka sekarang" dan "Nanti saja".
3. Halaman Tools punya alamat sendiri: `/cassandra-home/tools/`.
4. Desktop Tools: jam real-time, folder Projects, tombol kembali ke Home.
5. Folder Projects → panel katalog → detail LocalKey dengan README yang dirender.

## Bukan tujuan

- Folder selain Projects, dock bawah, ikon media sosial cutefish.
- Membuka project sebagai jendela multitask (Stage/Multitask Bar tidak dipakai di halaman Tools).
- Project selain LocalKey (strukturnya siap, isinya menyusul).
- Mengubah warna, teks, atau perilaku Home yang sudah ada, selain menambah tab pil.

## Anti-tujuan

- Menyalin aset, ikon, atau teks cutefish apa adanya. Bentuk dan alurnya ditiru, isinya milik Cassandra.
- Halaman Tools yang ikut memuat window manager dan iframe kelima app.
- Jam yang melompat-lompat lebarnya setiap menit berganti.

## Pendekatan (cara membangun halaman baru)

- **A. Halaman HTML kedua di Vite (multi-page, dipilih).** `tools/index.html` + `src/tools/main.tsx`.
  GitHub Pages melayani `/cassandra-home/tools/` tanpa trik routing. Bundel terpisah, jadi halaman
  Tools tidak memuat App.tsx. Ikon, font, token warna, `AppTile` dan `Squiggle` tetap dipakai ulang.
- B. View di dalam App yang sama + `history.pushState`. Satu bundel, tapi membuka `/tools/` langsung
  butuh `404.html` hack di GitHub Pages, dan App.tsx makin gemuk.
- C. Repo/situs terpisah. Paling bebas, tapi token dan komponen harus disalin dan cepat berbeda.

Saya memilih A karena alamatnya asli, bundelnya ringan, dan komponennya tetap berbagi.

## Perilaku

### Tab pil di Home
- Dua tombol dalam satu kelompok (`role="tablist"`): Apps (aktif) | Tools. Gaya pil mengikuti
  tombol cutefish: aktif terisi, tidak aktif transparan dengan garis tepi. Warna memakai token
  yang sudah ada (`--ink`, `--surface-card`, `--card-border`), tanpa warna baru.
- Tools tidak mengganti isi Home, tetapi membuka dialog pengalihan.

### Dialog pengalihan
- Judul "Tools". Teks: "You came to the right place! Taking you to my desk…".
- Garis bergelombang (komponen Squiggle) terisi dari kiri ke kanan selama 3 dtk, dengan angka
  hitung mundur 3 → 1. Saat selesai, pindah ke `tools/`.
- Tombol ikon "Buka sekarang" langsung pindah. "Nanti saja", Esc, atau klik backdrop menutup
  dialog dan membatalkan hitung mundur.
- Fokus masuk ke dialog dan kembali ke tab Tools setelah ditutup.
- Reduced motion: garis tidak beranimasi dan tidak ada pindah otomatis; hanya tombol "Buka sekarang".
- Saat dialog terbuka, `prefetch` bundel Tools (`<link rel="prefetch">`) supaya pindahnya cepat.

### Desktop Tools (`/cassandra-home/tools/`)
- Wallpaper: bukit berlapis + matahari (SVG), digambar sendiri, warna dari palet Cassandra yang
  ada (`--swatch-*`, `--surface`). Di mode lite tanpa grain dan efek kaca.
- Jam: "My time right now:" · jam `HH:MM` (Unbounded, `font-variant-numeric: tabular-nums`) ·
  "Sunday, November 29, 2026 • WIB". Zona default Asia/Jakarta; klik tanggal berputar
  WIB → WITA → WIT, dan pilihan disimpan di `localStorage`. Diperbarui tepat di pergantian menit
  (timer disejajarkan ke detik 0, bukan interval 60 dtk dari waktu muat), dan dihitung ulang saat
  tab kembali terlihat. Teks jam `aria-live="off"`, dengan label lengkap untuk pembaca layar.
- Folder **Projects**: kartu persegi berisi ikon `</>` buatan sendiri, label di bawah, hover
  sedikit membesar seperti kartu Home.
- Tombol kembali ke Home di pojok kiri atas (ikon rumah, `aria-label="Kembali ke Home"`).

### Panel Projects
- Panel di tengah (desktop maks ±620 px; ponsel layar penuh dengan tepi), dengan judul "Projects"
  dan tombol tutup. Esc menutup panel dan fokus kembali ke folder.
- Halaman katalog: kolom cari (nama + tagline), kartu unggulan (dengan satu project, cukup satu
  kartu tanpa geser), lalu daftar "Projects" (ikon, nama, tagline).
- Halaman detail (di panel yang sama, ← Kembali):
  - Ikon + nama "LocalKey", tagline.
  - Fakta: Versi `0.1.0` · Bahasa `Python 3.10+` · Format `CLI + web demo`.
  - Tab platform: **Web** (tombol "Coba demo" → `cassieorcasey.github.io/localkey/` di tab baru),
    **Windows** dan **macOS/Linux** (perintah instal dari README, dengan tombol salin).
  - Tombol "Unduh ZIP" (`github.com/cassieorcasey/localkey/archive/refs/heads/main.zip`) dan
    "Lihat di GitHub".
  - README: diambil saat dibuka dari `raw.githubusercontent.com/cassieorcasey/localkey/main/README.md`
    (CORS terbuka), dirender ke HTML, lalu disanitasi. Selama memuat tampil kerangka; bila gagal
    tampil pesan dan tautan ke GitHub. Tautan relatif README diarahkan ke GitHub.
- Data project di `src/tools/projects.ts` (satu entri per project); menambah project = menambah entri.

### Responsif, aksesibilitas, mode
- Ponsel (≤ 767 px): jam diperkecil, folder di tengah, panel penuh layar.
- Reduced motion: panel muncul dengan fade, tanpa skala. Lite: tanpa grain dan blur.
- `prefers-contrast`, `forced-colors`: tepi kartu dan panel terlihat, mengikuti pola `globals.css`.
- Teks UI di halaman Tools memakai bahasa Inggris seperti prompt Home; label aksesibilitas
  berbahasa Indonesia, sesuai AGENTS.md.

## Yang saya putuskan (bisa dikoreksi)

- Nama tab "Apps" | "Tools", hitung mundur 3 dtk (bukan 5), dan teks dialog di atas.
- Halaman terpisah `/tools/` (pendekatan A).
- "Coba demo" dibuka di tab baru, bukan disematkan.
- README diambil langsung dari GitHub supaya selalu terbaru. Butuh dua dependensi kecil
  (`marked` untuk render, `dompurify` untuk sanitasi).

## Jawaban pengguna

- **Ikon LocalKey:** ikon kunci (garis) di tile kaca seperti AppTile, dengan swatch mint
  `#d4fdeb` (sama dengan Subset).

## Yang diserahkan ke pembangun

- Ukuran persis wallpaper SVG, jarak dan tipografi di dalam panel, selama mengikuti token yang ada.
- Bentuk ikon folder `</>` dan ikon kunci (garis, bukan salinan ikon cutefish).

## Revisi 1 (2026-11-29, disetujui; nama folder "Tools" dipilih pengguna): animasi seperti cutefish + LocalKey berjalan di halaman

Permintaan pengguna: UX dianimasikan seperti cutefish, dan LocalKey **langsung bisa dicoba** di
halaman Tools. Panel Projects boleh tetap sebagai perkenalan.

Diamati dari `cutefish.my.id/home` (`core/window-manager.js`, `core/folder-modal.js`):
- Jendela app tumbuh dari ikonnya: mulai di kotak ikon (translate + scale, opacity 0.2) ke ukuran
  akhir, ±300 ms `cubic-bezier(0.16, 1, 0.3, 1)`. Tutup: `scale(0.85)` + pudar, 220 ms.
- Saat ada jendela terbuka, ikon desktop pindah ke **dock** kecil di bawah layar dan jam turun ke
  belakang jendela (`translateY`, 420 ms `cubic-bezier(0.22, 1, 0.36, 1)`). Tutup jendela = kembali.
- Folder dibuka dengan morph dari kartu folder (360 ms, `cubic-bezier(0.22, 1, 0.36, 1)`), tutup 270 ms.
- App berjalan di dalam jendela sebagai iframe (`.app-window-body iframe`).
- Folder **Alight Motion Tools**: kartu folder berisi grid 2×2 ikon mini. Dipencet, modal folder
  tumbuh dari kartunya dan berisi daftar tool (ikon, nama, deskripsi, ›). Memilih satu tool
  menutup modal, lalu jendela tool tumbuh dari ikon kecilnya (50 px → ±420×360, ukuran per app)
  dan tool-nya **langsung berjalan** (mis. `apps/ae-to-am-beatmark/index.html`).

Perubahan:
1. Desktop mendapat folder kedua, **Tools**, di samping Projects, meniru Alight Motion Tools.
   Kartunya menampilkan ikon mini isinya, dan modalnya berisi daftar tool yang bisa langsung
   dijalankan. Saat ini isinya LocalKey. Memilih LocalKey membuka jendela **LocalKey** berisi web
   demo yang benar-benar berjalan (`cassieorcasey.github.io/localkey/`, iframe satu origin), tumbuh
   dari ikonnya, dengan placeholder selama Pyodide memuat.
2. Di detail Projects, tab Web berisi tombol **Run it here**, yang membuka jendela LocalKey yang sama
   (panel Projects ditutup dulu). "Open in new tab" tetap ada sebagai tautan kecil.
3. Panel Projects juga menjadi jendela dengan animasi yang sama: tumbuh dari kartu folder.
4. Animasi:
   - jendela buka/tutup seperti di atas;
   - dock muncul dan jam turun saat ada jendela;
   - pergantian katalog ↔ detail di panel bergeser;
   - masuk pertama kali, jam dan ikon muncul bertahap.
5. Satu jendela sekaligus. Membuka jendela lain menutup yang sedang terbuka.
6. Ponsel: jendela penuh layar (tepi 8 px) dan dock tetap di bawah.
7. Reduced motion: semua animasi diganti fade 120 ms. Lite: tanpa blur.

## Revisi 2 (2026-11-29): animasi folder seperti cutefish

Permintaan pengguna: animasi saat folder Tools dipencet disamakan dengan cutefish ("fade in & out").
Dari `core/folder-modal.js`:
- scrim pucat sewarna halaman (84 %), masuk 240 ms ease-out, keluar 270 ms;
- kartu folder disembunyikan; permukaan modal (lapisan terpisah dari isinya) tumbuh dari kotak kartu
  termasuk radiusnya, 360 ms `cubic-bezier(0.22, 1, 0.36, 1)`;
- judul terbang dari label folder; tombol × memudar + membesar (240 ms, jeda 80 ms);
- tiap baris keluar dari ikon mininya: latar baris membesar dari ikon (opacity penuh di 28 %), ikon
  bergeser ke tempatnya, teks (skala 0.42) dan panah memudar masuk;
- tutup 270 ms `cubic-bezier(0.32, 0.08, 0.24, 1)`: semuanya mengalir balik ke kartu, lalu kartu tampil lagi.
Reduced motion: fade 120 ms.

## Revisi 3 (2026-11-29): bug modal tertinggal + fade ala halaman depan cutefish

- Bug (foto pengguna): setelah memilih LocalKey, modal folder tertinggal berbentuk kartu di tengah
  layar. Penyebab: modal mengecil ke kartu folder yang sedang tersembunyi (ada jendela), dan
  pelepasannya bergantung pada `onfinish`, yang tertunda saat Python tool memuat di thread yang sama.
  Perbaikan: memilih tool memudarkan modal di tempat (200 ms, berakhir tak terlihat); batas waktu
  cadangan melepas modal; iframe tool baru dipasang setelah jendela selesai tumbuh.
- Fade in & out ala `cutefish.my.id` (landing.js + CSS):
  - dialog: latar 200/250 ms; dialog memudar dan membesar dari 0.94 (keluar ke 0.96), 300/250 ms
    `cubic-bezier(0.2, 0, 0, 1)`;
  - pindah halaman: `body.page-is-exiting` (opacity 0, skala 0.985, 240 ms) lalu navigasi setelah
    220 ms; View Transition lintas dokumen (lama 240 ms keluar, baru 280 ms masuk dari 1.015).
    Berlaku Home → Tools dan Tools → Home.

## Revisi 4 (2026-11-29): buka-tutup jendela Tools semulus cutefish

Dari `core/window-manager.js`: jendela dianimasikan dengan Web Animations API (compositor).
- Buka: `transform-origin: 0 0`, dari kotak ikon (translate + scale, opacity 0.2) ke ukuran penuh,
  280 ms `cubic-bezier(0.16, 1, 0.3, 1)`.
- Tutup: `transform-origin: 50% 50%`, scale 0.85 + opacity 0, 220 ms dengan kurva yang sama
  (sebelumnya kurva ease-in yang lambat di awal).
- Iframe dipasang 110 ms setelah jendela mulai tumbuh, transparan sampai termuat, lalu memudar 220 ms.
- Jendela lama tetap terpasang selama animasi tutupnya (ganti jendela = yang lama mengecil, yang baru tumbuh).

## Revisi 5 (2026-11-29): tanpa "motion blur" saat tool dibuka

Pengguna: animasinya masih terasa sama dan "seperti motion blur". Di `folder-modal.js` cutefish,
memilih tool melepas `is-above-windows` dulu (folder turun ke bawah lapisan jendela), baru meluncurkan
jendela dari ikon dan menutup folder. Versi kita memudarkan folder di atas jendela, sehingga dua lapisan
transparan bertumpuk ±200 ms. Sekarang: folder dan scrim turun ke z 25 (di bawah jendela z 30) dan
menutup ke kartunya di belakang jendela. Jendela tidak lagi `inert` selama folder menutup.
