# Tools Multitask Implementation Plan

> **For agentic workers:** inline execution (pilihan pengguna: Native). Steps use checkbox (`- [ ]`).

**Goal:** Jendela Tools multitask (≤4/2), geser bebas, ubah ukuran tepi/sudut, jam di tengah saat ada jendela.
**Spec:** `docs/superpowers/specs/2026-11-29-tools-multitask-design.md`

## Global Constraints
- Desktop margin 16, gap 16, tinggi pakai = dockTop = vh − 88 − inset bawah; 2 = kiri/kanan setengah; 3 = dua atas + satu bawah penuh; 4 = 2×2; 1 = `windowRect` (ukuran app, tengah).
- Ponsel: tepi 8, gap 8; 1 = penuh; 2 = atas/bawah. Kapasitas 4 / 2; melebihi → jendela terlama ditutup.
- Geser: y ∈ [10, vh − 80]; minimal 80 px tetap terlihat secara horizontal. Ubah ukuran minimum 320×260.
- Perubahan susunan: transisi left/top/width/height 280 ms `cubic-bezier(0.16, 1, 0.3, 1)`; tanpa transisi saat diseret/diubah ukurannya; iframe `pointer-events: none` saat diseret.
- Jam: geser `max(0, max(h/2, dockTop/2) − pusat alami)`; 420 ms kurva yang sama seperti sekarang.
- Esc: modal folder dulu, lalu jendela paling depan.

## Review Focus
1. Menutup satu dari dua jendela: sisanya kembali ke ukuran tunggal, posisi yang digeser tetap.
2. Seret sampai keluar layar: jendela tetap bisa diraih (tidak hilang).
3. Resize di bawah minimum dan ke luar layar.
4. Membuka jendela yang sudah terbuka: dibawa ke depan, tidak dobel.
5. Ponsel dengan 2 jendela + safe area.

### Task 1: Geometri murni (`windows.ts` + tes)
`layoutWindows(vp, n, mobile, insets, size1)`, `clampDrag(rect, vp)`, `resizeBounds(rect, edge, dx, dy, vp)`, `clockShift(dockTop, naturalCenter, clockH)`, `capacity(mobile)`.

### Task 2: UI (ToolsDesktop, ToolWindow, CSS) + tes browser `tbmulti.py`
### Task 3: Dokumentasi + suite penuh + review akhir
