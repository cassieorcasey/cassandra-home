import type { Box } from '../lib/flip';
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const BOTTOM_GAP = 8;
export const DOCK_SPACE = 88;
export const EDGE = 16;
export const PHONE_EDGE = 10;

export interface Insets {
  top: number;
  bottom: number;
}
const NO_INSETS: Insets = { top: 0, bottom: 0 };

export function windowRect(vp: { w: number; h: number }, size: { w: number; h: number }, mobile: boolean, insets: Insets = NO_INSETS): Rect {
  const { top, bottom } = insets;
  if (mobile) return { x: PHONE_EDGE, y: PHONE_EDGE + top, w: vp.w - 2 * PHONE_EDGE, h: vp.h - DOCK_SPACE - bottom - PHONE_EDGE - top - BOTTOM_GAP };
  const w = Math.min(size.w, vp.w - 2 * EDGE);
  const h = Math.min(size.h, vp.h - DOCK_SPACE - 2 * EDGE - top - bottom);
  return { x: Math.round((vp.w - w) / 2), y: Math.max(EDGE + top, Math.round((vp.h - DOCK_SPACE - bottom - h + top) / 2)), w, h };
}

export const capacity = (mobile: boolean) => (mobile ? 2 : 4);

const GAP = 16;
const PHONE_GAP = 10;

export function layoutWindows(vp: { w: number; h: number }, sizes: { w: number; h: number }[], mobile: boolean, insets: Insets = NO_INSETS): Rect[] {
  const n = sizes.length;
  if (n === 0) return [];
  if (n === 1) return [windowRect(vp, sizes[0], mobile, insets)];
  const dockTop = vp.h - DOCK_SPACE - insets.bottom;
  if (mobile) {
    const top = PHONE_EDGE + insets.top;
    const fullH = dockTop - top - BOTTOM_GAP;
    const w = vp.w - 2 * PHONE_EDGE;
    const halfH = Math.round((fullH - PHONE_GAP) / 2);
    return [
      { x: PHONE_EDGE, y: top, w, h: halfH },
      { x: PHONE_EDGE, y: top + halfH + PHONE_GAP, w, h: halfH },
    ];
  }
  const top = EDGE + insets.top;
  const usable = dockTop - top - BOTTOM_GAP;
  const halfW = Math.round((vp.w - 2 * EDGE - GAP) / 2);
  const right = EDGE + halfW + GAP;
  if (n === 2) {
    return [
      { x: EDGE, y: top, w: halfW, h: usable },
      { x: right, y: top, w: halfW, h: usable },
    ];
  }
  const halfH = Math.round((usable - GAP) / 2);
  const low = top + halfH + GAP;
  const out: Rect[] = [
    { x: EDGE, y: top, w: halfW, h: halfH },
    { x: right, y: top, w: halfW, h: halfH },
  ];
  if (n === 3) out.push({ x: EDGE, y: low, w: vp.w - 2 * EDGE, h: halfH });
  else out.push({ x: EDGE, y: low, w: halfW, h: halfH }, { x: right, y: low, w: halfW, h: halfH });
  return out;
}

export function zoneForNew(zones: number[], current: number, mobile: boolean): number {
  const cap = capacity(mobile);
  let z = Math.max(0, current);
  while (zones.filter((x) => x === z).length >= cap) z += 1;
  return z;
}

export interface Zones {
  zones: number[];
  current: number;
  max: number;
}

export function compactZones(zonesIn: number[], current: number, mobile: boolean, follow?: number): Zones {
  if (zonesIn.length === 0) return { zones: [], current: 0, max: 0 };
  const cap = capacity(mobile);
  const zones = zonesIn.map((z) => Math.max(0, z));
  for (let changed = true; changed; ) {
    changed = false;
    for (const z of [...new Set(zones)].sort((a, b) => a - b)) {
      const members = zones.flatMap((x, i) => (x === z ? [i] : []));
      if (members.length > cap) {
        for (const i of members.slice(cap)) zones[i] = z + 1;
        changed = true;
        break;
      }
    }
  }
  const occupied = [...new Set(zones)].sort((a, b) => a - b);
  const remap = new Map(occupied.map((old, i) => [old, i] as const));
  const out = zones.map((z) => remap.get(z)!);
  const max = occupied.length - 1;
  let cur: number;
  if (follow !== undefined && follow < out.length) cur = out[follow];
  else if (remap.has(current)) cur = remap.get(current)!;
  else {
    let nearest = 0;
    occupied.forEach((old, i) => {
      if (old <= current) nearest = i;
    });
    cur = Math.max(0, Math.min(max, nearest));
  }
  return { zones: out, current: cur, max };
}

