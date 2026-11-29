# Tools: multitask, geser, ubah ukuran, jam di tengah — Design

Tanggal: 2026-11-29 · Status: disetujui (2026-11-29)

## Maksud

Dari video pengguna (cutefish.my.id, folder TikTok): saat tool dibuka, jam pindah ke tengah;
jendela bisa digeser bebas dan tetap di tempat dilepas; tool kedua terbuka berdampingan
(multitask). Pengguna memilih **pendekatan B**: window manager kecil khusus halaman Tools yang
meniru `core/window-manager.js` dan `core/desktop.js` cutefish. Home tidak disentuh. Pengguna juga
meminta **ubah ukuran** (tepi/sudut).

## Keputusan pengguna

- Pendekatan B (window manager Tools sendiri, Home tidak disentuh).
- Fitur: geser posisi bebas, ubah ukuran tepi/sudut, multitask, jam di tengah.

## Perilaku (angka dari kode cutefish)

### Jam di tengah (`setClockCentered`)
- Ada ≥ 1 jendela: jam digeser `translate3d(0, dy, 0)` supaya pusatnya di `dockTop / 2`
  (tengah ruang antara atas layar dan dock); `dy = max(0, target − pusat alami)`. Transisi 420 ms
  `cubic-bezier(0.22, 1, 0.36, 1)` (sudah ada). Jam tetap tampil di belakang jendela (z 10 < 30).
- Tidak ada jendela: kembali ke posisi semula.

### Susunan otomatis (`calculateLayout`, desktop: margin 16, gap 16; tinggi pakai = dockTop)
- 1 jendela: ukuran milik app (LocalKey 480×680, Projects 620×760), dijepit, di tengah — atau
  `customBounds` bila pernah digeser/diubah ukurannya.
- 2 jendela: kiri–kanan, masing-masing setengah lebar, tinggi `dockTop − 16 − 8`.
- 3 jendela: dua atas (setengah), satu bawah selebar penuh. 4: grid 2×2.
- Ponsel (< 768): 1 = penuh (tepi 8/10), 2 = atas–bawah.
- Kapasitas 4 (desktop) / 2 (ponsel); lebih dari itu: jendela terlama ditutup (lihat Bukan tujuan).
- Perubahan susunan beranimasi (left/top/width/height 280 ms `cubic-bezier(0.16, 1, 0.3, 1)`,
  seperti CSS `.app-window` cutefish). Iframe dipaku (`pointer-events: none`) selama animasi.

### Geser (kepala jendela)
- Seret kepala → posisi bebas, `y` dijepit ≥ 10 dan ≤ tinggi layar − 80; dilepas = tetap di sana
  (`customBounds` untuk jendela itu). Jendela yang diseret naik ke atas (z).
- Selama seret/ubah ukuran, iframe `pointer-events: none` (cutefish `.is-dragging .app-window-frame`).
- Jendela yang punya `customBounds` tidak ikut susunan otomatis; yang lain mengisi sisanya.
- Klik/ketuk jendela = bawa ke depan.

### Ubah ukuran (tepi/sudut)
- Pegangan di tepi kiri, kanan, bawah, dan sudut bawah-kiri/bawah-kanan (seperti cutefish dan
  StageWindow Home). Minimum 320×260. Hasilnya `customBounds`.

### Multitask
- Membuka tool/Projects lain **tidak** menutup jendela yang terbuka; jendela baru tumbuh dari
  ikonnya ke slotnya, jendela lain beranimasi ke susunan baru.
- Membuka yang sudah terbuka = bawa ke depan (tidak membuka dua kali).
- "Run it here" dari Projects membuka LocalKey **di samping** Projects (tidak lagi menggantikan).
- Esc menutup jendela paling depan (folder modal tetap lebih dulu).

## Bukan tujuan (sekarang)

