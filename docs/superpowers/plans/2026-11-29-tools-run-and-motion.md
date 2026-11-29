# Tools: Run LocalKey + cutefish Motion — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: inline execution (pilihan pengguna: Native). Steps use checkbox (`- [ ]`).

**Goal:** Folder **Tools** di desktop berisi tool yang langsung berjalan (LocalKey) di jendela yang tumbuh dari ikonnya; Projects menjadi jendela dengan animasi yang sama; dock + jam turun saat ada jendela.

**Architecture:** Geometri murni (`windowRect`, `growFrom`) di `src/tools/windows.ts` dengan tes Vitest. UI: `ToolWindow` (jendela generik dengan animasi motion), `FolderModal` (daftar tool, tumbuh dari kartu folder), `Dock`, dan isi Projects yang dipindah dari `ProjectsPanel` ke `ProjectsContent`. State desktop di `ToolsDesktop`: `win`, `folderOpen`, `origin`.

**Spec:** `docs/superpowers/specs/2026-11-29-tools-desktop-design.md` (Revisi 1)

## Global Constraints
- Buka jendela: dari kotak ikon (translate+scale, opacity 0.2) ke target, 300 ms `cubic-bezier(0.16, 1, 0.3, 1)`; tutup `scale(0.85)` + opacity 0, 220 ms. Modal folder: buka 360 ms `cubic-bezier(0.22, 1, 0.36, 1)`, tutup 270 ms. Jam turun 420 ms `cubic-bezier(0.22, 1, 0.36, 1)`.
- Reduced motion: semua jadi fade 120 ms tanpa transform.
- Satu jendela sekaligus; Esc menutup lapisan teratas (modal → jendela); fokus kembali ke ikon asal.
- Ukuran jendela LocalKey 480×680, dijepit ke ruang yang ada (desktop: margin 16 atas/samping, bawah menyisakan dock 88; ponsel: tepi 8).
- AGENTS.md: label aria Indonesia, tanpa warna baru, lint 0.

## Review Focus
1. Membuka tool saat jendela lain terbuka: jendela lama tertutup, yang baru tumbuh dari ikon yang dipencet.
2. Viewport lebih kecil dari ukuran jendela (390×844, 768×600): jendela tetap di dalam layar, tidak menutupi dock.
3. LocalKey tidak termuat (offline): placeholder tidak menggantung selamanya.
4. Fokus dan Esc berlapis (modal di atas jendela).
5. Klik cepat dua kali pada ikon tidak membuka dua jendela.

### Task 1: Geometri jendela (`src/tools/windows.ts` + tes)
- `windowRect(vp:{w,h}, size:{w,h}, mobile:boolean): Rect` — ponsel `{x:8,y:8,w:vp.w-16,h:vp.h-16-DOCK_SPACE}`; desktop: lebar `min(size.w, vp.w-32)`, tinggi `min(size.h, vp.h-16-DOCK_SPACE-16)`, tengah horizontal, `y = max(16, (vp.h-DOCK_SPACE-h)/2)`. `DOCK_SPACE = 88`.
- `growFrom(origin:Rect, target:Rect): {x,y,scaleX,scaleY}` — selisih pusat dan rasio ukuran (skala minimum 0.04, seperti cutefish).
- Tes: 1440×900 → `{x:480,y:66,w:480,h:680}`; 1440×700 → tinggi 580; 390×844 ponsel → `{x:8,y:8,w:374,h:740}`; `growFrom` ikon 50 px di (100,100) ke target di atas → nilai persis.

### Task 2: Komponen jendela, folder modal, dock, desktop
- `src/tools/tools.ts`: registri `runnables` (`{ id:'localkey', name, tagline, url, size }`).
- `ToolWindow`, `FolderModal`, `Dock`, `ProjectsContent` (dari `ProjectsPanel`, slide katalog↔detail), `AppFrame` (iframe + placeholder + batas waktu 20 dtk).
- `ToolsDesktop`: folder Projects dan Tools; `has-window` menggeser jam dan menampilkan dock; masuk bertahap.
- [ ] Tes browser `tbtools2.py` (RED dulu): folder Tools → modal → LocalKey → jendela dengan iframe LocalKey; frame pertama dekat ikon; dock tampil & jam bergeser; Esc menutup; Projects sebagai jendela; "Run it here"; reduced motion; ponsel.

### Task 3: Docs + verifikasi
- AGENTS.md (z-index halaman Tools, menambah tool yang bisa dijalankan), README; suite penuh; review akhir.