const PEEK = { phone: 24, desktop: 54 };

export function layoutZones(
  vp: { w: number; h: number },
  sizes: { w: number; h: number }[],
  zones: number[],
  mobile: boolean,
  insets: Insets = NO_INSETS,
): { rects: Rect[]; shift: number } {
  const max = zones.length ? Math.max(...zones) : 0;
  if (max === 0) return { rects: layoutWindows(vp, sizes, mobile, insets), shift: 0 };
  const dockTop = vp.h - DOCK_SPACE - insets.bottom;
  const margin = mobile ? PHONE_EDGE : EDGE;
  const gap = mobile ? PHONE_GAP : GAP;
  const peek = mobile ? PEEK.phone : PEEK.desktop;
  const shift = vp.w - 2 * peek - gap;
  const top0 = margin + insets.top;
  const fullH = dockTop - top0 - BOTTOM_GAP;
  const halfH = Math.round((fullH - gap) / 2);
  const top1 = top0 + halfH + gap;
  const rects: Rect[] = new Array(zones.length);
  for (let z = 0; z <= max; z++) {
    const zoneW = z === 0 ? vp.w - peek - gap - margin : vp.w - 2 * peek - 2 * gap;
    const x0 = z === 0 ? margin : vp.w - peek + (z - 1) * shift;
    const members = zones.flatMap((x, i) => (x === z ? [i] : []));
    const n = members.length;
    if (mobile) {
      if (n === 1) rects[members[0]] = { x: x0, y: top0, w: zoneW, h: fullH };
      else members.slice(0, 2).forEach((i, k) => (rects[i] = { x: x0, y: k ? top1 : top0, w: zoneW, h: halfH }));
      continue;
    }
    const halfW = Math.round((zoneW - gap) / 2);
    const x1 = x0 + halfW + gap;
    if (n === 1) rects[members[0]] = { x: x0, y: top0, w: zoneW, h: fullH };
    else if (n === 2) members.forEach((i, k) => (rects[i] = { x: k ? x1 : x0, y: top0, w: halfW, h: fullH }));
    else {
      const slots: Rect[] = [
        { x: x0, y: top0, w: halfW, h: halfH },
        { x: x1, y: top0, w: halfW, h: halfH },
        n === 3 ? { x: x0, y: top1, w: zoneW, h: halfH } : { x: x0, y: top1, w: halfW, h: halfH },
        { x: x1, y: top1, w: halfW, h: halfH },
      ];
      members.slice(0, 4).forEach((i, k) => (rects[i] = slots[k]));
    }
  }
  return { rects, shift };
}

export function clampDrag(r: Rect, vp: { w: number; h: number }, top = 10): Rect {
  return {
    ...r,
    x: Math.min(vp.w - 80, Math.max(80 - r.w, r.x)),
    y: Math.min(vp.h - 80, Math.max(top, r.y)),
  };
}

export type ResizeEdge = 'e' | 'w' | 's' | 'se' | 'sw';
export const MIN_TOOL_WIN = { w: 320, h: 260 };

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

export const clockShift = (dockTop: number, naturalCenter: number, clockH: number) =>
  Math.max(0, Math.max(clockH / 2, dockTop / 2) - naturalCenter);

export const DOCK_MORPH_MS = 420;
export const DOCK_STAGGER_MS = 30;
export const DOCK_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

export const rectToBox = (r: Rect): Box => ({ left: r.x, top: r.y, width: r.w, height: r.h });
