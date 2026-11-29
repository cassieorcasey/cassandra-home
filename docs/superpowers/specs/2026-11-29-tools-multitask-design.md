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
