/**
 * Kurva jendela Home, sama dengan desktop cutefish (window-manager.js) dan jendela Tools:
 * satu kurva, durasi pendek, dijalankan Web Animations API pada transform + opacity saja
 * (compositor), sehingga tetap mulus walau thread utama sibuk memuat iframe.
 */
export const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
/** Kurva yang sama sebagai array (untuk `motion`). */
export const EASE_ARR = [0.16, 1, 0.3, 1] as const;

export const WINDOW_MORPH = {
  /** buka: dari kartu/tab ke jendela (opacity 0.2 → 1) */
  openMs: 280,
  /** minimize: dari jendela ke tab di bar */
  closeMs: 280,
  /** jendela lain bergeser/berubah ukuran ke selnya yang baru */
  layoutMs: 280,
  /** pengganti morph saat prefers-reduced-motion */
  reducedFadeMs: 120,
} as const;

/** Geser layar (windows-stage cutefish: translateX 420 ms). */
export const SCREEN_MS = 420;

/**
 * Menutup app di Home: jendela pudar + mengecil ke 0.85 di tempatnya, sama dengan jendela Tools
 * (cutefish window-manager.js), tanpa morph ke kartu.
 */
export const WINDOW_CLOSE = { scale: 0.85, ms: 220, ease: EASE_ARR } as const;
