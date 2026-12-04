import { clampPos, type DeskPos } from './desk';

/** Menu klik kanan desktop Vault (murni): butir per sasaran, posisi di layar, langkah Pindahkan. */
export type MenuTarget = { kind: 'icon'; free: boolean } | { kind: 'desk' };
export type MenuItemId = 'open' | 'open-tab' | 'move' | 'tidy' | 'search';
export type MenuItem = { id: MenuItemId; label: string };

/** Jarak minimum menu dari tepi viewport. */
export const MENU_EDGE = 8;
/** Langkah panah mode Pindahkan (Shift = besar). */
export const MOVE_STEP_PX = 8;
export const MOVE_STEP_BIG_PX = 32;

const LABEL: Record<MenuItemId, string> = {
  open: 'Buka',
  'open-tab': 'Buka di tab baru',
  move: 'Pindahkan',
  tidy: 'Rapikan ikon',
  search: 'Cari app',
};
const item = (id: MenuItemId): MenuItem => ({ id, label: LABEL[id] });

/** Ikon bebas (desktop + mouse) bisa dipindah; ikon grid (ponsel/sentuh) tidak. */
export function menuItems(target: MenuTarget): MenuItem[] {
  if (target.kind === 'desk') return [item('tidy'), item('search')];
  return target.free ? [item('open'), item('open-tab'), item('move')] : [item('open'), item('open-tab')];
}

/**
 * Pojok kiri atas menu yang dibuka di titik (x, y): dibalik ke kiri/atas bila tidak muat di
 * kanan/bawah, lalu dijepit MENU_EDGE dari tepi viewport. flipX/flipY untuk transform-origin.
 */
export function menuPosition(x: number, y: number, size: { w: number; h: number }, vp: { w: number; h: number }) {
  const flipX = x + size.w > vp.w - MENU_EDGE;
  const flipY = y + size.h > vp.h - MENU_EDGE;
  const clamp = (v: number, span: number, limit: number) => Math.max(MENU_EDGE, Math.min(v, limit - MENU_EDGE - span));
  return {
    x: clamp(flipX ? x - size.w : x, size.w, vp.w),
    y: clamp(flipY ? y - size.h : y, size.h, vp.h),
    flipX,
    flipY,
  };
}

const DIR: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** Satu langkah panah mode Pindahkan (pecahan area, dijepit seperti seret); tombol lain → null. */
export function moveStep(pos: DeskPos, key: string, big: boolean, area: { w: number; h: number }, icon: number): DeskPos | null {
  const d = DIR[key];
  if (!d || area.w <= 0 || area.h <= 0) return null;
  const px = big ? MOVE_STEP_BIG_PX : MOVE_STEP_PX;
  return clampPos({ x: pos.x + (d[0] * px) / area.w, y: pos.y + (d[1] * px) / area.h }, area, icon);
}
