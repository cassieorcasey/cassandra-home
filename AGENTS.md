# AGENTS.md: cassandra-home (cassandra.suite)

Peluncur bergaya OS untuk lima web app (Lemma, Synthesis, Conway, Subset, Wishy) yang dibuka sebagai jendela iframe, plus desktop kedua **Tools** (`/tools/`) untuk project pribadi. Nama yang tampil ke pengguna: tab Home, dialog pengalihan dan judul halaman = **Projects**; folder Tools di halaman itu = **Python Tools** (folder perkenalan tetap **Projects**). Id internal (`'tools'`, `ToolsDesktop`, `tools.ts`) dan URL `/tools/` sengaja tidak diganti supaya tautan lama tetap jalan. React 19 + TypeScript 7 + Vite 8 + `motion` 14. Dideploy ke GitHub Pages lewat `.github/workflows` (Node 22, `npm ci`, `npm run build`) di base `/cassandra-home/`. Acuan kebenaran adalah kode di `src/`; `docs/superpowers/` hanya riwayat desain.

## Perintah dan verifikasi (wajib lolos sebelum menyatakan selesai)

- `npm ci`, `npm run dev`, `npm run preview` (selalu di path `/cassandra-home/`).
- `npm test`: Vitest, `src/lib/*.test.ts` + `src/hooks/*.test.ts` + `src/tools/*.test.ts`.
- `npm run lint`: oxlint, target **0 error dan 0 warning** (`react/rules-of-hooks` = error; `react/set-state-in-effect` muncul sebagai warning dan tetap harus nol).
- `npm run build` = `tsc -b && vite build`. `npx vite build` saja bukan bukti: CI gagal di `tsc`.
- Aturan compiler yang memengaruhi cara menulis kode (`tsconfig.app.json`):
  - `verbatimModuleSyntax`: tipe diimpor dengan `import type` atau `type` inline (`import { stageRect, type Viewport }`).
  - `erasableSyntaxOnly`: dilarang `enum`, `namespace`, dan parameter property di constructor. Pakai union string + objek `as const`.
  - `noUnusedLocals` / `noUnusedParameters`: variabel/parameter tak terpakai menggagalkan build. Hapus; parameter posisi yang wajib ada (callback) boleh diawali `_`.
- Aset `public/` dirujuk lewat `import.meta.env.BASE_URL` (contoh di `AppTile.tsx`), tidak dengan path absolut.
- Interaksi (morph, bar, seret, resize, ganti layar) tidak dicakup Vitest. Periksa manual di `npm run preview` pada 1440×900, 768 dan 390, sekali dengan reduced motion.

## Pembagian lapisan

- **Logika murni, tanpa React, wajib diuji Vitest:**
  - `lib/screens.ts`: `gridCells`, `splitLines`, `clampRatio`, `screenLayout`, `screenFrame`, `resizeRect`, `MIN_WIN`.
  - `lib/taskbar.ts`: halaman bar dan `tabSlotRect`.
  - `hooks/useViewport.ts`: `stageRect`, `BAR_RESERVED`, `MOBILE_MAX`.
  - `reducer` di `hooks/useWindowManager.ts`.

  Aturan baru untuk geometri atau state masuk ke sini beserta tesnya.
