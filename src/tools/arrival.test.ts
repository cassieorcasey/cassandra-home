import { expect, test } from 'vitest';
import { ARRIVAL, arrivalSchedule } from './arrival';

const at = (target: string) => arrivalSchedule().find((s) => s.target === target)!;

test('arrival steps start in order', () => {
  const delays = arrivalSchedule().map((s) => s.delay);
  expect(delays).toEqual([...delays].sort((a, b) => a - b));
});

test('hills rise from back to front', () => {
  expect(at('hill3').delay).toBeLessThan(at('hill2').delay);
  expect(at('hill2').delay).toBeLessThan(at('hill1').delay);
});

test('sun follows the hills, clock follows the sun, folders follow the clock', () => {
  expect(at('sun').delay).toBeGreaterThan(at('hill1').delay);
  expect(at('clock').delay).toBeGreaterThan(at('sun').delay);
  expect(at('folder1').delay).toBeGreaterThan(at('clock').delay);
  expect(at('folder2').delay - at('folder1').delay).toBe(ARRIVAL.folderStagger);
  expect(at('folder3').delay - at('folder2').delay).toBe(ARRIVAL.folderStagger);
});

test('the whole arrival settles within 1.1 s', () => {
  const end = Math.max(...arrivalSchedule().map((s) => s.delay + s.duration));
  expect(end).toBeLessThan(1100);
});

test('the veil starts at once and clears before the folders land', () => {
  expect(at('veil').delay).toBe(0);
  expect(at('veil').duration).toBeLessThan(at('folder3').delay + at('folder3').duration);
});
