# Tab Home catatan tempel: rencana implementasi

**Goal:** `.home-tab` Apps/Tools berbentuk catatan tempel yang miring, dengan selotip di tab aktif.
**Spec:** `docs/superpowers/specs/2026-11-29-home-tabs-sticky-note-design.md`
**Eksekusi:** Native.

## Global Constraints

- Warna, teks, ukuran (min-height 40px, padding 0 20px, font 700 14px) dan perilaku tidak berubah.
- Hanya CSS di `src/styles/globals.css` (blok `.home-tabs`/`.home-tab` dan blok media yang sudah ada).

## Task 1: Bentuk kertas + selotip

1. **Tes browser (RED).** Tulis `/home/claude/tbtabs.py` di 1440×900 pada Home. Tes memeriksa:
   - `border-radius` kedua tab 3px;
   - transform Apps setara `rotate(-2deg)` dan Tools `rotate(1.5deg)`;
   - `gap` 12px;
   - `::before` pada Apps memiliki `content` (selotip), sedangkan pada Tools tidak;
   - hover di Tools: transform menjadi `translateY(-1px)` tanpa rotasi.

   Di konteks reduced motion: `transition-duration` 0s dan hover tidak mengubah transform. Di forced colors: `::before` `display: none`.
2. Jalankan tes; hasil yang diharapkan: gagal (radius 999px).
3. **Implementasi CSS.** Kurva 160 ms; selotip `--card-border`, 28×11px, miring −6°, di tengah atas.
4. Jalankan `tbtabs.py` (harus lolos), lalu `npm test`, `npm run lint` dan `npm run build`, lalu seluruh skrip browser, lalu lihat tangkapan layar di 1440, 768 dan 390.

## Review Focus

- Selotip terpotong oleh `overflow` induk atau menabrak teks pertanyaan di atasnya.
- Tab miring keluar dari kolom di layar 390.
- Outline fokus tidak terlihat di kertas yang miring.
