import { expect, test } from 'vitest';
import { liveWave } from './wave';

const pts = (d: string) => [...d.matchAll(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)].map((m) => [+m[1], +m[2]]);

test('live wave grows from the left up to the progress point', () => {
  const p = pts(liveWave(200, 16, 0.5, 0));
  expect(p[0][0]).toBe(0);
  expect(Math.max(...p.map(([x]) => x))).toBeLessThanOrEqual(100);
  expect(Math.max(...p.map(([x]) => x))).toBeGreaterThan(95);
});

test('live wave is flat at the very start and the very end (cutefish)', () => {
  for (const r of [0.01, 0.99]) expect(new Set(pts(liveWave(200, 16, r, 0)).map(([, y]) => y))).toEqual(new Set([8]));
});

test('live wave swings 2.5 px around the middle with a 32 px wavelength', () => {
  const ys = pts(liveWave(320, 16, 0.5, 0)).map(([, y]) => y);
  expect(Math.max(...ys)).toBeCloseTo(10.5, 1);
  expect(Math.min(...ys)).toBeCloseTo(5.5, 1);
});

test('live wave travels: a quarter second later the phase has moved', () => {
  expect(liveWave(200, 16, 0.5, 250)).not.toBe(liveWave(200, 16, 0.5, 0));
  expect(liveWave(200, 16, 0.5, 1000)).toBe(liveWave(200, 16, 0.5, 0));
});
