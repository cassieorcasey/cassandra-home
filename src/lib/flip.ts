export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

// Hindari scale(0) saat kotak berukuran 0 px.
export const MIN_SCALE = 0.04;

const round = (n: number) => Math.round(n * 1000) / 1000;

// Memerlukan transform-origin: 0 0 pada elemen target.
export function boxTransform(base: Box, to: Box): string {
  const sx = Math.max(MIN_SCALE, to.width / Math.max(1, base.width));
  const sy = Math.max(MIN_SCALE, to.height / Math.max(1, base.height));
  return `translate(${round(to.left - base.left)}px, ${round(to.top - base.top)}px) scale(${round(sx)}, ${round(sy)})`;
}

export const IDENTITY = 'translate(0px, 0px) scale(1, 1)';

export const sameBox = (a: Box, b: Box) => a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height;

export function cancelAnimations(el: Element) {
  for (const a of el.getAnimations()) a.cancel();
}
