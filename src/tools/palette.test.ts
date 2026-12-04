import { expect, test } from 'vitest';
import { contrastRatio } from './ideavaultTheme';
import { MIST } from './palette';

test('glyph ink reads on the mist tile', () => {
  expect(contrastRatio(MIST.glyphInk, MIST.tileTint)).toBeGreaterThanOrEqual(3);
  expect(contrastRatio(MIST.glyphInk, MIST.skyTop)).toBeGreaterThanOrEqual(3);
});

test('dark glyph ink reads on the dark folder card', () => {
  expect(contrastRatio(MIST.glyphInkDark, MIST.cardDark)).toBeGreaterThanOrEqual(3);
});

test('accent stays a quiet second tone, lighter than the ink', () => {
  expect(contrastRatio(MIST.glyphInk, MIST.glyphAccent)).toBeGreaterThan(1.8);
});

test('hills darken from back to front', () => {
  const [h3, h2, h1] = MIST.hills.map((c) => contrastRatio(c, '#ffffff'));
  expect(h3).toBeLessThan(h2);
  expect(h2).toBeLessThan(h1);
});
