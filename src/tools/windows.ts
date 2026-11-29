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

// ---- multitask (meniru calculateLayout di window-manager.js cutefish) ----

/** Jendela per layar: 4 di desktop, 2 di ponsel (getZoneCapacity cutefish). */
export const capacity = (mobile: boolean) => (mobile ? 2 : 4);

const MARGIN = 16;
const GAP = 16;
const PHONE_GAP = 8;

/**
 * Kotak otomatis untuk `sizes.length` jendela, urut sesuai urutan buka:
 * 1 = ukuran milik app di tengah (windowRect); 2 = kiri/kanan (ponsel: atas/bawah);
 * 3 = dua di atas + satu selebar penuh di bawah; 4 = grid 2×2. Semua di atas dock.
 */
export function layoutWindows(vp: { w: number; h: number }, sizes: { w: number; h: number }[], mobile: boolean, insets: Insets = NO_INSETS): Rect[] {
  const n = sizes.length;
  if (n === 0) return [];
  if (n === 1) return [windowRect(vp, sizes[0], mobile, insets)];
  const dockTop = vp.h - DOCK_SPACE - insets.bottom;
  if (mobile) {
    const top = PHONE_EDGE + insets.top;
    const fullH = dockTop - top - PHONE_EDGE;
    const w = vp.w - 2 * PHONE_EDGE;
    const halfH = Math.round((fullH - PHONE_GAP) / 2);
    return [
      { x: PHONE_EDGE, y: top, w, h: halfH },
      { x: PHONE_EDGE, y: top + halfH + PHONE_GAP, w, h: fullH - halfH - PHONE_GAP },
    ];
  }
  const top = MARGIN + insets.top;
  const usable = dockTop - top - 8;
  const halfW = Math.round((vp.w - 2 * MARGIN - GAP) / 2);
  const right = MARGIN + halfW + GAP;
  if (n === 2) {
    return [
      { x: MARGIN, y: top, w: halfW, h: usable },
      { x: right, y: top, w: halfW, h: usable },
    ];
  }
  const halfH = Math.round((usable - GAP) / 2);
  const low = top + halfH + GAP;
  const out: Rect[] = [
    { x: MARGIN, y: top, w: halfW, h: halfH },
    { x: right, y: top, w: halfW, h: halfH },
  ];
  if (n === 3) out.push({ x: MARGIN, y: low, w: vp.w - 2 * MARGIN, h: halfH });
  else out.push({ x: MARGIN, y: low, w: halfW, h: halfH }, { x: right, y: low, w: halfW, h: halfH });
  return out;
}

/** Hasil seret: kepala tidak naik di atas 10 px atau turun di bawah tinggi − 80; ≥ 80 px tetap terlihat menyamping. */
export function clampDrag(r: Rect, vp: { w: number; h: number }): Rect {
  return {
    ...r,
    x: Math.min(vp.w - 80, Math.max(80 - r.w, r.x)),
    y: Math.min(vp.h - 80, Math.max(10, r.y)),
  };
}

export type ResizeEdge = 'e' | 'w' | 's' | 'se' | 'sw';
export const MIN_TOOL_WIN = { w: 320, h: 260 };

/** Ubah ukuran dari tepi/sudut; tepi kiri menggeser x supaya tepi kanan diam. Minimum 320×260. */
export function resizeBounds(r: Rect, edge: ResizeEdge, dx: number, dy: number): Rect {
  let { x, w, h } = r;
  if (edge === 'e' || edge === 'se') w = Math.max(MIN_TOOL_WIN.w, r.w + dx);
  if (edge === 'w' || edge === 'sw') {
    w = Math.max(MIN_TOOL_WIN.w, r.w - dx);
    x = r.x + (r.w - w);
  }
  if (edge === 's' || edge === 'se' || edge === 'sw') h = Math.max(MIN_TOOL_WIN.h, r.h + dy);
  return { ...r, x, w, h };
}

/** setClockCentered cutefish: pusat jam ke tengah ruang di atas dock; hanya turun, tidak naik. */
export const clockShift = (dockTop: number, naturalCenter: number, clockH: number) =>
  Math.max(0, Math.max(clockH / 2, dockTop / 2) - naturalCenter);
