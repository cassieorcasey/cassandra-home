import type { Box } from './flip';

/**
 * Halaman Vault (murni): ajakan yang mengikuti waktu & app yang masih berjalan, dan posisi
 * sorot cahaya kursor di area desk.
 */

/** Sapaan menurut jam lokal: pagi 5–11, siang 12–17, selain itu malam. */
const partOfDay = (hour: number) => (hour >= 5 && hour <= 11 ? 'morning' : hour >= 12 && hour <= 17 ? 'afternoon' : 'evening');

/** Teks ajakan di atas ikon. Ada app berjalan → sambut kembali dengan namanya. */
export function promptFor(hour: number, runningName: string | null): string {
  if (runningName) return `Welcome back, ${runningName} is still open.`;
  return `Good ${partOfDay(hour)}, which app are you opening?`;
}

/** Diameter lapisan sorot (px); CSS `.desk-light` memakai ukuran yang sama. */
export const LIGHT_SIZE = 420;

/** Translate lapisan sorot agar pusatnya di kursor, dijepit ke dalam area desk. */
export function lightOffset(px: number, py: number, area: Box): { x: number; y: number } {
  const x = Math.min(Math.max(px - area.left, 0), area.width);
  const y = Math.min(Math.max(py - area.top, 0), area.height);
  return { x: x - LIGHT_SIZE / 2, y: y - LIGHT_SIZE / 2 };
}

/** Konstanta waktu pelambatan sorot (ms): ±63% jarak tertutup tiap 70 ms, tiba < 400 ms. */
export const LIGHT_FOLLOW_MS = 70;

/**
 * Satu langkah sorot menyusul kursor (pelambatan eksponensial, tidak bergantung frame rate):
 * frame panjang tidak melewati kursor, dan sisa < 0,5 px langsung ditempelkan supaya loop berhenti.
 */
export function followStep(cur: { x: number; y: number }, target: { x: number; y: number }, dtMs: number): { x: number; y: number } {
  const k = 1 - Math.exp(-Math.max(0, dtMs) / LIGHT_FOLLOW_MS);
  const x = cur.x + (target.x - cur.x) * k;
  const y = cur.y + (target.y - cur.y) * k;
  return Math.hypot(target.x - x, target.y - y) < 0.5 ? { ...target } : { x, y };
}
