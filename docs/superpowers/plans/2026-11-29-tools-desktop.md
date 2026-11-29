# Tools Desktop Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven
> development (recommended) or inline execution to implement this plan
> task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tab pil Apps | Tools di Home → dialog pengalihan → halaman `/cassandra-home/tools/` bergaya desktop cutefish (jam real-time, folder Projects, detail LocalKey dengan README).

**Architecture:** Halaman HTML kedua di Vite (multi-page). Logika murni (jam, katalog, tautan README) di `src/tools/*.ts` dengan tes Vitest; UI React di `src/tools/` memakai ulang token, `Squiggle` dan gaya `.app-tile`. Home hanya mendapat tab pil dan dialog.

**Tech Stack:** React 19, TypeScript 7, Vite 8 (`build.rolldownOptions.input`), motion 14, `marked` 18 + `dompurify` 3.

**Spec:** `docs/superpowers/specs/2026-11-29-tools-desktop-design.md`

## Global Constraints

- Aturan `AGENTS.md` berlaku: `npm test`, `npm run lint` (0 error/0 warning), `npm run build` wajib lolos; `import type`; tanpa `enum`.
- Tidak ada warna baru di Home. Swatch LocalKey = `#d4fdeb` (pola tint seperti Subset: `rgba(212, 253, 235, 0.65)` / glow `0.45`).
- Base `/cassandra-home/`; aset dan tautan antarhalaman lewat `import.meta.env.BASE_URL`.
- Hitung mundur dialog 3 dtk; zona WIB `Asia/Jakarta`, WITA `Asia/Makassar`, WIT `Asia/Jayapura`.
- Teks UI Tools berbahasa Inggris; `aria-label` berbahasa Indonesia.
- Reduced motion: dialog tanpa pindah otomatis; panel fade tanpa skala. Lite: tanpa grain/blur.

## Review Focus

1. Jam di pergantian menit (mis. 07:59:59.9 → 08:00) dan setelah tab kembali dari latar: harus menunjukkan menit yang benar, tanpa tertinggal satu menit.
2. Dialog ditutup (Esc/backdrop/Nanti saja) saat hitung mundur berjalan: tidak boleh tetap pindah halaman.
3. README gagal dimuat (offline/404): pesan + tautan GitHub, bukan panel kosong.
4. Tautan dan gambar relatif di README (`docs/USAGE.md`, `LICENSE`): diarahkan ke GitHub, bukan ke `/cassandra-home/tools/docs/...`.
5. Membuka `/cassandra-home/tools/` langsung (tanpa lewat Home): halaman tampil lengkap di build produksi.

---

### Task 1: Logika jam

**Files:** Create `src/tools/clock.ts`, Test `src/tools/clock.test.ts`

**Interfaces — Produces:**
- `type ZoneLabel = 'WIB' | 'WITA' | 'WIT'`; `ZONES: readonly { label: ZoneLabel; tz: string }[]`
- `nextZone(z: ZoneLabel): ZoneLabel` (WIB→WITA→WIT→WIB)
- `formatClock(d: Date, z: ZoneLabel): { time: string; date: string }`: `time` 24 jam `HH:MM`, `date` = `'<Weekday>, <Month> <D>, <YYYY> • <label>'` (locale `en-US`)
- `msToNextMinute(nowMs: number): number` (1..60000)

- [ ] Tes: `formatClock(new Date('2026-11-29T00:47:30Z'),'WIB')` → `{time:'07:47', date:'Sunday, November 29, 2026 • WIB'}`; WITA → `'08:47'`; WIT → `'09:47'`; `2026-11-29T16:59:59Z` WIB → `'23:59'` dan tanggal 29; `17:00:00Z` WIB → `'00:00'` tanggal Monday, November 30.
- [ ] Tes: `msToNextMinute(Date.UTC(2026,10,29,0,47,59,900))` → `100`; detik 0 tepat → `60000`.
- [ ] Tes: `nextZone` siklus tiga.
- [ ] Jalankan (`npx vitest run src/tools/clock.test.ts`) → FAIL, implementasi (`Intl.DateTimeFormat` dengan `timeZone`, `hourCycle: 'h23'`), → PASS.

