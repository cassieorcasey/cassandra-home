import { useEffect, useState } from 'react';
import type { Rect } from './useWindowManager';
import { BAR_H } from '../lib/taskbar';

export { BAR_H };

export const MOBILE_MAX = 767;
/** Jarak jendela desktop dari tepi bawah viewport (di atas Multitask Bar + safe area). */
const STAGE_MARGIN = 12;
/** Tinggi satu baris Multitask Bar dan ruang yang disisakan stage di bawahnya (bar + jarak). */
export const BAR_RESERVED = BAR_H + 24;

function probe(id: string) {
  const el = document.getElementById(id);
  return el ? el.getBoundingClientRect().height : 0;
}

function read() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  return { w, h, mobile: w <= MOBILE_MAX, sab: probe('safe-probe'), sat: probe('safe-probe-top') };
}

export type Viewport = ReturnType<typeof read>;

export function useViewport() {
  const [vp, setVp] = useState(read);
  useEffect(() => {
    const on = () => setVp(read());
    window.addEventListener('resize', on);
    on();
    return () => window.removeEventListener('resize', on);
  }, []);
  return vp;
}

/**
 * Ruang pulau sistem di atas (.island): tinggi + jarak atas + napas. Desktop 40 + 10 + 6,
 * ponsel 36 + 6 + 6 (ponsel ditambah safe area atas). Pasangan CSS: `--island-space`.
 */
export const ISLAND_RESERVED_DESKTOP = 56;
export const ISLAND_RESERVED_MOBILE = 48;
export const islandReserve = (mobile: boolean) => (mobile ? ISLAND_RESERVED_MOBILE : ISLAND_RESERVED_DESKTOP);

/** Area Center Stage untuk ukuran layar saat ini. Semua mode menyisakan ruang pulau di atas. */
export function stageRect(vp: Viewport, expanded: boolean): Rect {
  // ponsel: dari bawah pulau (di bawah poni) sampai di atas indikator Home (env(safe-area-inset-*))
  if (vp.mobile) {
    const y = vp.sat + ISLAND_RESERVED_MOBILE;
    return { x: 0, y, w: vp.w, h: vp.h - y - vp.sab - BAR_RESERVED };
  }
  const y = ISLAND_RESERVED_DESKTOP;
  if (expanded) return { x: 8, y, w: vp.w - 16, h: vp.h - y - 8 - vp.sab - BAR_RESERVED };
  return { x: 24, y, w: vp.w - 48, h: vp.h - y - STAGE_MARGIN - vp.sab - BAR_RESERVED };
}
