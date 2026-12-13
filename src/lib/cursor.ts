import type { Box } from './flip';

/** Tarikan magnetik maksimal pada tombol/node interaktif (px). */
export const CURSOR_MAX_PULL = 3;

/** Konstanta waktu pelambatan halo kursor (ms), tidak bergantung frame rate. */
export const CURSOR_FOLLOW_MS = 65;

/**
 * Satu langkah halo kursor menyusul pointer secara eksponensial;
 * langsung menempel bila jarak sisa < 0,4 px supaya loop rAF berhenti saat kursor diam.
 */
export function cursorStep(cur: { x: number; y: number }, target: { x: number; y: number }, dtMs: number): { x: number; y: number } {
  const k = 1 - Math.exp(-Math.max(0, dtMs) / CURSOR_FOLLOW_MS);
  const x = cur.x + (target.x - cur.x) * k;
  const y = cur.y + (target.y - cur.y) * k;
  return Math.hypot(target.x - x, target.y - y) < 0.4 ? { ...target } : { x, y };
}

/**
 * Koordinat kilau specular relatif terhadap kiri-atas kartu (dijepit ke batas kartu).
 */
export function specularCoords(px: number, py: number, box: Box): { x: number; y: number } {
  const x = Math.min(Math.max(px - box.left, 0), Math.max(0, box.width));
  const y = Math.min(Math.max(py - box.top, 0), Math.max(0, box.height));
  return { x, y };
}

/**
 * Pergeseran magnetik lembut (maksimal `maxPull` px) ke arah pointer di dalam kotak elemen.
 */
export function magneticOffset(px: number, py: number, box: Box, maxPull = CURSOR_MAX_PULL): { x: number; y: number } {
  if (box.width <= 0 || box.height <= 0 || maxPull <= 0) return { x: 0, y: 0 };
  const rx = Math.min(1, Math.max(-1, (px - (box.left + box.width / 2)) / (box.width / 2)));
  const ry = Math.min(1, Math.max(-1, (py - (box.top + box.height / 2)) / (box.height / 2)));
  return {
    x: Math.round(rx * maxPull * 10) / 10,
    y: Math.round(ry * maxPull * 10) / 10,
  };
}