- **Orkestrasi dan animasi:**
  - `App.tsx`: menurunkan layar, sel dan rasio; mengurus gestur (garis pembatas, seret tukar + tahan tepi, swipe layar), sensor tepi, dan aksi stabil. Urusan yang berdiri sendiri ada di hook: `useShortcuts` (Ctrl/Cmd+K, Ctrl+←/→, Esc; juga handler bridge iframe), `useIframeFocus` (fokus iframe → jendela aktif, blur + polling), `useWheelSwitch` (geser dua jari trackpad).
  - `os/StageWindow.tsx`: jendela, seret header, handle `.rz-*`, pin iframe.
  - `os/TaskBar.tsx`: Multitask Bar.
  - Animasi jendela Home ada di `os/StageWindow.tsx` dan meniru `window-manager.js` cutefish: **semua** gerak jendela adalah Web Animations API pada `transform` + `opacity` saja (compositor, `transform-origin: 0 0`, helper murni `lib/flip.ts`: `boxTransform`, `cancelAnimations`), dengan kurva `EASE` = `cubic-bezier(0.16, 1, 0.3, 1)` dari `config/motion.ts`. Tidak ada pegas, tidak ada `clip-path`, tidak ada width/height per frame. Posisi & ukuran dipasang langsung (`left/top/width/height`, sekali per perubahan). Buka (`flight` opening): dari kotak kartu/tab, opacity 0.2 → 1, 280 ms. Minimize (`flight` closing): ke kotak tab (`tabSlotRect`), opacity → 0, 280 ms; `wm.landed(key)` dipanggil saat animasi selesai (cadangan 1400 ms). Tata letak berubah (app lain buka/tutup, perbesar, tukar): FLIP 280 ms dari kotak yang terlihat. Interupsi selalu berangkat dari kotak yang terlihat (`visualOf`: matriks transform animasi yang berjalan). Menutup **tidak** memakai morph: `close` dikirim tanpa flight, jendela langsung dibuang dari state, dan `usePresence` StageWindow memudarkan + mengecilkannya ke 0.85 di tempat (`WINDOW_CLOSE`: 220 ms, sama dengan jendela Tools); reduced motion tetap crossfade 120 ms.
  - `stage/IconFlight.tsx`: ikon terbang dari kartu ke tab (lintasan Bézier disampel jadi keyframe Web Animations API).
  - Ganti layar = satu `translateX` pada `.stage-track` (420 ms, `slideTrack` di App, seperti `windows-stage` cutefish). Jendela diposisikan di koordinat lapisan (`viewport − trackX`, tidak bergantung layar aktif), sehingga tidak ada jendela yang dianimasikan satu per satu. Seret layar menulis transform lapisan langsung. Effect `slideTrack` sengaja berjalan setelah layout effect jendela (anak dulu) supaya jendela mengukur lapisan di posisi lamanya.

  Lapisan ini tidak menyimpan aturan geometri sendiri; semuanya memanggil fungsi murni di atas.