### Task 2: Katalog project dan tautan README

**Files:** Create `src/tools/projects.ts`, `src/tools/readme.ts`, Test `src/tools/projects.test.ts`, `src/tools/readme.test.ts`

**Interfaces — Produces:**
- `interface Project { id: 'localkey'; name; tagline; repo: 'cassieorcasey/localkey'; branch: 'main'; version: '0.1.0'; language: 'Python 3.10+'; format: 'CLI + web demo'; demoUrl: 'https://cassieorcasey.github.io/localkey/'; install: { windows: string; unix: string } }` — `install` disalin dari README LocalKey (blok PowerShell dan bash, termasuk `git clone`/`cd` bila perlu).
- `projects: readonly Project[]` (satu: LocalKey, tagline "Password generator that refuses weak passwords.")
- `searchProjects(list, q): Project[]` — tanpa beda huruf besar/kecil, cocokkan `name` + `tagline`; `q` kosong/spasi → semua.
- `readmeUrl(p): string` → `https://raw.githubusercontent.com/<repo>/<branch>/README.md`
- `zipUrl(p)` → `https://github.com/<repo>/archive/refs/heads/<branch>.zip`; `repoUrl(p)` → `https://github.com/<repo>`
- `absolutize(href, p, kind: 'link' | 'image'): string` — `http(s):`, `mailto:`, `#…` tetap; relatif → link `https://github.com/<repo>/blob/<branch>/<path>`, image `https://raw.githubusercontent.com/<repo>/<branch>/<path>`; `./` dan `/` di depan dibuang.

- [ ] Tes `searchProjects`: `'key'` → [LocalKey]; `'PASSWORD'` → [LocalKey]; `'xyz'` → []; `'  '` → semua.
- [ ] Tes `absolutize`: `'docs/USAGE.md'` link → `https://github.com/cassieorcasey/localkey/blob/main/docs/USAGE.md`; `'./LICENSE'` → `…/blob/main/LICENSE`; `'img/a.png'` image → `https://raw.githubusercontent.com/cassieorcasey/localkey/main/img/a.png`; `'https://pyodide.org'` tetap; `'#install'` tetap.
- [ ] Tes `readmeUrl`/`zipUrl` nilai persis.
- [ ] RED → implementasi → GREEN.

### Task 3: Halaman Tools (multi-page) dengan wallpaper, jam, folder

**Files:** Create `tools/index.html`, `src/tools/main.tsx`, `src/tools/ToolsDesktop.tsx`, `src/tools/Clock.tsx`, `src/tools/Wallpaper.tsx`, `src/styles/tools.css`; Modify `vite.config.ts`

- `vite.config.ts`: `build.rolldownOptions.input = { main: resolve(__dirname,'index.html'), tools: resolve(__dirname,'tools/index.html') }` (`__dirname` via `fileURLToPath(new URL('.', import.meta.url))`).
- `tools/index.html`: salinan head `index.html` (font, meta, favicon) dengan `<title>Tools · cassandra.suite</title>`, `<script type="module" src="/src/tools/main.tsx">`; `main.tsx` mengimpor `globals.css` + `tools.css` dan probe lite yang sama (pindahkan probe ke `src/lib/perfProbe.ts`, dipanggil kedua entri).
- `Clock`: state `{now, zone}`; zona awal dari `localStorage['tools.zone']` (try/catch), timer `setTimeout(msToNextMinute(Date.now()))` berantai, `visibilitychange` → set ulang. Tombol tanggal (`aria-label="Ganti zona waktu, sekarang WIB"`) memanggil `nextZone`.
- `Wallpaper`: SVG penuh layar, 3 lapis bukit + lingkaran matahari, warna dari variabel CSS di `tools.css` (`--hill-1..3`, `--sun`) yang diturunkan dari token yang ada (`--swatch-subset`, `--swatch-conway`, `--swatch-synthesis`, `--surface`). Grain dari `.wallpaper::after` tidak dipakai.
- `ToolsDesktop`: tombol Home (`<a href={BASE_URL}>`, `aria-label="Kembali ke Home"`), `Clock`, folder Projects (`<button>` kartu persegi + label), state `panelOpen`.
- [ ] Verifikasi: `npm run build` → ada `dist/tools/index.html`; `npm run preview` → `/cassandra-home/tools/` menampilkan jam dan folder; zona berganti saat diklik dan bertahan setelah reload.

