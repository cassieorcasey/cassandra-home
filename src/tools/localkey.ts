/*
 * LocalKey di Tools: aturan di sisi TypeScript. Password tetap dibuat oleh Python asli LocalKey
 * (random_password) lewat Pyodide di worker; berkas ini hanya meniru validasi bridge.js demo web.
 */

import { toolStorageKey } from './storage';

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

export const LANG_KEY = toolStorageKey('localkey', 'lang');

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

// ---- bahasa: EN/ID, teks Indonesia diambil dari web/i18n.js demo LocalKey ----
export type Lang = 'en' | 'id';

/** Sama dengan pickLanguage demo: browser berbahasa Indonesia → ID, selain itu EN. */
export const pickLang = (navLang: string | undefined): Lang => (navLang?.toLowerCase().startsWith('id') ? 'id' : 'en');

const EN = {
  password: 'Password',
  length: 'Length',
  characters: 'Characters',
  lowercase: 'a-z',
  uppercase: 'A-Z',
  digits: '0-9',
  symbols: 'Symbols',
  avoid: 'Avoid look-alikes (0 O o 1 l I |)',
  requireEach: 'At least one of each type',
  generate: 'Generate',
  copy: 'Copy',
  copied: 'Copied',
  entropy: 'Entropy',
  bits: 'bits',
  weak: 'weak',
  fair: 'fair',
  strong: 'strong',
  loading: 'Loading Python…',
  idle: 'Python runs right here, in your browser.',
  loadFailed: "Couldn't load Python. Check your connection.",
  tryAgain: 'Try again',
  noClass: 'Select at least one character type.',
  lengthTooShort: 'Length must be at least the number of selected types.',
  other: 'Something went wrong. Try other settings.',
};
export const STRINGS: Record<Lang, typeof EN> = {
  en: EN,
  id: {
    password: 'Password',
    length: 'Panjang',
    characters: 'Jenis karakter',
    lowercase: 'a-z',
    uppercase: 'A-Z',
    digits: '0-9',
    symbols: 'Simbol',
    avoid: 'Hindari karakter mirip (0 O o 1 l I |)',
    requireEach: 'Minimal satu dari tiap jenis yang dipilih',
    generate: 'Buat',
    copy: 'Salin',
    copied: 'Tersalin',
    entropy: 'Entropi',
    bits: 'bit',
    weak: 'lemah',
    fair: 'cukup',
    strong: 'kuat',
    loading: 'Memuat Python…',
    idle: 'Python berjalan di sini, di browser Anda.',
    loadFailed: 'Runtime Python gagal dimuat. Periksa koneksi Anda.',
    tryAgain: 'Coba lagi',
    noClass: 'Pilih minimal satu jenis karakter.',
    lengthTooShort: 'Panjang minimal sama dengan jumlah jenis yang dipilih.',
    other: 'Terjadi kesalahan. Coba pengaturan lain.',
  },
};
