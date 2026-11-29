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
