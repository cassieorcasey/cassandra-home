/**
 * Koreografi "Kabut terangkat" saat desktop Projects dimuat: tirai lavender luruh menjadi mist,
 * bukit naik bergiliran dari belakang ke depan, lalu matahari, jam, dan folder.
 * Wallpaper.tsx menjalankan veil/bukit/matahari (WAAPI); jeda jam & folder dipasang ToolsDesktop
 * sebagai variabel CSS untuk keyframes `tools-in` di tools.css.
 */
export const ARRIVAL = {
  veilMs: 560,
  hillMs: 640,
  hillStagger: 70,
  sunDelay: 200,
  sunMs: 640,
  clockDelay: 260,
  folderDelay: 380,
  folderStagger: 60,
  /** durasi `tools-in` (jam & folder) di tools.css */
  riseMs: 520,
  /** jarak naik bukit (satuan viewBox wallpaper) */
  hillLift: 48,
} as const;

export type ArrivalTarget = 'veil' | 'hill3' | 'hill2' | 'hill1' | 'sun' | 'clock' | 'folder1' | 'folder2' | 'folder3';
export type ArrivalStep = { target: ArrivalTarget; delay: number; duration: number };

/** Jadwal lengkap, urut menurut waktu mulai. */
export function arrivalSchedule(): ArrivalStep[] {
  const a = ARRIVAL;
  return [
    { target: 'veil', delay: 0, duration: a.veilMs },
    { target: 'hill3', delay: 0, duration: a.hillMs },
    { target: 'hill2', delay: a.hillStagger, duration: a.hillMs },
    { target: 'hill1', delay: 2 * a.hillStagger, duration: a.hillMs },
    { target: 'sun', delay: a.sunDelay, duration: a.sunMs },
    { target: 'clock', delay: a.clockDelay, duration: a.riseMs },
    { target: 'folder1', delay: a.folderDelay, duration: a.riseMs },
    { target: 'folder2', delay: a.folderDelay + a.folderStagger, duration: a.riseMs },
    { target: 'folder3', delay: a.folderDelay + 2 * a.folderStagger, duration: a.riseMs },
  ];
}
