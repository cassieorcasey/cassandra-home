import { describe, expect, test } from 'vitest';
import { CURSOR_MAX_PULL, cursorStep, magneticOffset, specularCoords } from './cursor';

describe('cursorStep', () => {
  test('moves monotonically toward target and snaps when within 0.4px', () => {
    const mid = cursorStep({ x: 0, y: 0 }, { x: 100, y: 0 }, 65);
    expect(mid.x).toBeGreaterThan(50);
    expect(mid.x).toBeLessThan(70);
    expect(mid.y).toBe(0);

    const snapped = cursorStep({ x: 99.8, y: 0 }, { x: 100, y: 0 }, 16);
    expect(snapped).toEqual({ x: 100, y: 0 });
  });

  test('does not overshoot on zero or negative dt', () => {
    expect(cursorStep({ x: 10, y: 20 }, { x: 50, y: 60 }, 0)).toEqual({ x: 10, y: 20 });
    expect(cursorStep({ x: 10, y: 20 }, { x: 50, y: 60 }, -16)).toEqual({ x: 10, y: 20 });
  });
});

describe('specularCoords', () => {
  const box = { left: 100, top: 50, width: 200, height: 120 };

  test('returns local coordinates inside the card', () => {
    expect(specularCoords(160, 90, box)).toEqual({ x: 60, y: 40 });
  });

  test('clamps coordinates outside the card bounds', () => {
    expect(specularCoords(20, 10, box)).toEqual({ x: 0, y: 0 });
    expect(specularCoords(400, 300, box)).toEqual({ x: 200, y: 120 });
  });
});

describe('magneticOffset', () => {
  const box = { left: 100, top: 100, width: 100, height: 40 };

  test('is zero at center and bounded by maxPull at edges', () => {
    expect(magneticOffset(150, 120, box)).toEqual({ x: 0, y: 0 });
    expect(magneticOffset(200, 140, box)).toEqual({ x: CURSOR_MAX_PULL, y: CURSOR_MAX_PULL });
    expect(magneticOffset(100, 100, box)).toEqual({ x: -CURSOR_MAX_PULL, y: -CURSOR_MAX_PULL });
  });

  test('clamps pointer outside bounds and handles empty boxes safely', () => {
    expect(magneticOffset(500, -50, box)).toEqual({ x: CURSOR_MAX_PULL, y: -CURSOR_MAX_PULL });
    expect(magneticOffset(10, 10, { left: 0, top: 0, width: 0, height: 0 })).toEqual({ x: 0, y: 0 });
  });
});
