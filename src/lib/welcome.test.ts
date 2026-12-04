import { describe, expect, test } from 'vitest';
import { landingBox, shouldWelcome, WELCOME_AUTO_MS, WELCOME_KEY } from './welcome';

describe('shouldWelcome', () => {
  test('shows the welcome screen until the session has seen it', () => {
    expect(shouldWelcome(null)).toBe(true);
    expect(shouldWelcome('')).toBe(true);
    expect(shouldWelcome('0')).toBe(true);
    expect(shouldWelcome('1')).toBe(false);
  });

  test('uses a suite key and waits long enough for the wordmark to draw', () => {
    expect(WELCOME_KEY).toBe('suite.welcome.v1');
    expect(WELCOME_AUTO_MS).toBeGreaterThanOrEqual(1800);
  });
});

describe('landingBox', () => {
  const word = { left: 400, top: 300, width: 600, height: 90 };
  const mark = { left: 500, top: 20, width: 11, height: 15 };

  test('keeps the wordmark aspect ratio and matches the mark height', () => {
    const b = landingBox(word, mark);
    expect(b.height).toBeCloseTo(15);
    expect(b.width / b.height).toBeCloseTo(600 / 90);
  });

  test('centres the landing box on the mark', () => {
    const b = landingBox(word, mark);
    expect(b.left + b.width / 2).toBeCloseTo(505.5);
    expect(b.top + b.height / 2).toBeCloseTo(27.5);
  });

  test('a zero-height wordmark lands as the mark itself', () => {
    expect(landingBox({ ...word, height: 0 }, mark)).toEqual(mark);
  });
});