- **Desktop Tools** adalah halaman Vite kedua (`tools/index.html` → `src/tools/main.tsx`, `build.rolldownOptions.input` di `vite.config.ts`). Halaman ini tidak memuat App, window manager, maupun iframe apa pun: tool di folder Tools adalah UI native (gaya tool cutefish), bukan web app di iframe. Logika murninya ada di `src/tools/clock.ts`, `projects.ts`, `readme.ts`, `localkey.ts` (`validate` meniru `bridge.js` demo, `clampLength` 4–64, `strengthEn`, `STRINGS` EN/ID dengan teks Indonesia dari `web/i18n.js` demo + `pickLang`, URL Pyodide `314.0.8` dan inti Python), `calculator.ts` (tabel `KEYS` keypad, `insertKey`/`insertText`/`deleteBack` dengan kursor dan batas `MAX_INPUT` 200 = `MAX_LENGTH` parser Python, `toInput` mengubah teks angka seperti `1e20` kembali menjadi `(1×10^20)`, `fullInput` dipakai riwayat agar yang disisipkan nilai penuh, bukan 12 digit tampilan; template pecahan `()/()` yang masih kosong terhapus utuh, `MESSAGES` per kode galat Python, `parseAngle`, URL inti `cassieorcasey.github.io/calculator/py/calculator/`) dan `windows.ts` (`windowRect`, serta multitask dari `calculateLayout`/`setClockCentered` cutefish: `layoutWindows` 1/2/3/4 jendela (ponsel: tepi 10, celah 10, sisa 8 di atas dock, dua separuh sama tinggi seperti cutefish), `capacity` 4 desktop / 2 ponsel, zona `zoneForNew`/`compactZones`/`layoutZones` (jendela melebihi kapasitas pindah ke zona kanan, zona dirantai dengan intip 24 px ponsel / 54 px desktop dan `shift = lebar − 2·intip − celah`), `clampDrag`, `resizeBounds` min 320×260, `clockShift`; diuji Vitest). UI-nya: `ToolsDesktop` (kotak semua jendela dihitung murni oleh `placeWins`; jendela yang menutup dibekukan lewat `shut` dari data itu, tanpa membaca DOM; state `desk` = daftar `wins` urut buka (`z` tumpuk, `custom` hasil seret/resize yang hanya berlaku selama satu zona, `zone`) + `cur` zona yang dilihat, diubah bersama dan dirapatkan `normalize`/`compactZones` di setiap aksi serta dihitung ulang saat render (kapasitas berubah saat layar diputar); tidak ada jendela yang ditutup karena penuh: jendela baru masuk zona yang dilihat atau zona berikut yang masih ada ruang, sementara tampilan tetap; lapisan `.tools-stage` digeser `translateX(−cur × shift)` 420 ms (transform-nya jadi acuan posisi `.tool-window` fixed, animasi buka menambahkan `stageX` ke `origin`); di ponsel tombol panah `.tools-zone-btn` (pil 34×52, `top: calc(50% − 46px)`, 6 px dari tepi) muncul bila ada zona di sisinya; ketuk jendela di zona lain = pindah ke zonanya; buka jendela yang sudah ada = maju ke depan dan pindah ke zonanya; di ponsel jendela pertama memasang entri `history` sehingga tombol Back menutup jendela yang terakhir dibuka (`popstate`), dan menutup jendela terakhir dengan × membuang entri itu lewat `history.back()` yang diabaikan; Esc berlapis: folder lalu jendela terdepan; jam lewat `--clock-dy`; dock), `ToolWindow` (tumbuh dari ikon; desktop: seret kepala dan handle `.tw-rz` e/w/s/se/sw langsung ke style per rAF, `onBounds` saat dilepas; pergeseran tata letak lewat transisi CSS 280 ms), `FolderModal`, `LocalKeyTool` (UI native LocalKey; password dibuat `random_password` Python asli lewat Pyodide di module worker `localkey.worker.ts`, satu worker per halaman di `localkeyEngine.ts`, dimuat saat jendela pertama dibuka dan dipakai ulang; hanya jawaban permintaan terakhir yang ditampilkan; pil EN/ID di kartu, awalnya mengikuti bahasa browser lalu diingat di `localStorage` `tools.localkey.lang`; hanya isi LocalKey yang berganti bahasa, sisa Tools tetap Inggris), `CalculatorTool` (kalkulator ilmiah bergaya kalkulator Pixel/Material You dengan palet suite: keypad pil 4 kolom `AC () % ÷ / 7 8 9 × / … / 0 . ⌫ =`, sudut tombol mengecil saat ditekan, `()` pintar lewat `smartParen` di `calculator.ts`; baris ilmiah `√ π ^ !` + DEG/RAD + `⌄` yang membuka panel 5 kolom berisi semua fungsi lain, dan saat terbuka tombol utama dipadatkan supaya semuanya muat di jendela 680 px; panel tertutup memakai `[hidden] { display: none }` karena `display: grid` mengalahkan atribut `hidden`; hasil langsung dihitung setiap teks/sudut/`ans` berubah dan tampil tipis-besar di bawah masukan tanpa pesan galat selagi mengetik, `=`/Enter memindahkan baris ke "baris terakhir" di atas (tanpa daftar riwayat, tanpa placeholder); ekspresi dihitung `evaluate` Python repo `cassieorcasey/calculator` lewat Pyodide di worker **terpisah** `calculator.worker.ts` + `calculatorEngine.ts`, sehingga LocalKey tidak berubah; helper Python `_calc_run` mengubah `CalcError` menjadi kode dan `JsNull` dari JS menjadi `None`; tombol keypad `preventDefault` di `pointerdown` agar kursor di kolom masukan tetap, klik mouse/jari memfokus kolom itu; kolom masukan `inputMode="none"` sehingga ponsel memakai keypad; jendela ini memfokus kolom masukan, bukan tombol tutup; hanya jawaban permintaan terakhir yang dipakai, dan galat hanya dipasang bila teks belum diedit sejak dikirim; sudut DEG/RAD diingat di `localStorage` `tools.calculator.angle`; baris terakhir hanya di memori), `ProjectsContent`, `ProjectDetail`, `Readme`. Kurva animasinya diambil dari cutefish dan dijalankan dengan Web Animations API (compositor): jendela di `ToolWindow.tsx` (buka 280 ms dari kotak ikon, origin 0 0; tutup scale 0.85 + pudar 220 ms, keduanya `cubic-bezier(0.16, 1, 0.3, 1)`; jendela tetap terpasang selama animasi tutup lewat daftar `wins` + `onExited`), modal folder di `FolderModal.tsx` (Web Animations API: scrim pucat, permukaan dari kartu, baris dari ikon mini; `closing: 'card'` mengalir balik ke kartu; saat tool dipilih folder turun ke bawah jendela (`belowWindows`, z 25) lalu menutup biasa di belakang jendela yang tumbuh, seperti cutefish melepas `is-above-windows`; dilepas lewat `onExited` dengan batas waktu cadangan). Python LocalKey dan Calculator dimuat di worker supaya animasi jendela tidak patah; jangan memindahkannya ke thread utama. Pintunya `os/ToolsGate.tsx`, dipasang di Launchpad: gelombang progres hidup (`liveWave` di `lib/wave.ts`, `drawWave` cutefish, digambar per frame lewat ref), dan selama dialog terbuka `body.has-gate` membuat seluruh `#root` mundur (scale 0.94, sudut 28 px, 400 ms, latar `--rose`) seperti `has-overlay` cutefish; dialog itu sendiri di-portal ke `body` di luar `#root` sehingga tidak ikut mengecil. Perpindahan Home ↔ Tools meniru cutefish: `leaveTo()` (`src/lib/leave.ts`) memudarkan `body.page-is-exiting` lalu pindah setelah 220 ms, ditambah `@view-transition` di `globals.css`. Skrip inline di `<head>` kedua HTML menangani pembatalan View Transition (jangan dihapus).
- Garis pembatas split (`.split-line` di App, `splitLines` + `clampRatio`, `MIN_SPLIT` 320×200) dan resize tepi/sudut jendela tunggal (`resizeRect`, `.rz-e/w/s/se/sw`, `MIN_WIN` 360×260, `setCustomSize`) adalah perilaku yang berlaku sekarang, walaupun spec lama menyebutnya "bukan tujuan".

