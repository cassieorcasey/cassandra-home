/** Kotak di layar (koordinat viewport atau koordinat lapisan yang sama). */
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Skala terkecil yang dipakai (cutefish: 0.04), supaya kotak 0 px tidak menghasilkan scale(0). */
export const MIN_SCALE = 0.04;

const round = (n: number) => Math.round(n * 1000) / 1000;

/**
 * Transform (dengan `transform-origin: 0 0`) yang membuat elemen bertata letak `base` tampak
 * menempati `to`: geser lalu skala. Dipakai untuk animasi FLIP dan morph kartu ↔ jendela.
 */
export function boxTransform(base: Box, to: Box): string {
  const sx = Math.max(MIN_SCALE, to.width / Math.max(1, base.width));
  const sy = Math.max(MIN_SCALE, to.height / Math.max(1, base.height));
  return `translate(${round(to.left - base.left)}px, ${round(to.top - base.top)}px) scale(${round(sx)}, ${round(sy)})`;
}

export const IDENTITY = 'translate(0px, 0px) scale(1, 1)';

/** Dua kotak sama persis (tanpa animasi yang perlu dijalankan). */
export const sameBox = (a: Box, b: Box) => a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height;

/** Hentikan semua animasi Web Animations API pada elemen (cutefish: cancelElementAnimations). */
export function cancelAnimations(el: Element) {
  for (const a of el.getAnimations()) a.cancel();
}
