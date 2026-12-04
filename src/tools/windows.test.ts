import { expect, test } from 'vitest';
import { boxTransform } from '../lib/flip';
import { rectToBox, windowRect } from './windows';

const LK = { w: 480, h: 680 };

test('desktop window is centered above the dock at its own size', () => {
  expect(windowRect({ w: 1440, h: 900 }, LK, false)).toEqual({ x: 480, y: 66, w: 480, h: 680 });
});

test('short desktop viewport shrinks the window height, never under the dock', () => {
  expect(windowRect({ w: 1440, h: 700 }, LK, false)).toEqual({ x: 480, y: 16, w: 480, h: 580 });
});

test('narrow desktop viewport shrinks the width with 16 px sides', () => {
  expect(windowRect({ w: 400, h: 900 }, LK, false)).toEqual({ x: 16, y: 66, w: 368, h: 680 });
});

// ponsel memakai angka calculateLayout cutefish: tepi 10, sisa 8 di atas dock
test('phone window fills the screen with 10 px edges, 8 px above the dock', () => {
  expect(windowRect({ w: 390, h: 844 }, LK, true)).toEqual({ x: 10, y: 10, w: 370, h: 738 });
});

test('phone window keeps clear of the notch and the home indicator', () => {
  expect(windowRect({ w: 390, h: 844 }, LK, true, { top: 47, bottom: 34 })).toEqual({ x: 10, y: 57, w: 370, h: 657 });
});

test('desktop window keeps clear of a bottom inset too', () => {
  expect(windowRect({ w: 1440, h: 900 }, LK, false, { top: 0, bottom: 20 }).y + 680).toBeLessThanOrEqual(900 - 88 - 20);
});

// ---- multitask (cutefish calculateLayout, desktop margin 16 / gap 16; dockTop = vh − 88) ----
import { capacity, clampDrag, clockShift, compactZones, layoutWindows, layoutZones, resizeBounds, zoneForNew } from './windows';

const VP = { w: 1440, h: 900 };
const PH = { w: 390, h: 844 };
const S = { w: 480, h: 680 };

test('one window keeps its own size, centered (same as windowRect)', () => {
  expect(layoutWindows(VP, [S], false)).toEqual([{ x: 480, y: 66, w: 480, h: 680 }]);
});

test('two windows split the desktop left / right', () => {
  expect(layoutWindows(VP, [S, S], false)).toEqual([
    { x: 16, y: 16, w: 696, h: 788 },
    { x: 728, y: 16, w: 696, h: 788 },
  ]);
});

test('three windows: two on top, one full-width below', () => {
  expect(layoutWindows(VP, [S, S, S], false)).toEqual([
    { x: 16, y: 16, w: 696, h: 386 },
    { x: 728, y: 16, w: 696, h: 386 },
    { x: 16, y: 418, w: 1408, h: 386 },
  ]);
});

test('four windows: a 2×2 grid', () => {
  expect(layoutWindows(VP, [S, S, S, S], false).slice(2)).toEqual([
    { x: 16, y: 418, w: 696, h: 386 },
    { x: 728, y: 418, w: 696, h: 386 },
  ]);
});

test('phone: two windows stack top / bottom (cutefish gap 10, equal halves)', () => {
  expect(layoutWindows(PH, [S, S], true)).toEqual([
    { x: 10, y: 10, w: 370, h: 364 },
    { x: 10, y: 384, w: 370, h: 364 },
  ]);
});

test('phone stack respects the notch and home indicator', () => {
  const [a, b] = layoutWindows(PH, [S, S], true, { top: 47, bottom: 34 });
  expect(a.y).toBe(57);
  // cutefish membulatkan kedua separuh (Math.round((657 − 10) / 2) = 324): tinggi ganjil memakan 1 px dari sisa 8
  expect(b.y + b.h).toBe(844 - 88 - 34 - 7);
});

test('capacity is 4 on desktop, 2 on phone', () => {
  expect([capacity(false), capacity(true)]).toEqual([4, 2]);
});

test('dragging keeps the window reachable', () => {
  const r = { x: 0, y: 0, w: 480, h: 680 };
  expect(clampDrag({ ...r, x: 2000, y: 2000 }, VP)).toEqual({ ...r, x: 1360, y: 820 });
  expect(clampDrag({ ...r, x: -900, y: -50 }, VP)).toEqual({ ...r, x: -400, y: 10 });
});

test('dragging never lifts the header under the system island', () => {
  const r = { x: 100, y: 0, w: 480, h: 680 };
  expect(clampDrag({ ...r, y: 20 }, VP, 56)).toEqual({ ...r, y: 56 });
  expect(clampDrag({ ...r, y: 300 }, VP, 56)).toEqual({ ...r, y: 300 });
});

test('island room in the top inset puts windows below the island', () => {
  // ruang pulau Home: 56 desktop (16 + 40), 48 ponsel (10 + 38)
  expect(layoutWindows(VP, [S, S], false, { top: 40, bottom: 0 })[0].y).toBe(56);
  expect(layoutWindows(PH, [S], true, { top: 38, bottom: 0 })[0].y).toBe(48);
});

