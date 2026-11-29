# LocalKey native di Tools: desain

## Maksud

Saat ini jendela LocalKey di Tools berisi iframe demo web (`cassieorcasey.github.io/localkey/`) dengan judul, tombol EN/ID dan gaya tampilannya sendiri, sehingga terasa seperti "web app di dalam jendela". Pengguna ingin LocalKey tampil **native di halaman Tools**, seperti tool di desktop cutefish (contoh: TikTok Downloader). Artinya bentuk, warna, huruf dan sudutnya mengikuti jendela Tools, sementara password tetap dibuat oleh project LocalKey yang asli.

## Pendekatan

- **A (dipilih pengguna):** UI native di Tools, sedangkan password tetap dibuat oleh kode Python asli LocalKey (`random_password`) yang berjalan lewat Pyodide.
  - Ini menjaga cerita project ("Python berjalan di browser").
  - Aturannya tidak bisa melenceng dari CLI.
  - Biayanya: muatan pertama sekitar 10 MB, sehingga perlu keadaan loading.
- B: logika ditulis ulang di TypeScript. Hasilnya instan, tetapi menjadi salinan kedua yang bisa berbeda dari LocalKey. Ditolak.

## Desain

### Mesin (Python di Web Worker)

- Pyodide versi yang sama dengan demo, `314.0.8`, dari `cdn.jsdelivr.net/pyodide/v314.0.8/full/`.
- Pyodide dijalankan di **module Web Worker** (keputusan saya). Memuat dan mengompilasi Python di thread utama membuat animasi jendela patah. Di worker, animasi buka jendela dan seret tetap mulus.
- Berkas inti Python diambil dari situs demo yang sudah terbit, `https://cassieorcasey.github.io/localkey/py/localkey/{__init__,entropy,generators}.py`. Origin-nya sama dengan Tools, dan isinya selalu sama dengan versi yang sedang live (keputusan saya).
- Cara pemanggilan meniru `bridge.js`:
  - Validasi `noClass` dan `lengthTooShort` dilakukan di sisi TypeScript.
  - Python hanya dipanggil dengan `random_password(length=…, lowercase=…, uppercase=…, digits=…, symbols=…, require_each=…, exclude_ambiguous=…)`.
  - Hasilnya `{ value, entropyBits, strength }`.
  - Label kekuatan dari Python (`lemah`/`cukup`/`kuat`) dipetakan ke `weak`/`fair`/`strong`.
- Worker dibuat sekali, saat jendela LocalKey pertama kali dibuka, lalu dipakai ulang selama halaman hidup. Buka-tutup jendela tidak memuat Python lagi.
- Logika murni ditulis di `src/tools/localkey.ts` dan diuji Vitest:
  - validasi opsi;
  - pemetaan label kekuatan;
  - batas panjang.

### Tampilan (mengikuti jendela Tools dan contoh cutefish)

Isi jendela berupa satu kartu dalam yang membulat, dengan label kecil di atas tiap bagian. Urutannya:

1. **Password:** kolom membulat berhuruf monospace berisi hasil, dengan tombol ikon Salin di dalamnya. Setelah diklik, tombol menampilkan "Copied" selama 1,5 detik.
   - Di bawahnya ada baris `Entropy 130.9 bits · strong`.
   - Warna label kekuatan memakai token yang sudah ada, tanpa warna baru.
2. **Length:** slider 4–64 (keputusan saya; demo memakai kolom angka) dengan angka di sebelahnya. Bisa digeser dan diketik.
3. **Characters:** empat chip pil yang bisa dinyalakan atau dimatikan: `a-z`, `A-Z`, `0-9`, `Symbols`. Gayanya seperti pilihan format di contoh cutefish.
4. Dua sakelar: **Avoid look-alikes (0 O o 1 l I |)** dan **At least one of each type**.
5. **Tombol utama besar** selebar kartu: "Generate", berwarna `--ink`.

Perilaku tampilan:

- Bahasa Inggris saja, seperti bagian lain Tools. Tidak ada tombol EN/ID, judul "Demo web", maupun tagline.
- Seperti demo, password dibuat ulang setiap kali opsi berubah.
- Kesalahan (`Select at least one character type.` / `Length must be at least the number of selected types.`) tampil di tempat baris entropi, dan tombol Salin dinonaktifkan.
- Keadaan loading:
  - Kolom password menampilkan "Loading Python…" dengan ikon LocalKey berdenyut, seperti placeholder iframe sekarang.
  - Kontrol sudah bisa diatur, dan password pertama langsung dibuat begitu Python siap.
- Keadaan gagal: pesan `Couldn't load Python. Check your connection.` dan tombol `Try again`.
- Aksesibilitas:
  - Hasil password diumumkan lewat `aria-live="polite"`.
  - Chip dan sakelar memakai elemen bawaan (`input type="checkbox"` dengan gaya), sehingga keyboard dan pembaca layar langsung berfungsi.
  - Tersedia blok reduced-motion, kontras tinggi dan forced-colors seperti permukaan Tools lain.
- Esc di dalam jendela tetap menutup jendela terdepan (tidak ada iframe lagi, jadi tidak perlu bridge).

### Perubahan di Tools

- `runnables` di `tools.ts` tidak lagi berisi `url` iframe. Yang tersisa id, nama dan `size` (480×680 tetap).
- `ToolWindowFor` merender `LocalKeyTool` sebagai pengganti `AppFrame`.
- `AppFrame` dihapus karena tidak ada lagi tool berbasis iframe (YAGNI). Bisa dihadirkan lagi bila nanti ada tool yang memang web app.
- Detail Projects tidak berubah: "Run it here" membuka jendela LocalKey native, dan tautan demo eksternal tetap ada.

## Bukan tujuan

- Tidak mengubah repo LocalKey maupun demo webnya.
- Tidak ada mode passphrase atau anchor-word (demo web pun tidak punya).
- Tidak ada riwayat password, dan tidak ada penyimpanan apa pun. Password tidak pernah meninggalkan perangkat.

## Verifikasi

- **Vitest:** validasi opsi, pemetaan kekuatan, dan batas panjang.
- **Tes browser** dengan Pyodide palsu (di-route) dan Pyodide asli (sekali, untuk memastikan jalur sungguhan):
  - jendela berisi UI native, tanpa iframe;
  - loading, lalu password muncul;
  - mengubah opsi membuat password baru;
  - pesan galat saat semua jenis dimatikan;
  - Salin;
  - gagal muat, lalu Try again;
  - animasi buka tetap mulus selama Python dimuat;
  - reduced motion.
- Diperbarui: tes lama yang memeriksa iframe LocalKey, serta AGENTS.md dan README.

## Revisi 1: pilihan bahasa EN/ID

Atas permintaan pengguna, tombol EN/ID dari demo dihadirkan lagi.

- Bentuknya pil kecil `EN | ID` di kanan atas kartu, sejajar dengan label Password.
- Bahasa awal mengikuti bahasa browser (`pickLang`, sama dengan `pickLanguage` demo). Pilihan diingat di `localStorage` (`tools.localkey.lang`).
- Teks Indonesia diambil dari `web/i18n.js` LocalKey. Ada tiga tambahan buatan saya: "Jenis karakter", "Memuat Python…" dan "Coba lagi".
- Hanya isi LocalKey yang berganti bahasa. Judul jendela dan bagian Tools lain tetap bahasa Inggris.
