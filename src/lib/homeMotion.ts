import type { AppId } from '../types/os';
import type { Box } from './flip';

export type SpaceTab = 'vault' | 'projects';

/**
 * Koreografi gerak halaman Home ("Paper Unfold & Constellation Bloom" + Live Tray):
 * semua durasi singkat (< 0,85 dtk total) dan hanya menganimasikan transform + opacity (compositor).
 */
export const HOME_MOTION = {
  /** cincin kontur mengembang dari dalam ke luar */
  contourMs: 620,
  contourStepMs: 55,
  /** baris judul Hero terangkat dari mask */
  heroLineMs: 560,
  heroLineStepMs: 75,
  /** 5 node Garden mekar dari tengah ke tepi */
  gardenBloomMs: 480,
  gardenBloomStepMs: 45,
  gardenBaseDelayMs: 120,
  /** Constellation FLIP ikon app saat berpindah Home ↔ Vault */
  flipMs: 440,
  flipStepMs: 22,
  /** geser isi Live Tray sesuai arah tab Vault ↔ Projects */
  traySlideMs: 240,
  /** tukar kartu indeks saat mengganti app/folder di Live Tray */
  detailSwapMs: 180,
  /** munculnya seksi saat di-scroll ("Unstacking Paper") */
  revealMs: 520,
} as const;

/** Urutan mekar node Garden: mulai dari pusat (conway) mengikuti cincin kontur, lalu mengelilingi. */
export const GARDEN_BLOOM_ORDER: readonly AppId[] = ['conway', 'lemma', 'synthesis', 'subset', 'wishy'];

/**
 * Jeda tiap cincin kontur (`.suite-contours i`, indeks 0 = terluar, count - 1 = terdalam):
 * mekar dari dalam ke luar seperti riak di atas kertas.
 */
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