## 1. Geometri JS ↔ CSS (ubah kedua sisi bersamaan)

`tabSlotRect` **menghitung** posisi tab, tidak membacanya dari DOM, supaya morph minimize dan IconFlight bisa berangkat selagi bar masih beranimasi. Kalau CSS berubah sendirian, morph meleset tanpa ada tes yang gagal.

| taskbar.ts / TS | CSS |
|---|---|
| `BAR_H = 64` | `taskbar.css`: `height: 64px` (`.taskbar` dan baris di dalamnya) |
| `TB_ICON = 44`, `TB_GAP = 14`, `TB_RADIUS = 13` | ikon tab/launch `44px`, `gap: 14px`, `border-radius: 13px`, `margin-left: -14px` |
| `BAR_PAD = 10`, `BAR_BOTTOM = 12`, `DOTS_W = 15` | `.taskbar` `padding: 0 10px`; `.taskbar-slot` `bottom: calc(12px + env(safe-area-inset-bottom))`; titik 5 px + jarak 10 |
| `BAR_RESERVED = BAR_H + 24` = 88 (useViewport.ts) | `.launchpad.has-bar { --bar-space: 88px; padding-bottom: calc(88px + 24px + …) }` |
| `MOBILE_MAX = 767` | `@media (max-width: 767px)`. Batas 639 hanya ada di CSS. |
| `HEADER_H = 48`, `EDGE = 2` (StageWindow.tsx) | `.window-header { height: 48px }`, `.stage-window { border: 1px }` (2 × 1 px) |

Tepi `.taskbar` dibuat dengan `box-shadow: 0 0 0 1px`, **bukan** `border`. Border 1 px menggeser isi pil sehingga ikon tidak lagi berada di posisi yang dihitung `tabSlotRect`. Sensor tepi `.edge-sensor` 72 px harus sama dengan komentar dan logikanya di App.

