# Tab Home Apps/Tools berbentuk catatan tempel: desain

## Maksud

Tombol Apps/Tools di bawah pertanyaan Home sekarang berbentuk pil. Pengguna ingin bentuk kertas yang unik dan segar. Dari empat opsi (tab indeks, tiket sobek, sudut terlipat, catatan tempel), pengguna memilih **D: catatan tempel + selotip**.

## Pendekatan yang dipertimbangkan

- A · Tab indeks: paling sesuai fungsi tab, tetapi butuh garis dasar baru di bawah tab.
- B · Tiket sobek: nyambung dengan pintu Tools, tetapi Apps ikut berbentuk tiket tanpa alasan.
- C · Sudut terlipat: aman, tetapi mengulang motif dog-ear kartu Lemma.
- **D · Catatan tempel (dipilih pengguna):** dua kertas persegi bersudut kecil yang sedikit miring, dengan selotip di atas kertas yang aktif.

## Desain

- **Bentuk:** `.home-tab` berubah dari pil (`border-radius: 999px`) menjadi kertas dengan sudut 3px. Ukuran, padding, huruf, warna dan teks tetap.
- **Kemiringan:**
  - Apps miring −2°, Tools miring +1.5°, supaya terlihat ditempel tangan.
  - Jarak antartombol naik dari 8px ke 12px agar sudut yang miring tidak saling bertabrakan.
- **Selotip:**
  - Satu potong selotip kecil (sekitar 28×11px, miring −6°) menempel di tengah atas kertas yang aktif (Apps), dibuat dengan `::before`.
  - Warnanya memakai token yang sudah ada (`--card-border`), tidak ada warna baru.
  - Selotip tidak ikut miring bersama kertas.
- **Interaksi:**
  - Hover di Tools: kertas meluruskan diri ke 0° dan naik 1px. Latar hover tetap seperti sekarang (`--surface-card`).
  - Pencet: kertas turun lagi sedikit.
  - Kurva 160 ms, sama dengan transisi warna yang sudah ada.
- **Reduced motion:** kemiringan tetap ada karena statis, tetapi transisi dan gerak hover dimatikan.
- **Kontras tinggi dan forced colors:** blok yang sudah ada tetap berlaku. Di forced colors selotip disembunyikan (dekorasi), dan bordernya `CanvasText`.
- **Fokus:** `outline` tetap seperti sekarang dan ikut miring bersama kertas.

## Bukan tujuan

- Tidak mengubah warna, teks, perilaku tombol (Tools tetap membuka dialog), maupun bagian Home lainnya.
- Tidak ada gambar atau tekstur kertas (grain). Bentuknya cukup dari CSS.

## Verifikasi

- Tes browser baru memeriksa empat hal:
  - kedua tab tidak lagi berbentuk pil (radius 3px);
  - Apps miring −2° dan Tools +1.5°;
  - selotip ada di Apps;
  - di reduced motion tidak ada transisi.
- Lalu jalankan suite lengkap dan periksa tampilan di 1440, 768 dan 390.
