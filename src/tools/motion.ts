/** Kurva animasi desktop Tools, diambil dari desktop cutefish (window-manager.js); modal folder memakai kurvanya sendiri di FolderModal.tsx (folder-modal.js). */
export const WIN_OPEN = { duration: 0.3, ease: [0.16, 1, 0.3, 1] } as const;
export const WIN_CLOSE = { duration: 0.22, ease: [0.4, 0, 1, 1] } as const;
/** pengganti semua animasi saat prefers-reduced-motion */
export const FADE = { duration: 0.12 } as const;
