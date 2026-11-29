import { describe, expect, it } from 'vitest';
import { CORE_FILES, CORE_URL, DEFAULTS, PYODIDE_URL, clampLength, strengthEn, validate } from './localkey';

describe('localkey options', () => {
  it('defaults match the web demo', () => {
    expect(DEFAULTS).toEqual({ length: 20, lowercase: true, uppercase: true, digits: true, symbols: true, requireEach: true, excludeAmbiguous: false });
  });
  it('rejects no character type', () => {
    expect(validate({ ...DEFAULTS, lowercase: false, uppercase: false, digits: false, symbols: false })).toBe('noClass');
  });
  it('rejects a length shorter than the selected types when each is required', () => {
    expect(validate({ ...DEFAULTS, length: 3 })).toBe('lengthTooShort');
    expect(validate({ ...DEFAULTS, length: 3, requireEach: false })).toBeNull();
  });
  it('accepts the defaults', () => {
    expect(validate(DEFAULTS)).toBeNull();
  });
  it('clamps length to 4..64 and falls back to 20', () => {
    expect(clampLength(2)).toBe(4);
    expect(clampLength(99)).toBe(64);
    expect(clampLength(Number.NaN)).toBe(20);
    expect(clampLength(12.7)).toBe(12);
  });
  it('maps Python strength labels to English', () => {
    expect(strengthEn('lemah')).toBe('weak');
    expect(strengthEn('cukup')).toBe('fair');
    expect(strengthEn('kuat')).toBe('strong');
  });
  it('loads the same Python core as the live demo', () => {
    expect(PYODIDE_URL).toBe('https://cdn.jsdelivr.net/pyodide/v314.0.8/full/');
    expect(CORE_URL).toBe('https://cassieorcasey.github.io/localkey/py/localkey/');
    expect(CORE_FILES).toEqual(['__init__.py', 'entropy.py', 'generators.py']);
  });
});
