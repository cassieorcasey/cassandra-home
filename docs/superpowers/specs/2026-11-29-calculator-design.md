# Calculator di Tools: desain

Status: **disetujui** (29 Nov 2026), sudah diimplementasikan.

## Maksud

Menambah tool **Calculator** (kalkulator ilmiah) di folder Tools pada halaman `/tools/`, dengan fungsi dan susunan umum seperti Kalkulator Ilmiah Desmos. Bentuknya UI native di jendela Tools, sedangkan perhitungannya dilakukan project Python tersendiri lewat Pyodide, seperti LocalKey.

## Pendekatan

- **A (dipilih):** UI native, inti Python sendiri di Pyodide. Konsisten dengan LocalKey dan aturan "logika tool milik project aslinya". Biaya: muatan pertama sekitar 10 MB dan satu repo baru.
- B: parser TypeScript di `cassandra-home`. Instan, tetapi tidak menambah project Python. Tidak dipilih.
- C: embed lewat API Desmos. Paling mirip, tetapi butuh API key, tunduk pada ketentuan Desmos, dan bukan tool buatan sendiri. Tidak dipilih.

## Bagian 1: repo inti Python (`cassieorcasey/calculator`)

Hanya pustaka standar, Python 3.10+.

```
calculator/__init__.py     # ekspor evaluate, CalcError
calculator/parser.py       # tokenizer + recursive descent -> pohon sintaks
calculator/evaluate.py     # menghitung pohon
tests/                     # pytest
README.md
```

Situs GitHub Pages repo ini menerbitkan berkas `calculator/*.py` di `https://cassieorcasey.github.io/calculator/py/calculator/`.

**Antarmuka:** `evaluate(text: str, *, degrees: bool = True, ans: float | None = None)` mengembalikan `{value: float, display: str}`, atau melempar `CalcError(code)`.

**Parser buatan sendiri, tanpa `eval` dan tanpa `ast`.** Faktorial dan persen adalah operator akhiran, dan ada perkalian implisit (`2π`). Keduanya tidak dikenal tata bahasa Python, sehingga `ast` membutuhkan banyak penggantian teks yang rapuh.

**Tata bahasa**, dari ikatan terlemah:

1. `+`, `−`
2. `×`, `÷`, `/`, perkalian implisit (`2π`, `3(4+1)`, `2sin(30)`)
3. minus uner (`-2^2` = `-4`)
4. `^`, asosiatif kanan (`2^3^2` = `512`)
5. akhiran `!` dan `%` (`50%` = `0.5`)
6. angka, `π`, `e`, `ans`, kurung, pemanggilan fungsi

`*` dan `-` dari keyboard diterima sama dengan `×` dan `−`.

**Fungsi:**

| Kelompok | Fungsi |
|---|---|
| Trigonometri (ikut DEG/RAD) | `sin cos tan asin acos atan` |
| Akar, pangkat, log | `sqrt(x)` / `√(x)`, `root(n, x)`, `exp(x)`, `ln(x)`, `log(x)` (basis 10) |
| Umum | `abs(x)`, `round(x)`, `round(x, n)` |
| Statistik | `mean(…)`, `stdev(…)` (sampel), `stdevp(…)` (populasi) |
| Kombinatorik | `nPr(n, r)`, `nCr(n, r)`, `n!` |

**Hasil:** `display` memakai paling banyak 12 angka penting (`sin(30)` tampil `0.5`, `0.1+0.2` tampil `0.3`); angka sangat besar atau kecil memakai notasi ilmiah.

**Batas dan galat** (kode `CalcError`):

- `syntax`: ekspresi tidak lengkap atau salah, nama tak dikenal.
- `domain`: bagi nol, `sqrt(-1)`, `ln(0)`, `tan(90)` pada DEG, faktorial non-bulat atau negatif.
- `too_big`: hasil di luar jangkauan float, `n!` dengan n > 170, `nCr`/`nPr` dengan n > 1000.
- `no_ans`: `ans` dipakai sebelum ada hasil.
- Masukan lebih dari 200 karakter atau sarang kurung terlalu dalam menjadi `syntax`.

## Bagian 2: UI di `cassandra-home`

Jendela 420 × 680, berisi dari atas ke bawah:

1. **Riwayat:** pasangan ekspresi dan hasil; klik hasil untuk menyisipkannya.
2. **Input satu baris:** bisa diketik; Enter menghitung; galat tampil tepat di bawahnya.
3. **Bilah:** tab `Main` | `Functions`, pilihan `RAD` | `DEG`, tombol `Clear all`.
4. **Keypad Main:** `a² aᵇ |a|`, `√ ⁿ√ π`, `sin cos tan`, `( ) ,`, angka dan `.`, `÷ × − +`, `% a/b`, `← →`, hapus, `ans`, Enter.
5. **Keypad Functions:** `sin cos tan sin⁻¹ cos⁻¹ tan⁻¹ aᵇ √ ⁿ√ eˣ abs round mean stdev stdevp ln log nPr nCr ! e π`, hapus, Enter.

