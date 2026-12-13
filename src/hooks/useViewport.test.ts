import { expect, test } from 'vitest';
import { ISLAND_RESERVED_DESKTOP, ISLAND_RESERVED_MOBILE, islandReserve, MOBILE_MAX } from './useViewport';

test('islandReserve is 56 on desktop and 48 on mobile', () => {
  expect(ISLAND_RESERVED_DESKTOP).toBe(56);
  expect(ISLAND_RESERVED_MOBILE).toBe(48);
  expect(islandReserve(false)).toBe(56);
  expect(islandReserve(true)).toBe(48);
  expect(MOBILE_MAX).toBe(767);
});
