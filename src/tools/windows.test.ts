import { expect, test } from 'vitest';
import { growFrom, windowRect } from './windows';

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

test('phone window fills the screen with 8 px edges above the dock', () => {
  expect(windowRect({ w: 390, h: 844 }, LK, true)).toEqual({ x: 8, y: 8, w: 374, h: 740 });
});

test('grow transform starts the window on the icon (centers + size ratio)', () => {
  const target = { x: 480, y: 66, w: 480, h: 680 };
  expect(growFrom({ x: 100, y: 100, w: 48, h: 68 }, target)).toEqual({ x: 124 - 720, y: 134 - 406, scaleX: 0.1, scaleY: 0.1 });
});

test('grow scale never collapses below 0.04', () => {
  const g = growFrom({ x: 0, y: 0, w: 1, h: 1 }, { x: 0, y: 0, w: 1000, h: 1000 });
  expect([g.scaleX, g.scaleY]).toEqual([0.04, 0.04]);
});

test('phone window keeps clear of the notch and the home indicator', () => {
  expect(windowRect({ w: 390, h: 844 }, LK, true, { top: 47, bottom: 34 })).toEqual({ x: 8, y: 55, w: 374, h: 659 });
});

test('desktop window keeps clear of a bottom inset too', () => {
  expect(windowRect({ w: 1440, h: 900 }, LK, false, { top: 0, bottom: 20 }).y + 680).toBeLessThanOrEqual(900 - 88 - 20);
});

// ---- multitask (cutefish calculateLayout, desktop margin 16 / gap 16; dockTop = vh − 88) ----
import { capacity, clampDrag, clockShift, layoutWindows, resizeBounds } from './windows';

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

test('phone: two windows stack top / bottom', () => {
  expect(layoutWindows(PH, [S, S], true)).toEqual([
    { x: 8, y: 8, w: 374, h: 366 },
    { x: 8, y: 382, w: 374, h: 366 },
  ]);
});

test('phone stack respects the notch and home indicator', () => {
  const [a, b] = layoutWindows(PH, [S, S], true, { top: 47, bottom: 34 });
  expect(a.y).toBe(55);
  expect(b.y + b.h).toBe(844 - 88 - 34 - 8);
});

test('capacity is 4 on desktop, 2 on phone', () => {
  expect([capacity(false), capacity(true)]).toEqual([4, 2]);
});

test('dragging keeps the window reachable', () => {
  const r = { x: 0, y: 0, w: 480, h: 680 };
  expect(clampDrag({ ...r, x: 2000, y: 2000 }, VP)).toEqual({ ...r, x: 1360, y: 820 });
  expect(clampDrag({ ...r, x: -900, y: -50 }, VP)).toEqual({ ...r, x: -400, y: 10 });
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
