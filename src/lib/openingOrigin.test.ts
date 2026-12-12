import { expect, it } from 'vitest';
import { openingOrigin } from './openingOrigin';

const viewport = { w: 390, h: 844 };
const tile = { left: 34, top: 172, width: 72, height: 72, borderRadius: 16 };

it('preserves geometry from a visible app launcher', () => {
  expect(openingOrigin(tile, viewport)).toBe(tile);
});

it('centers the opening when there is no visible launcher', () => {
  const fallback = { left: 163, top: 390, width: 64, height: 64, borderRadius: 18 };
  expect(openingOrigin(null, viewport)).toEqual(fallback);
  expect(openingOrigin({ ...tile, width: 0 }, viewport)).toEqual(fallback);
});
