import { expect, test } from 'vitest';
import { POKE_MS, shouldPoke } from './poke';

test('mouse hover pokes only when the pointer enters the control', () => {
  expect(shouldPoke({ type: 'pointerover', pointerType: 'mouse', entering: true })).toBe(true);
  expect(shouldPoke({ type: 'pointerover', pointerType: 'mouse', entering: false })).toBe(false);
  expect(shouldPoke({ type: 'pointerover', pointerType: 'pen', entering: true })).toBe(true);
});

test('touch pokes on press, never on the synthetic hover before it', () => {
  expect(shouldPoke({ type: 'pointerover', pointerType: 'touch', entering: true })).toBe(false);
  expect(shouldPoke({ type: 'pointerdown', pointerType: 'touch', entering: false })).toBe(true);
});

test('a mouse press pokes too, other events never do', () => {
  expect(shouldPoke({ type: 'pointerdown', pointerType: 'mouse', entering: false })).toBe(true);
  expect(shouldPoke({ type: 'pointermove', pointerType: 'mouse', entering: true })).toBe(false);
});

test('the poke outlasts the longest icon motion', () => {
  expect(POKE_MS).toBeGreaterThan(560);
});
