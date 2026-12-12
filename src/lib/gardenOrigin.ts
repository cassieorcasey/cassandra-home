import type { Box } from './flip';
import type { RectSnapshot } from '../types/os';

// Kompleksitas: Waktu O(1), Ruang O(1)
export function gardenOrigin(box: Box, viewport: { w: number; h: number }): RectSnapshot | null {
  const { left, top, width, height } = box;
  if (
    ![left, top, width, height].every(Number.isFinite) ||
    width <= 0 || height <= 0 ||
    left + width <= 0 || top + height <= 0 ||
    left >= viewport.w || top >= viewport.h
  ) return null;

  return { left, top, width, height, borderRadius: 0 };
}
