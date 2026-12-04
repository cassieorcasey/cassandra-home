import { expect, test } from 'vitest';
import { BAR_RESERVED, islandReserve, stageRect, type Viewport } from './useViewport';

const desk: Viewport = { w: 1440, h: 900, mobile: false, sab: 0, sat: 0 };
const phone: Viewport = { w: 390, h: 844, mobile: true, sab: 34, sat: 47 };

test('bar reserve is bar height plus gap', () => expect(BAR_RESERVED).toBe(88));
test('islandReserve is 56 on desktop and 48 on mobile', () => {
  expect(islandReserve(false)).toBe(56);
  expect(islandReserve(true)).toBe(48);
});
test('desktop stage leaves room for the island and the bar', () => {
  expect(stageRect(desk, false)).toEqual({ x: 24, y: 56, w: 1392, h: 900 - 56 - 12 - 88 });
});
test('expanded desktop stage still leaves room for the island', () => {
  expect(stageRect(desk, true)).toEqual({ x: 8, y: 56, w: 1424, h: 900 - 56 - 8 - 88 });
});
test('phone stage leaves room for the island and the bar', () => {
  expect(stageRect(phone, false)).toEqual({ x: 0, y: 47 + 48, w: 390, h: 844 - 95 - 34 - 88 });
});
