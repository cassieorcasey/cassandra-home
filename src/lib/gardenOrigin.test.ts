import { expect, it } from 'vitest';
import { gardenOrigin } from './gardenOrigin';

const viewport = { w: 390, h: 780 };
const node = { left: 132.5, top: 249, width: 84, height: 76 };

it('preserves the viewport position of a Garden node after scrolling', () => {
  expect(gardenOrigin(node, viewport)).toEqual({ ...node, borderRadius: 0 });
  expect(gardenOrigin({ ...node, top: -8 }, viewport)?.top).toBe(-8);
});

it('rejects invalid or fully offscreen origins so the window can fade in', () => {
  for (const box of [
    { ...node, width: 0 },
    { ...node, top: Number.NaN },
    { ...node, height: -1 },
    { ...node, left: viewport.w },
    { ...node, top: -node.height },
    { ...node, top: viewport.h },
  ]) {
    expect(gardenOrigin(box, viewport)).toBeNull();
  }
});
