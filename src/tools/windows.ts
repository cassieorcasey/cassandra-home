/** Geometri jendela desktop Tools (tanpa React). */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Ruang bawah yang disisakan untuk dock saat jendela terbuka (dock 64 + jarak 12 + 12). */
export const DOCK_SPACE = 88;
const EDGE = 16;
const PHONE_EDGE = 8;

/** Safe area (poni & indikator Home iPhone, env(safe-area-inset-*)). */
export interface Insets {
  top: number;
  bottom: number;
}
const NO_INSETS: Insets = { top: 0, bottom: 0 };

/** Kotak jendela: ukuran milik app, dijepit ke ruang yang ada, di tengah di atas dock dan di luar safe area. */
export function windowRect(vp: { w: number; h: number }, size: { w: number; h: number }, mobile: boolean, insets: Insets = NO_INSETS): Rect {
  const { top, bottom } = insets;
  if (mobile) return { x: PHONE_EDGE, y: PHONE_EDGE + top, w: vp.w - 2 * PHONE_EDGE, h: vp.h - 2 * PHONE_EDGE - DOCK_SPACE - top - bottom };
  const w = Math.min(size.w, vp.w - 2 * EDGE);
  const h = Math.min(size.h, vp.h - DOCK_SPACE - 2 * EDGE - top - bottom);
  return { x: Math.round((vp.w - w) / 2), y: Math.max(EDGE + top, Math.round((vp.h - DOCK_SPACE - bottom - h + top) / 2)), w, h };
}

/**
 * Transform awal (origin di tengah) supaya jendela tampak berangkat dari kotak ikon, seperti
 * desktop cutefish: geser ke pusat ikon, skala = rasio ukuran (minimum 0.04).
 */
export function growFrom(origin: Rect, target: Rect) {
  return {
    x: origin.x + origin.w / 2 - (target.x + target.w / 2),
    y: origin.y + origin.h / 2 - (target.y + target.h / 2),
    scaleX: Math.max(0.04, origin.w / target.w),
    scaleY: Math.max(0.04, origin.h / target.h),
  };
}