Perilaku:

- Tombol menyisipkan teks di posisi kursor: `|a|` menjadi `abs()`, `ⁿ√` menjadi `root(,)`, `a/b` menjadi `()/()`, dengan kursor di isian pertama.
- `ans` adalah hasil sukses terakhir.
- Sudut awal DEG, lalu pilihan diingat di `localStorage` (`tools.calculator.angle`).
- Riwayat hanya di memori dan hilang saat jendela ditutup.
- Python dimuat di Web Worker milik kalkulator saat jendela pertama dibuka. Selama memuat, mengetik tetap bisa dan Enter nonaktif. Gagal muat menampilkan pesan dan `Try again`.
- Di ponsel atau jendela pendek, isi jendela bisa digulir.
- Teks yang tampak berbahasa Inggris; `aria-label` dan `title` berbahasa Indonesia, sesuai AGENTS.md.
- Hasil dan galat diumumkan lewat `aria-live`. Blok reduced motion, kontras tinggi dan forced colors tersedia.
- Warna, huruf dan sudut memakai gaya jendela Tools. Tampilan dan merek Desmos tidak disalin.

Perubahan kode: `Runnable['id']` bertambah `'calculator'`; `ToolWindowFor` memilih komponen menurut id; `ProjectTile` menerima id tool dan punya ikon garis kalkulator; swatch baru di `globals.css`; berkas baru `CalculatorTool.tsx`, `calculator.ts` (logika murni: penyisipan tombol, pesan galat), engine dan worker; AGENTS.md dan README diperbarui. LocalKey tidak diubah perilakunya.

## Bukan tujuan (versi pertama)

Grafik, notasi matematika bertingkat, tab `abc`, undo/redo, menu pengaturan, hasil pecahan eksak, CLI, bahasa Indonesia di UI, dan entri di folder Projects.

## Verifikasi

- **pytest:** setiap baris tata bahasa, fungsi, batas, dan kode galat.
- **Vitest:** penyisipan tombol dan posisi kursor.
- `npm test`, `npm run lint` (0 error, 0 warning), `npm run build`.
- Manual di 1440×900, 768 dan 390, sekali dengan reduced motion.

## Urutan dan ketergantungan

1. Repo inti dibuat, diuji, dan diterbitkan di Pages.
2. UI disambungkan ke inti yang sudah terbit.

Pembuatan repo, pengaktifan Pages, serta setiap commit dan push menunggu konfirmasi pemilik.

## Revisi 1: tampilan minimal dan hasil langsung (29 Nov 2026)

Atas permintaan pengguna:

- **Hasil langsung:** setiap perubahan teks, sudut atau `ans` langsung dihitung, dan hasilnya tampil besar di bawah masukan tanpa perlu Enter. Ekspresi yang belum lengkap mengosongkan baris hasil tanpa pesan galat; galat hanya muncul saat Enter.
- **Tanpa teks saran:** placeholder kolom masukan dan teks "Results appear here." dihapus.
- **Tampilan Minimal** (dipilih pengguna dari tiga sketsa): tanpa kartu dalam dan tanpa daftar riwayat. Yang tersisa hanya baris terakhir (`ekspresi = hasil`, klik untuk menyisipkan nilai penuhnya), masukan rata kanan tanpa kotak, dan hasil besar. RAD/DEG menjadi satu tombol yang berganti, "Clear all" menjadi ikon, tombol tanpa garis tepi.
- Keputusan saya: kolom kanan keypad Main berisi `%`, `⌫`, `a/b`, `↵`; tombol ← → dihapus (kursor dipindah dengan ketuk atau keyboard).

## Revisi 2: gaya kalkulator Pixel / Material You (29 Nov 2026)

Pengguna meminta tampilan "GoogleUI yang simpel tapi khas" dan memilih gaya kalkulator Pixel, dengan palet cassandra.suite.

- **Keypad pil 4 kolom:** `AC () % ÷`, `7 8 9 ×`, `4 5 6 −`, `1 2 3 +`, `0 . ⌫ =`. Sudut tombol mengecil saat ditekan, seperti tombol Pixel; dimatikan pada reduced motion.
- **Peran tonal dipetakan ke palet suite:** angka lilac pucat, operator periwinkle, `()` dan `%` periwinkle pucat, AC mint, ⌫ lilac, `=` tinta.
- **`()` pintar** (`smartParen`): menutup kurung bila ada yang masih terbuka dan sebelum kursor ada sebuah nilai; selain itu membuka kurung.
- **Baris ilmiah** `√ π ^ !`, DEG/RAD dan `⌄`. Tombol `⌄` membuka panel 5 kolom berisi semua fungsi lain (trigonometri dan kebalikannya, `ln`, `log`, `eˣ`, `e`, `|a|`, `ⁿ√`, `round`, `ans`, `,`, `mean`, `stdev`, `stdevp`, `nPr`, `nCr`). Tab Main/Functions dihapus.
- Hasil langsung, baris terakhir dan tanpa placeholder tetap seperti Revisi 1.