### Task 4: Panel Projects dan detail LocalKey

**Files:** Create `src/tools/ProjectsPanel.tsx`, `src/tools/ProjectDetail.tsx`, `src/tools/Readme.tsx`, `src/tools/ProjectTile.tsx`; Modify `src/styles/tools.css`, `src/styles/globals.css` (blok `.app-tile[data-app='localkey']`); `npm i marked dompurify`

- `ProjectTile`: `<span className="app-tile" data-app={id}>` berisi SVG kunci (garis, `currentColor`), ukuran mengikuti `.app-tile img`.
- Panel: `role="dialog" aria-modal="true" aria-label="Projects"`, fokus ke kolom cari saat buka, Esc/× menutup dan mengembalikan fokus ke folder; halaman `catalog | detail` di state; kartu unggulan + daftar dari `searchProjects`.
- Detail: ← Kembali, fakta (Version/Language/Format), tablist Web | Windows | macOS/Linux (panah kiri/kanan berpindah tab), Web = tautan "Try the demo" (`target="_blank" rel="noopener"`), lainnya = `<pre>` perintah + tombol salin (`navigator.clipboard.writeText`, status "Copied" 1,5 dtk), tombol "Download ZIP" dan "View on GitHub".
- `Readme`: `fetch(readmeUrl)` saat detail dibuka (dibatalkan dengan `AbortController` saat ditutup); render `marked` dengan renderer link/image memanggil `absolutize`, lalu `DOMPurify.sanitize`; tautan eksternal `target="_blank" rel="noopener"`. Tiga keadaan: memuat (kerangka), gagal (teks "Couldn't load the README." + tautan GitHub), berhasil.
- [ ] Verifikasi browser: katalog → detail → README tampil (dengan respons di-mock dan tanpa mock); kegagalan (route abort) menampilkan pesan; tautan `docs/USAGE.md` mengarah ke GitHub.

### Task 5: Tab pil Home dan dialog pengalihan

**Files:** Create `src/components/os/ToolsGate.tsx`; Modify `src/components/os/Launchpad.tsx`, `src/components/ui/Squiggle.tsx` (ekspor `WAVE_D`), `src/styles/globals.css`

- Tab pil di antara `.prompt` dan `.quick-apps`: `role="tablist"`, Apps `aria-selected="true"` (tidak melakukan apa-apa), Tools membuka `ToolsGate`. Token warna yang ada saja.
- `ToolsGate`: backdrop + kotak dialog (`role="dialog"`, `aria-modal`, `aria-labelledby`), Squiggle progres (`pathLength` 0→1 selama 3 dtk, linear), angka 3→1, tombol "Buka sekarang" (`aria-label`) dan "Not now". Timer satu `setTimeout(3000)` → `location.assign(BASE_URL + 'tools/')`; ditutup → `clearTimeout`. Reduced motion: tanpa timer, tanpa animasi. Saat terbuka, tambahkan `<link rel="prefetch" href={BASE_URL + 'tools/'}>`.
- Launchpad tetap `memo`; state dialog lokal di Launchpad (props Launchpad tidak berubah).
- [ ] Verifikasi browser: klik Tools → dialog, 3 dtk → URL `/cassandra-home/tools/`; Esc di detik ke-1 → tetap di Home setelah 4 dtk; reduced motion → tidak pindah sendiri; Home lain (kartu, bar, morph) tetap lulus `tb*.py`.

### Task 6: Dokumentasi dan verifikasi akhir

**Files:** Modify `AGENTS.md` (halaman Tools: entri multi-page, `src/tools/`, z-index panel/dialog, langkah menambah project), `README.md` (bagian Tools)

- [ ] `npm test`, `npm run lint`, `npm run build` lolos; seluruh `tb*.py` + tes browser Tools lulus; cek 1440×900, 768, 390.
