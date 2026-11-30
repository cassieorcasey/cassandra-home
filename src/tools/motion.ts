/** Pengganti animasi saat prefers-reduced-motion (dock, isi Projects). Jendela & modal folder memakai
 *  Web Animations API dengan kurva cutefish di ToolWindow.tsx dan FolderModal.tsx. */
export const FADE = { duration: 0.12 } as const;

/** Kurva suite (sama dengan buka/tutup jendela Tools); dipakai IdeaVault untuk kartu dan sheet. */
export const EASE_SUITE = 'cubic-bezier(0.16, 1, 0.3, 1)';
