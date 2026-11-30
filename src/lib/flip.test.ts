import { expect, test } from 'vitest';
import { boxTransform, IDENTITY, sameBox } from './flip';

const box = (left: number, top: number, width: number, height: number) => ({ left, top, width, height });

test('box transform maps the laid-out box onto the target box', () => {
  expect(boxTransform(box(100, 50, 400, 200), box(120, 60, 200, 100))).toBe('translate(20px, 10px) scale(0.5, 0.5)');
});

test('box transform of a box onto itself is the identity', () => {
  const b = box(10, 20, 300, 300);
  expect(boxTransform(b, b)).toBe(IDENTITY);
});

test('box transform never scales below 0.04 (cutefish)', () => {
  expect(boxTransform(box(0, 0, 1000, 1000), box(0, 0, 0, 10))).toBe('translate(0px, 0px) scale(0.04, 0.04)');
});

test('box transform tolerates a zero-size base box', () => {
  expect(boxTransform(box(0, 0, 0, 0), box(5, 5, 2, 2))).toBe('translate(5px, 5px) scale(2, 2)');
});

test('same box compares every edge', () => {
  expect(sameBox(box(1, 2, 3, 4), box(1, 2, 3, 4))).toBe(true);
  expect(sameBox(box(1, 2, 3, 4), box(1, 2, 3, 5))).toBe(false);
});