## 2. Stabilitas DOM dan sesi iframe

- Jendela dirender dari `[...state.wins].sort((a, b) => a.session - b.session)`, **bukan** urutan tab. `reorder` (tukar posisi) dan pindah layar mengubah urutan tab. Kalau node DOM ikut berpindah, pointer capture jendela yang sedang diseret putus.
- `key={`${win.id}-${win.session}`}`: `session` naik setiap app dibuka dari keadaan tertutup, jadi membuka ulang saat morph tutup masih berjalan selalu memasang iframe baru. Iframe sendiri ber-`key={win.nonce}`, dan hanya Refresh yang menaikkannya.
- Sesi hanya berakhir lewat `close` (jendela langsung dibuang; DOM-nya bertahan sebentar selama animasi `exit`). Minimize, `placement` `'offscreen'`/`'hidden'`, dan intip tetap memasang iframe. Jangan menambah render bersyarat di jalur itu.
- `data-min` di tab bar tidak dipakai CSS, tetapi menjadi pegangan tes browser (`.tb-tab[data-min]`); jangan dihapus.
- Komentar `// oxlint-disable-next-line react-hooks/exhaustive-deps` disengaja (efek yang hanya boleh jalan sekali atau per kunci tertentu). Oxlint membacanya; menghapusnya memunculkan warning.
- Iframe tidak lagi dipaku: ukuran jendela dipasang sekali di awal perubahan, dan animasinya hanya transform, jadi iframe di-relayout sekali (bukan per frame dan bukan tersendat di akhir).
- Seret header (desktop: atur posisi, ponsel: tarik ke bawah) dan resize tepi/sudut ditulis langsung ke style satu kali per `requestAnimationFrame`; React baru diberi tahu saat dilepas (`dragDrop`, `minimize`, `setCustomSize`).
- `StageWindow = memo(StageWindowView, propsEqual)`, dengan rect dibandingkan per nilai. **Prop baru wajib ditambahkan ke `propsEqual`.**
- `wm` (aksi stabil via `actionsRef`) dan callback lewat `useStable` menjaga identitas props, sehingga render App tidak merender ulang semua jendela.
- Geometri tidak disimpan di reducer; tes menolak `setRect`. Hanya ada satu `flight`. `settle()` menuntaskan flight app lain, sedangkan flight app yang sama dilanjutkan dari kotak yang terlihat (`visualOf` di StageWindow). `focus` tidak menyentuh flight.

## 3. Susunan z-index

| z | Lapisan |
|---|---|
| 0 | `.wallpaper` |
| 10 | `.launchpad` (Home) |
| 30 | `.stage-track`, berisi semua jendela; z di dalamnya: lain 20, tampil 30, fokus+perbesar/morph 31, diseret 33; `.rz` 5–6 |
| 32 | `.split-line` (di luar track) |
| 35 | `.edge-sensor`, `.screen-arrow` |
| 40 | `.taskbar-slot` (Multitask Bar) |
| 45 | `.icon-flight` |
| 90 | `.gate-backdrop` (dialog Tools, portal ke body) |
| 100 | `.spotlight-backdrop` |

Halaman Tools punya tumpukan sendiri: `.tools-wallpaper` 0 · `.tools-desktop` 10 · `.tools-home` 20 · `.tools-stage` 30 (berisi semua `.tool-window`, z tumpuk antarjendela di dalamnya) · `.tools-zone-nav` 35 (panah zona ponsel) · `.tools-dock` 40 · `.fm-scrim`/`.folder-modal` 50.

Elemen baru dipilih slotnya dari tabel ini. Jangan di atas 40 kecuali memang menutupi bar, dan jangan di 30–35 bila bisa menghalangi jendela atau sensor.

## 4. Kontrak perilaku

