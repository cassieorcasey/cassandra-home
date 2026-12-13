import type { ProjectId } from '../tools/projects';

export const DEFAULT_PILE_ORDER: readonly ProjectId[] = ['localkey', 'ideavault', 'calculator'];

export interface PileSlotStyle {
  x: string;
  y: string;
  rotate: string;
  scale: number;
  zIndex: number;
}

const SLOTS: readonly PileSlotStyle[] = [
  { x: '0px', y: '0px', rotate: '0deg', scale: 1, zIndex: 30 },
  { x: '28px', y: '-24px', rotate: '2.2deg', scale: 0.96, zIndex: 20 },
  { x: '-22px', y: '26px', rotate: '-2.6deg', scale: 0.93, zIndex: 10 },
];

/**
 * Memindahkan `target` ke posisi paling depan (indeks 0) sambil mempertahankan
 * urutan relatif item lainnya.
 */
export function bringToFront(order: readonly ProjectId[], target: ProjectId): ProjectId[] {
  const index = order.indexOf(target);
  if (index <= 0) return [...order];
  return [target, ...order.slice(0, index), ...order.slice(index + 1)];
}

/**
 * Memutar tumpukan maju (`direction = 1`: depan pindah ke belakang) atau mundur
 * (`direction = -1`: belakang naik ke depan).
 */
export function cyclePile(order: readonly ProjectId[], direction: 1 | -1 = 1): ProjectId[] {
  if (order.length <= 1) return [...order];
  if (direction === 1) return [...order.slice(1), order[0]];
  return [order[order.length - 1], ...order.slice(0, -1)];
}

/** Mengembalikan koordinat deterministik untuk kedalaman tumpukan (dijepit ke 0..2). */
export function getSlotStyle(stackIndex: number): PileSlotStyle {
  const clamped = Math.max(0, Math.min(SLOTS.length - 1, stackIndex));
  return SLOTS[clamped];
}
