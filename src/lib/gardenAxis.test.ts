import { expect, it } from 'vitest';
import { gardenAxis } from './gardenAxis';

it('uses viewport coordinates and clamps overflow from previews', () => {
  expect(gardenAxis(150, 100, 100)).toBe(0);
  expect(gardenAxis(125, 100, 100)).toBe(-0.5);
  expect(gardenAxis(250, 100, 100)).toBe(1);
  expect(gardenAxis(50, 100, 100)).toBe(-1);
  expect(gardenAxis(50, 100, 0)).toBe(0);
});
