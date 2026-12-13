import type { AppId } from '../types/os';
import type { Box } from './flip';

export type SpaceTab = 'vault' | 'projects';

/** Durasi & jeda transisi Home (ms); seluruhnya hanya memakai transform dan opacity. */
export const HOME_MOTION = {
  contourMs: 620,
  contourStepMs: 55,
  heroLineMs: 560,
  heroLineStepMs: 75,
  gardenBloomMs: 480,
  gardenBloomStepMs: 45,
  gardenBaseDelayMs: 120,
  flipMs: 440,
  flipStepMs: 22,
  traySlideMs: 240,
  detailSwapMs: 180,
  revealMs: 520,
} as const;

/** Urutan masuk node Garden dari pusat ke tepi. */
export const GARDEN_BLOOM_ORDER: readonly AppId[] = ['conway', 'lemma', 'synthesis', 'subset', 'wishy'];

/** Jeda cincin kontur (indeks 0 = terluar, count - 1 = terdalam): mulai dari dalam ke luar. */
export function contourRingDelay(index: number, count = 5): number {
  const clamped = Math.max(0, Math.min(count - 1, index));
  return (count - 1 - clamped) * HOME_MOTION.contourStepMs;
}

/** Jeda mekar tiap node Garden berdasarkan id app (ms). */
export function gardenBloomDelay(id: AppId): number {
  const rank = GARDEN_BLOOM_ORDER.indexOf(id);
  const pos = rank === -1 ? GARDEN_BLOOM_ORDER.length : rank;
  return HOME_MOTION.gardenBaseDelayMs + pos * HOME_MOTION.gardenBloomStepMs;
}

/** Arah geser Live Tray: +1 ke kanan (Vault → Projects), -1 ke kiri (Projects → Vault), 0 tetap. */
export function trayDirection(from: SpaceTab, to: SpaceTab): -1 | 0 | 1 {
  if (from === to) return 0;
  return to === 'projects' ? 1 : -1;
}

/** Apakah kotak elemen berukuran valid dan sedang terlihat di viewport saat ini. */
export function inViewport(box: Box, vw: number, vh: number): boolean {
  if (box.width <= 0 || box.height <= 0 || vw <= 0 || vh <= 0) return false;
  return box.left + box.width > 0 && box.left < vw && box.top + box.height > 0 && box.top < vh;
}
