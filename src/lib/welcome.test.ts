import { describe, expect, test } from 'vitest';
import { shouldWelcome, WELCOME_AUTO_MS, WELCOME_KEY } from './welcome';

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
