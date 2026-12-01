# cassandra.suite

Landing page bergaya OS untuk ekosistem web app Cassandra: Lemma, Synthesis, Conway, Subset, dan Wishy. Setiap aplikasi dibuka sebagai jendela di dalam halaman, tumbuh langsung dari kartunya di Launchpad dan pulang ke sana saat ditutup (Tile-to-Window Morph).

Live: https://cassieorcasey.github.io/cassandra-home/

## Fitur

- **Launchpad**: sapaan berganti bahasa, judul cassandra.suite dengan garis ombak yang tergambar sekali saat dimuat, dan kartu SPACES. Titik hijau di kartu menandai aplikasi yang sesinya masih hidup.
- **Tile-to-Window Morph**: jendela tumbuh dari kartu SPACES (atau baris Spotlight) dan menyusut ke tabnya saat diperkecil, dengan animasi gaya cutefish (transform + opacity di compositor, 280 ms) supaya tetap mulus di desktop dan ponsel. Bisa dibatalkan di tengah jalan tanpa melompat.
- **Split Screens**: beberapa aplikasi tampil berdampingan dalam grid otomatis: sampai 4 per layar di desktop/tablet (1 penuh, 2 berdampingan, 3 = satu besar + dua bertumpuk, 4 = 2×2) dan 2 bertumpuk atas-bawah di ponsel. Aplikasi berikutnya membuka layar baru di sebelah kanan, dan tepi layar tetangga selalu mengintip di samping. Arahkan kursor ke tepi layar untuk langsung pindah (tanpa klik), geser dua jari di trackpad, ketuk panah atau swipe header ke samping di ponsel, lewat bar, atau `Ctrl + ←/→`.
- **Atur ukuran**: seret celah di antara jendela untuk melebarkan satu sisi dan menyempitkan sisi lain (klik dua kali untuk kembali rata); di ponsel berlaku untuk dua jendela yang bertumpuk. Jendela yang sendirian di layarnya (desktop) bisa ditarik dari tepi kiri/kanan/bawah atau busur di sudut bawah.
- **Atur posisi** (desktop): seret header jendela, jendela mengikuti kursor; lepas di atas jendela lain untuk bertukar tempat, atau tahan di tepi layar sebentar untuk memindahkannya ke layar sebelah. Klik jendela (atau di dalam aplikasinya) untuk memfokusnya; tombol ⤢ membuat jendela itu memenuhi layar sementara.
- **Multitask Bar**: pil di bawah layar berisi tab aplikasi yang sedang berjalan, seperti tab browser. Satu halaman bar = satu layar; geser ke kiri/kanan (atau shift + roda) untuk halaman berikutnya. Gulir ke bawah (tarik ke atas di layar sentuh) untuk baris kedua berisi semua aplikasi. Saat aplikasi dibuka dari kartu, ikonnya terbang ke tab barunya bersamaan dengan jendela yang tumbuh. Klik tab untuk berpindah; klik tab yang aktif untuk mengecilkannya. Iframe tidak pernah dimuat ulang saat berpindah.
- **Ponsel**: swipe header ke bawah untuk mengecilkan jendela itu ke tab, ke samping untuk pindah layar (kedua jendela ikut bergeser).
- **Projects** (`/tools/`): tab **Projects** di bawah pertanyaan Home membuka dialog yang menghitung mundur 3 detik lalu membawa ke desktop kedua: jam besar yang berjalan (klik tanggal untuk berganti WIB/WITA/WIT), folder **Projects** berisi perkenalan project buatan sendiri (versi, perintah instal per platform, unduh ZIP, README yang dibaca langsung dari GitHub), dan folder **Python Tools** berisi tool yang langsung berjalan di halaman. Animasinya meniru desktop cutefish: jendela tumbuh dari ikonnya, jam turun ke tengah di belakang jendela, dan ikon pindah ke dock. Beberapa jendela bisa terbuka bersamaan (4 di desktop dengan susunan otomatis, 2 bertumpuk di ponsel); di desktop jendela bisa diseret dari kepalanya dan diubah ukurannya dari tepi atau sudut bawah. `Esc` menutup jendela paling depan. Saat ini berisi tiga tool native (bukan halaman web), semuanya menjalankan Python asli di browser lewat Pyodide:
  - **LocalKey:** password dibuat oleh kode Python asli LocalKey.
  - **Calculator:** kalkulator ilmiah bergaya Kalkulator Ilmiah Desmos (keypad Main/Functions, DEG/RAD, riwayat, `ans`). Ekspresinya dihitung parser Python milik [cassieorcasey/calculator](https://github.com/cassieorcasey/calculator).
  - **IdeaVault:** tangkap ide secepat mengetik (tersimpan di browser), lalu ubah jadi catatan markdown oleh inti Python milik [cassieorcasey/ideavault](https://github.com/cassieorcasey/ideavault). Baris `## Nama` di dalam ide membuka cabang, dan baris di bawahnya menjadi isinya, sehingga catatan menjadi mind map yang bisa dibaca sebagai pohon. Ide dan catatan bisa diedit dari lembar detailnya; catatan disusun ulang dari teks aslinya (catatan yang dibuat sebelum fitur ini tidak menyimpan teks asli, jadi tidak bisa diedit).
- **Spotlight** (`⌘/Ctrl + K`): cari aplikasi berdasarkan nama atau fungsi.
- `Esc` (atau tombol −) mengecilkan jendela yang difokus ke tab-nya tanpa menutup sesi; tombol × menutup sesi dan jendela pulang ke kartunya.
- Dukungan reduced motion (morph diganti crossfade 120 ms), reduced transparency, increased contrast, dan forced colors.

## Stack

React 19, TypeScript, Vite (dua halaman: `index.html` dan `tools/index.html`), `motion`, `marked` + `dompurify` untuk README di Tools. Deploy otomatis ke GitHub Pages lewat GitHub Actions setiap push ke `main`.

## Menambah aplikasi

Daftarkan di `src/config/apps.config.ts` dan taruh ikon tanpa latar di `public/icons/<id>-mark.webp`. Aplikasi di `cassieorcasey.github.io/<repo>/` berbagi origin dengan halaman ini, jadi sesi login dan pintasan keyboard (`Esc`, `⌘/Ctrl + K`) bekerja di dalam iframe. Bila aplikasi sendiri memakai `Esc` (mis. menutup dialog) dan memanggil `preventDefault()`, jendelanya tidak ikut dikecilkan.

## Menambah project di Tools

Tambahkan satu entri di `src/tools/projects.ts` untuk perkenalan (repo, branch, versi, perintah instal, URL demo bila ada) dan, bila tool-nya bisa dijalankan di browser, di `src/tools/tools.ts` (id, nama, ukuran jendela `size`) beserta komponen native-nya di `ToolWindowFor` (`ToolsDesktop.tsx`) dan blok swatch `.app-tile[data-app='<id>']` di `src/styles/globals.css`. README diambil dari `raw.githubusercontent.com/<repo>/<branch>/README.md` setiap detail dibuka.

## Menjalankan lokal

```bash
npm install
npm run dev
npm test        # uji logika (Vitest)
```
