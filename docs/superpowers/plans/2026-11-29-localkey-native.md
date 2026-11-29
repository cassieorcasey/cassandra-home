# LocalKey native di Tools: rencana implementasi

**Goal:** jendela LocalKey berisi UI native Tools, dengan password dibuat oleh Python asli LocalKey (Pyodide di Web Worker).
**Spec:** `docs/superpowers/specs/2026-11-29-localkey-native-design.md`
**Eksekusi:** Native.

## Global Constraints

- Pyodide `314.0.8` dari `https://cdn.jsdelivr.net/pyodide/v314.0.8/full/`.
- Berkas inti diambil dari `https://cassieorcasey.github.io/localkey/py/localkey/` (`__init__.py`, `entropy.py`, `generators.py`).
- Panjang 4–64, bawaan 20. Opsi bawaan sama dengan demo: semua jenis aktif, `requireEach` aktif, `excludeAmbiguous` mati.
- Teks UI dalam bahasa Inggris. Komentar dan `aria-label` dalam bahasa Indonesia (AGENTS.md).
- Tidak ada warna baru; pakai token Tools yang sudah ada.

## Task 1: Logika murni `src/tools/localkey.ts` + Vitest

- `validate(o: Options): 'noClass' | 'lengthTooShort' | null`, dengan aturan yang sama seperti `bridge.js`.
- `strengthEn('lemah' | 'cukup' | 'kuat') → 'weak' | 'fair' | 'strong'`.
- `clampLength(n)` menjepit ke 4..64 dan mengubah NaN menjadi 20.
- `DEFAULTS`, `PYODIDE_URL`, `CORE_URL`, `CORE_FILES`.
- Langkah: RED (tes dulu), lalu GREEN.

## Task 2: Mesin dan UI

- `src/tools/localkey.worker.ts` (module worker). Pesan: `load` → `ready` | `failed`; `gen{id, opts}` → `result{id, value, entropyBits, strength}` | `error{id}`.
- `src/tools/localkeyEngine.ts`: satu worker untuk seluruh halaman. Menyediakan `status` (loading/ready/failed lewat subscribe), `generate(opts)` dan `retry()`.
- `src/tools/LocalKeyTool.tsx` beserta CSS di `tools.css`.
- Pemasangan: `ToolWindowFor` merender `LocalKeyTool`; `AppFrame` dihapus; `url` dihapus dari `runnables`.
- Langkah: tes browser `tbkey.py` dulu (RED), dengan Pyodide palsu di-route. Tes mencakup:
  - UI native tanpa iframe;
  - loading, lalu password;
  - opsi berubah membuat password baru;
  - pesan galat `noClass`;
  - Salin;
  - gagal muat, lalu Try again;
  - Esc menutup jendela;
  - reduced motion.

  Setelah itu implementasi (GREEN), lalu perbarui tes lama yang memeriksa iframe.

## Task 3: Dokumentasi + verifikasi

- Perbarui AGENTS.md dan README.
- Jalankan `npm test`, `npm run lint`, `npm run build`, semua skrip browser, dan tangkapan layar 1440/390. Satu kali uji dengan Pyodide asli bila jaringan mengizinkan.

## Review Focus

- Klik Generate berkali-kali saat Python belum siap: harus diantre lalu dijawab, tidak boleh hilang atau macet.
- Hasil worker datang terlambat setelah opsi berubah: yang tampil harus hasil permintaan terakhir.
- Jendela LocalKey ditutup lalu dibuka lagi: worker dipakai ulang, tanpa memuat ulang Python.
- Kolom panjang dikosongkan atau diisi di luar 4–64: dijepit, tanpa crash.
- Gagal muat: Try again benar-benar memulai ulang worker.
