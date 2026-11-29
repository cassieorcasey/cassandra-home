/** Kurva animasi desktop Tools, diambil dari desktop cutefish (window-manager.js, folder-modal.js). */
export const WIN_OPEN = { duration: 0.3, ease: [0.16, 1, 0.3, 1] } as const;
export const WIN_CLOSE = { duration: 0.22, ease: [0.4, 0, 1, 1] } as const;
export const FOLDER_OPEN = { duration: 0.36, ease: [0.22, 1, 0.36, 1] } as const;
export const FOLDER_CLOSE = { duration: 0.27, ease: [0.32, 0.08, 0.24, 1] } as const;
/** pengganti semua animasi saat prefers-reduced-motion */
export const FADE = { duration: 0.12 } as const;
