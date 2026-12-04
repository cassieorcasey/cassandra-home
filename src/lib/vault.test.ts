import { expect, test } from 'vitest';
import { LIGHT_SIZE, lightOffset, promptFor } from './vault';

test('prompt greets by time of day', () => {
  expect(promptFor(8, null)).toBe('Good morning, which app are you opening?');
  expect(promptFor(14, null)).toBe('Good afternoon, which app are you opening?');
  expect(promptFor(20, null)).toBe('Good evening, which app are you opening?');
  expect(promptFor(2, null)).toBe('Good evening, which app are you opening?');
});

test('prompt day boundaries', () => {
  expect(promptFor(5, null)).toMatch(/^Good morning/);
  expect(promptFor(11, null)).toMatch(/^Good morning/);
  expect(promptFor(12, null)).toMatch(/^Good afternoon/);
  expect(promptFor(17, null)).toMatch(/^Good afternoon/);
  expect(promptFor(18, null)).toMatch(/^Good evening/);
  expect(promptFor(4, null)).toMatch(/^Good evening/);
});

test('prompt welcomes back when an app is still open', () => {
  expect(promptFor(9, 'Synthesis')).toBe('Welcome back, Synthesis is still open.');
});

const area = { left: 100, top: 50, width: 800, height: 400 };

test('light centers on the pointer inside the area', () => {
  expect(lightOffset(500, 250, area)).toEqual({ x: 400 - LIGHT_SIZE / 2, y: 200 - LIGHT_SIZE / 2 });
});

test('light is clamped to the area edges', () => {
  expect(lightOffset(0, 0, area)).toEqual({ x: -LIGHT_SIZE / 2, y: -LIGHT_SIZE / 2 });
  expect(lightOffset(5000, 5000, area)).toEqual({ x: 800 - LIGHT_SIZE / 2, y: 400 - LIGHT_SIZE / 2 });
});