- Satu app = satu jendela = satu tab. Satu halaman bar = satu layar, dengan kapasitas `screenCapacity(mobile)`: 4 di desktop/tablet, 2 di ponsel. Layar adalah potongan urutan tab.
- `Esc` hanya memperkecil jendela terfokus (atau jendela asal iframe) ke tabnya, dan tidak pernah mengakhiri sesi. Bila Spotlight terbuka, Esc menutup Spotlight. Bridge iframe satu origin (`attachBridge`) mengabaikan `keydown` yang `defaultPrevented`.
- `Ctrl/Cmd+K` membuka Spotlight. `Ctrl+←/→` ganti layar, diabaikan di kolom teks.
- Sensor tepi aktif seketika, tetapi diam `SENSOR_SETTLE_MS = 450` setelah ganti layar atau seretan dilepas. `lostpointercapture` hanya ditangani bila `e.target === e.currentTarget`.
- Side Stage Strip dan state `deck` sudah **dihapus permanen**. Tes `state has no deck` menjaganya. Jangan dihadirkan lagi.

## 5. Performa dan aksesibilitas

- Animasi Home dan Tools hanya `transform` + `opacity` lewat Web Animations API / transisi CSS (compositor). Tidak ada pegas, `clip-path`, width/height/top/left atau `border-radius` per frame (pengecualian kecil: lebar `.tb-viewport` 380 ms, seperti dock cutefish). Animasi lama di-`cancel()` sebelum yang baru.
- Ponsel/layar sentuh (`max-width: 767px` atau `pointer: coarse`): `.glass` tanpa `backdrop-filter` dan wallpaper tanpa grain, seperti cutefish yang tidak memakai blur.
- `pointermove` digabung ke satu `requestAnimationFrame` (pola `splitPending`/`splitRaf`), bukan setState per event.
- `prefers-reduced-motion`: `MotionConfig reducedMotion="user"` + `useReducedMotion()`. Jendela cukup crossfade `WINDOW_MORPH.reducedFadeMs` (120 ms), tanpa flight dan tanpa IconFlight. Setiap animasi baru butuh cabang JS **dan** `@media (prefers-reduced-motion: reduce)`.
- Permukaan baru mengikuti blok `prefers-reduced-transparency`, `prefers-contrast: more` dan `forced-colors: active` yang sudah ada di `globals.css`.
- `data-perf="lite"` dipasang `lib/perfProbe.ts`: (1) 60 frame setelah load, median > 24 ms; (2) `probeBusy()` saat app pertama dibuka (iframe dimuat sambil beranimasi), median 30 frame > max(20 ms, 2,5× interval layar). Baca lewat `usePerfLite()`, jangan dibaca sekali. Lite mematikan grain wallpaper, blur `.glass`, animasi huruf `.ch`, IconFlight dan rotasi sapaan; morph jendela tetap jalan. Efek dekoratif baru yang mahal ikut dimatikan di lite.
- Tujuan fokus: minimize → tab di bar; menutup app terakhir → kartunya (`focusEl`). Baris bar yang tak tampil diberi `inert` + `aria-hidden`. Iframe wajib `title={app.name}`.

## Menambah aplikasi baru

1. `src/types/os.ts`: tambahkan id ke union `AppId`.
2. `src/config/apps.config.ts`: isi `id`, `name`, `tagline`, `category`, `url` dan `embedMode`. Pakai origin `cassieorcasey.github.io` agar bridge keyboard/fokus berfungsi; pakai `'preview-card'` bila situs menolak di-frame. `featured` menentukan urutan di Home.
3. `public/icons/<id>-mark.webp` (dipakai `AppTile`), plus `<id>.webp` seperti app lain.
4. `src/styles/globals.css`: `--swatch-<id>` dan blok `.app-tile[data-app='<id>']` (`--mark`, `--tile-tint`, `--tile-glow`). Warna ditanyakan ke pengguna, jangan dikarang.
5. Baris peluncur bar memuat semua app dengan lebar `n·44 + (n−1)·14 + 20`. Untuk 7 app atau lebih (412 px), bar melebihi ponsel 390, jadi perlu keputusan desain dulu.
6. Perbarui daftar app di README, cek Home di tiga lebar, lalu jalankan ketiga perintah verifikasi.

## Menambah project di Tools