test('resizing from edges and corners, never under 320 × 260', () => {
  const r = { x: 100, y: 100, w: 480, h: 680 };
  expect(resizeBounds(r, 'e', 40, 0)).toEqual({ ...r, w: 520 });
  expect(resizeBounds(r, 'w', 40, 0)).toEqual({ ...r, x: 140, w: 440 });
  expect(resizeBounds(r, 'se', 20, 30)).toEqual({ ...r, w: 500, h: 710 });
  expect(resizeBounds(r, 'sw', -20, 10)).toEqual({ ...r, x: 80, w: 500, h: 690 });
  expect(resizeBounds(r, 'w', 400, 0)).toEqual({ ...r, x: 260, w: 320 });
  expect(resizeBounds(r, 's', 0, -900)).toEqual({ ...r, h: 260 });
});

test('clock moves down to the middle of the space above the dock, never up', () => {
  expect(clockShift(812, 200, 160)).toBe(206);
  expect(clockShift(300, 200, 160)).toBe(0);
});

// ---- zona (getZoneCapacity / openApp / compactZones / calculateLayout multi-zona cutefish) ----

test('a new window joins the zone in view, or the next one with room', () => {
  expect(zoneForNew([], 0, true)).toBe(0);
  expect(zoneForNew([0], 0, true)).toBe(0);
  expect(zoneForNew([0, 0], 0, true)).toBe(1);
  expect(zoneForNew([0, 0, 1, 1], 0, true)).toBe(2);
  expect(zoneForNew([0, 1], 1, true)).toBe(1);
  expect(zoneForNew([0, 0, 0], 0, false)).toBe(0);
});

test('compacting renumbers zones and keeps the view on a remaining zone', () => {
  expect(compactZones([], 3, true)).toEqual({ zones: [], current: 0, max: 0 });
  // celah zona dirapatkan; zona yang dilihat ikut nomor barunya
  expect(compactZones([0, 2], 2, true)).toEqual({ zones: [0, 1], current: 1, max: 1 });
  // zona yang dilihat kosong: pindah ke zona terdekat di kirinya
  expect(compactZones([0], 1, true)).toEqual({ zones: [0], current: 0, max: 0 });
  expect(compactZones([1, 2], 0, true)).toEqual({ zones: [0, 1], current: 0, max: 1 });
});

test('compacting spills windows when the zone capacity shrinks (desktop to phone)', () => {
  expect(compactZones([0, 0, 0], 0, true)).toEqual({ zones: [0, 0, 1], current: 0, max: 1 });
  expect(compactZones([0, 0, 0, 0, 0], 0, true).zones).toEqual([0, 0, 1, 1, 2]);
  expect(compactZones([0, 0, 0], 0, false).zones).toEqual([0, 0, 0]);
});

test('compacting can follow a window to its zone', () => {
  expect(compactZones([0, 0, 1], 0, true, 2)).toEqual({ zones: [0, 0, 1], current: 1, max: 1 });
});

test('one zone: same layout as before, no stage shift', () => {
  expect(layoutZones(PH, [S, S], [0, 0], true)).toEqual({ rects: layoutWindows(PH, [S, S], true), shift: 0 });
});

test('phone zones chain to the right with a 24 px peek', () => {
  // availW 390, dockTop 756: shift = 390 − 2·24 − 10; zona 0 lebar 390 − 24 − 10 − 10, zona 1 mulai di 390 − 24
  expect(layoutZones(PH, [S, S, S], [0, 0, 1], true)).toEqual({
    rects: [
      { x: 10, y: 10, w: 346, h: 364 },
      { x: 10, y: 384, w: 346, h: 364 },
      { x: 366, y: 10, w: 322, h: 738 },
    ],
    shift: 332,
  });
});

test('phone zones: a zone in view leaves its neighbours peeking 24 px', () => {
  const { rects, shift } = layoutZones(PH, [S, S, S], [0, 0, 1], true);
  const zone0Right = rects[0].x + rects[0].w - shift;
  const zone1Left = rects[2].x - shift;
  expect(zone0Right).toBe(24);
  expect(zone1Left).toBe(34);
});

test('desktop zones chain to the right with a 54 px peek', () => {
  const { rects, shift } = layoutZones(VP, [S, S, S, S, S], [0, 0, 0, 0, 1], false);
  expect(shift).toBe(1316);
  expect(rects).toEqual([
    { x: 16, y: 16, w: 669, h: 386 },
    { x: 701, y: 16, w: 669, h: 386 },
    { x: 16, y: 418, w: 669, h: 386 },
    { x: 701, y: 418, w: 669, h: 386 },
    { x: 1386, y: 16, w: 1300, h: 788 },
  ]);
});

test('rectToBox maps a window rect onto a flip box', () => {
  expect(rectToBox({ x: 10, y: 20, w: 300, h: 200 })).toEqual({ left: 10, top: 20, width: 300, height: 200 });
});

test('a desktop folder card flies into its dock slot with one translate + scale', () => {
  const dock = rectToBox({ x: 600, y: 820, w: 48, h: 48 });
  const desk = rectToBox({ x: 560, y: 400, w: 144, h: 144 });
  expect(boxTransform(dock, desk)).toBe('translate(-40px, -420px) scale(3, 3)');
});
