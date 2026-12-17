import { runnables, type Runnable } from './tools';

/** Kunci localStorage milik sebuah tool: wajib berawalan `tools.<id>.`. */
export type ToolStorageKey<Id extends Runnable['id'] = Runnable['id']> = `tools.${Id}.${string}`;

/** Kunci desktop-level Tools (bukan milik satu tool id); satu-satunya pengecualian prefix. */
export const DESKTOP_STORAGE_KEYS = ['tools.zone'] as const;
export type DesktopStorageKey = (typeof DESKTOP_STORAGE_KEYS)[number];

export type SuiteStorageKey = ToolStorageKey | DesktopStorageKey;

const SUFFIX_RE = /^[A-Za-z0-9._-]+$/;
const RUNNABLE_IDS = new Set<string>(runnables.map((r) => r.id));

/** Membentuk kunci localStorage bertipe aman dengan prefix wajib `tools.<id>.`. */
export function toolStorageKey<Id extends Runnable['id'], Name extends string>(
  id: Id,
  name: Name,
): `tools.${Id}.${Name}` {
  if (!RUNNABLE_IDS.has(id)) {
    throw new Error(`ID tool tidak dikenal untuk kunci storage: "${id}"`);
  }
  if (!SUFFIX_RE.test(name)) {
    throw new Error(`Nama kunci storage tidak valid untuk "${id}": "${name}"`);
  }
  return `tools.${id}.${name}`;
}

/** Memeriksa apakah sebuah string mematuhi kontrak prefix `tools.<id>.` atau kunci desktop resmi. */
export function isValidStorageKey(key: string): key is SuiteStorageKey {
  if ((DESKTOP_STORAGE_KEYS as readonly string[]).includes(key)) return true;
  if (!key.startsWith('tools.')) return false;
  const rest = key.slice('tools.'.length);
  const dot = rest.indexOf('.');
  if (dot <= 0) return false;
  const id = rest.slice(0, dot);
  const suffix = rest.slice(dot + 1);
  return RUNNABLE_IDS.has(id) && SUFFIX_RE.test(suffix);
}