- Zona/layar kedua yang bisa digeser dan intip tepi: saat ini paling banyak ada 2 jendela
  (Projects + LocalKey), jadi kapasitas 4 tidak pernah penuh. Bila tool bertambah, menyusul.
- Tombol layar penuh di kepala jendela.
- Menyatukan dengan window manager Home (pendekatan A).

## Pendekatan

- A. Memakai ulang mesin Home — konsisten, tapi membongkar App/StageWindow, berisiko ke Home.
- **B. Mesin kecil khusus Tools (dipilih)** — cepat, Home aman; dua mesin mirip ke depannya.

## Struktur

- `src/tools/windows.ts` (murni, Vitest): `layoutWindows(vp, insets, mobile, items)` →
  rect per jendela (custom dulu, sisanya sesuai jumlah), `clampDrag`, `resizeBounds`,
  `clockShift(dockTop, naturalCenterY, clockH)`.
- `ToolsDesktop`: daftar jendela (`id`, `custom`, `z`, `closing`), urutan z, aksi buka/tutup/
  depan/geser/ubah ukuran; jam memakai `clockShift`.
- `ToolWindow`: kepala sebagai pegangan seret (pointer capture), pegangan ubah ukuran, transisi
  posisi/ukuran; animasi buka/tutup WAAPI tetap.

## Verifikasi

Vitest untuk geometri; tes browser: dua jendela berdampingan, geser bertahan setelah jendela
lain dibuka/ditutup, ubah ukuran minimum, jam di tengah, Esc menutup yang paling depan,
reduced motion, ponsel 2 jendela atas–bawah.

## Revisi 1: zona seperti cutefish, termasuk ponsel (29 Nov 2026)

Pengguna meminta multitask dibawa ke ponsel, sama persis dengan cutefish (`core/window-manager.js` dan `styles/window-manager.css` di cutefish.my.id).

Penyebab sebelumnya: dengan tiga tool, ponsel (kapasitas 2) menutup jendela terlama saat jendela ketiga dibuka. Bagian "Bukan tujuan" tentang zona di atas kini sudah dikerjakan.

Perilaku baru (angka dari kode cutefish):

- **Zona:** jendela yang melebihi kapasitas (2 ponsel, 4 desktop) masuk ke zona di kanan; tidak ada yang ditutup. Tampilan tetap di zona sekarang, sehingga jendela baru mengintip di tepi (`openApp`).
- **Rantai zona:** intip 24 px (ponsel) / 54 px (desktop), `shift = lebar − 2·intip − celah`. Zona 0 selebar `lebar − intip − celah − tepi`, zona berikutnya `lebar − 2·intip − 2·celah`. Pergeseran 420 ms `cubic-bezier(0.16, 1, 0.3, 1)`.
- **Ponsel:** tepi 10, celah 10, sisa 8 di atas dock (sebelumnya 8/8); dua jendela per zona atas–bawah dengan dua separuh sama tinggi.
- **Tombol panah ponsel** (`stage-nav-btn`): pil 34×52, `top: calc(50% − 46px)`, 6 px dari tepi, hanya bila ada zona di sisinya.
- **Ketuk jendela di zona lain** = pindah ke zonanya. **Buka tool yang sudah terbuka** = maju ke depan dan pindah ke zonanya.
- **Menutup jendela merapatkan zona** (`compactZones`): zona kosong hilang, tampilan pindah ke zona terdekat di kirinya.
- **Ponsel: tombol Back menutup jendela yang terakhir dibuka** (`ensureHistoryGuard` + `popstate`).
- **Ponsel: tetap tanpa seret atau ubah ukuran**, sama dengan cutefish.

Bukan tujuan: perpindahan zona khusus desktop (sensor tepi saat kursor mendekat, geser dua jari, seret ke tepi). Kapasitas desktop 4 dan Tools baru punya 3 jendela, jadi zona kedua belum pernah muncul di desktop; perhitungan zonanya sudah memakai angka desktop cutefish.

