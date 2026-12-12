import type { RectSnapshot } from '../types/os';

// Kompleksitas: Waktu O(1), Ruang O(1)
export function openingOrigin(origin: RectSnapshot | null, viewport: { w: number; h: number }): RectSnapshot {
  if (origin && origin.width > 0 && origin.height > 0) return origin;

  const size = Math.min(64, viewport.w, viewport.h);
  return {
    left: (viewport.w - size) / 2,
    top: (viewport.h - size) / 2,
    width: size,
    height: size,
    borderRadius: 18,
  };
}