- Folder **Projects** berisi perkenalan (detail + README). Folder **Tools** berisi tool yang langsung berjalan di jendela; daftarnya ada di `runnables` (`src/tools/tools.ts`: id, nama, `size` jendela), dan isinya komponen native yang dirender `ToolWindowFor` di `ToolsDesktop`. Logika tool tetap milik project aslinya (LocalKey: Python dari situs demonya; Calculator: Python dari GitHub Pages repo `calculator`), bukan ditulis ulang. Mengubah aturan hitung Calculator dilakukan di repo `calculator` beserta tes pytest-nya, bukan di sini. Tool yang juga punya demo ditautkan dari detail lewat "Run it here".

1. `src/tools/projects.ts`: tambahkan id ke union `Project['id']` dan entrinya (`repo`, `branch`, `version`, `language`, `format`, `demoUrl` atau `null`, `install.windows` / `install.unix` yang disalin dari README project). Perbarui tes di `projects.test.ts`.
2. `src/styles/globals.css`: blok `.app-tile[data-app='<id>']` (warna ditanyakan ke pengguna). Ikonnya SVG garis di `ProjectTile`.
3. README dibaca saat detail dibuka dari `raw.githubusercontent.com` dan disanitasi DOMPurify. Tautan relatif diubah oleh `absolutize`; jangan memasukkan HTML README tanpa melewati `render()`.

## Konvensi bahasa

Komentar kode, `aria-label`, `title`, teks `sr-only` dan pesan UI ditulis dalam bahasa Indonesia (contoh: "Perkecil ke bar", "Muat ulang"). Nama tes Vitest berbahasa Inggris, mengikuti yang ada. Warna, teks dan susunan Home tidak diubah tanpa diminta.

## Git: commit & push (wajib)

Berlaku untuk semua agent dan semua perubahan, sekecil apa pun.

1. **Sebelum commit & push, tanya dulu** ke pengguna: mau commit & push sendiri, atau agent yang melakukannya? Tunggu jawabannya.
2. Bila pengguna memilih sendiri: jangan jalankan `git commit` atau `git push`. Cukup sebutkan file yang berubah.
3. Bila agent yang melakukannya: **tanya lagi mau diisi apa pesan commit-nya**, lalu pakai pesan itu persis. Jangan mengarang pesan, dan jangan commit sebelum dijawab.
4. Persetujuan hanya berlaku untuk commit & push saat itu. Untuk perubahan berikutnya, tanya lagi.

### Identitas (bila agent yang commit & push)

Author **dan** committer harus `cassieorcasey <sheishirorakki@gmail.com>`. Atur di repo ini (tanpa `--global`):

```bash
git config user.name "cassieorcasey"
git config user.email "sheishirorakki@gmail.com"
git commit -m "<pesan dari pengguna>"
git log -1 --format='%an <%ae> | %cn <%ce>'
```

Variabel lingkungan `GIT_AUTHOR_*` dan `GIT_COMMITTER_*` mengalahkan `git config`. Bila `git log` menampilkan identitas lain, hapus variabel itu, jalankan `git commit --amend --reset-author --no-edit` pada commit yang belum di-push, lalu periksa lagi sebelum push.

### Verifikasi lewat API GitHub (wajib, setelah push)

Jalankan untuk setiap commit yang baru di-push (ganti `HEAD` dengan SHA lain bila lebih dari satu):

```bash
gh api "repos/cassieorcasey/cassandra-home/commits/$(git rev-parse HEAD)" --jq '[.author.login, .committer.login, .commit.author.email, .commit.committer.email]'
```

Hasil yang benar:

```json
["cassieorcasey","cassieorcasey","sheishirorakki@gmail.com","sheishirorakki@gmail.com"]
```

`author.login` harus `cassieorcasey` (id akun 217584528). Tanpa `gh`, pakai `GET https://api.github.com/repos/cassieorcasey/cassandra-home/commits/<sha>` (repo privat perlu autentikasi) atau tool `get_commit` bila tersedia.

Laporkan hasilnya ke pengguna. Bila tidak cocok, atau API tidak bisa diakses, katakan apa adanya dan jangan menyebutnya terverifikasi. Jangan rewrite history atau force push tanpa izin.
