/*
 * LocalKey di Tools: aturan di sisi TypeScript. Password tetap dibuat oleh Python asli LocalKey
 * (random_password) lewat Pyodide di worker; berkas ini hanya meniru validasi bridge.js demo web.
 */

export interface Options {
  length: number;
  lowercase: boolean;
  uppercase: boolean;
  digits: boolean;
  symbols: boolean;
  requireEach: boolean;
  excludeAmbiguous: boolean;
}

export type Strength = 'weak' | 'fair' | 'strong';
export interface KeyResult {
  value: string;
  entropyBits: number;
  strength: Strength;
}
export type KeyError = 'noClass' | 'lengthTooShort' | 'other';

export const DEFAULTS: Options = { length: 20, lowercase: true, uppercase: true, digits: true, symbols: true, requireEach: true, excludeAmbiguous: false };
export const LENGTH_MIN = 4;
export const LENGTH_MAX = 64;

/** Versi Pyodide yang sama dengan demo web LocalKey. */
export const PYODIDE_URL = 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/';
/** Inti Python yang diterbitkan demo (satu origin dengan Tools). */
export const CORE_URL = 'https://cassieorcasey.github.io/localkey/py/localkey/';
export const CORE_FILES = ['__init__.py', 'entropy.py', 'generators.py'] as const;

/** Sama dengan bridge.js: dicek di sini supaya pesan galat bisa ditulis tanpa membaca teks Python. */
export function validate(o: Options): 'noClass' | 'lengthTooShort' | null {
  const classes = [o.lowercase, o.uppercase, o.digits, o.symbols].filter(Boolean).length;
  if (classes === 0) return 'noClass';
  if (o.requireEach && o.length < classes) return 'lengthTooShort';
  return null;
}

export const clampLength = (n: number) => (Number.isFinite(n) ? Math.min(LENGTH_MAX, Math.max(LENGTH_MIN, Math.trunc(n))) : DEFAULTS.length);

const STRENGTH: Record<string, Strength> = { lemah: 'weak', cukup: 'fair', kuat: 'strong' };
/** Label kekuatan dari entropy.strength_label (bahasa Indonesia) ke teks UI. */
export const strengthEn = (label: string): Strength => STRENGTH[label] ?? 'weak';
