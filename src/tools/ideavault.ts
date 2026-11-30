/*
 * IdeaVault di Tools: logika murni di sisi TypeScript. Aturan konversi ide ke markdown tetap
 * milik inti Python repo ideavault (render_note, unique_name) yang dijalankan lewat Pyodide di
 * worker; berkas ini hanya mengurus inbox, penyimpanan dan bantuan tampilan.
 */

/** Inti Python yang diterbitkan GitHub Pages repo ideavault. */
export const CORE_URL = 'https://cassieorcasey.github.io/ideavault/py/ideavault/';
export const CORE_FILES = ['__init__.py', 'core.py'] as const;

export const INBOX_KEY = 'tools.ideavault.inbox';
export const VAULT_KEY = 'tools.ideavault.vault';
export const DRAFT_KEY = 'tools.ideavault.draft';
export const MAX_IDEA = 5000;

/** `ts` = YYYY-MM-DDTHH:MM waktu lokal, sama dengan CLI. */
export interface Idea {
  id: string;
  ts: string;
  text: string;
}
export interface Note {
  id: string;
  ts: string;
  name: string;
  markdown: string;
  title: string;
  tags: string[];
}

const pad = (n: number) => String(n).padStart(2, '0');
export const localStamp = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

const newId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 6));

/** Tambah ide di depan; teks kosong atau melebihi MAX_IDEA mengembalikan `list` yang sama. */
export function addIdea(list: Idea[], text: string, now: Date): Idea[] {
  const t = text.trim();
  if (!t || t.length > MAX_IDEA) return list;
  return [{ id: newId(), ts: localStamp(now), text: t }, ...list];
}

export function removeIdea(list: Idea[], id: string): { list: Idea[]; removed: Idea | null } {
  const removed = list.find((i) => i.id === id) ?? null;
  return removed ? { list: list.filter((i) => i !== removed), removed } : { list, removed: null };
}

/** Kembalikan ide yang dihapus ke posisinya menurut `ts` (terbaru di depan). */
export function restoreIdea(list: Idea[], idea: Idea): Idea[] {
  if (list.some((i) => i.id === idea.id)) return list;
  const at = list.findIndex((i) => i.ts < idea.ts);
  return at < 0 ? [...list, idea] : [...list.slice(0, at), idea, ...list.slice(at)];
}

// ---- penyimpanan: tidak pernah melempar (Safari privat, kuota penuh, JSON rusak) ----

export function readKey<T>(storage: Pick<Storage, 'getItem'>, key: string, guard: (v: unknown) => v is T): T[] {
  try {
    const v: unknown = JSON.parse(storage.getItem(key) ?? '[]');
    return Array.isArray(v) ? v.filter(guard) : [];
  } catch {
    return [];
  }
}

export function writeKey(storage: Pick<Storage, 'setItem'>, key: string, value: unknown): boolean {
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isStr = (v: unknown): v is string => typeof v === 'string';

export const isIdea = (v: unknown): v is Idea => isObj(v) && isStr(v.id) && isStr(v.ts) && isStr(v.text);
export const isNote = (v: unknown): v is Note =>
  isObj(v) && isStr(v.id) && isStr(v.ts) && isStr(v.name) && isStr(v.markdown) && isStr(v.title) && Array.isArray(v.tags) && v.tags.every(isStr);

export const takenNames = (vault: Note[]) => vault.map((n) => n.name);

// ---- papan gaya Keep ----

export type Filter = 'all' | 'pending' | 'md';
export type BoardItem = { kind: 'idea'; idea: Idea } | { kind: 'note'; note: Note };

const itemTs = (b: BoardItem) => (b.kind === 'idea' ? b.idea.ts : b.note.ts);

/** Kartu di papan, terbaru di depan; `ts` sama mempertahankan urutan masuk (sort stabil). */
export function boardItems(inbox: Idea[], vault: Note[], filter: Filter): BoardItem[] {
  const items: BoardItem[] = [
    ...(filter === 'md' ? [] : inbox.map((idea) => ({ kind: 'idea' as const, idea }))),
    ...(filter === 'pending' ? [] : vault.map((note) => ({ kind: 'note' as const, note }))),
  ];
  return items.sort((a, b) => (itemTs(a) < itemTs(b) ? 1 : itemTs(a) > itemTs(b) ? -1 : 0));
}

export const pendingCount = (inbox: Idea[]) => inbox.length;

const FRONT_RE = /^---\n[\s\S]*?\n---\n/;

/** Pisahkan blok frontmatter `---…---` di awal teks; `---` di tengah isi tidak dianggap frontmatter. */
export function noteMarkdownParts(markdown: string): { front: string; body: string } {
  const m = FRONT_RE.exec(markdown);
  return m ? { front: m[0], body: markdown.slice(m[0].length) } : { front: '', body: markdown };
}

// ---- tampilan ----

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const STAMP_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

/** "baru saja", "5 mnt lalu", "2 jam lalu", "kemarin", "30 Nov" (tahun lain: "31 Des 2025"). */
export function relativeTime(ts: string, now: Date): string {
  const m = STAMP_RE.exec(ts);
  if (!m) return '';
  const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  const mins = Math.floor((now.getTime() - d.getTime()) / 60000);
  if (mins < 1) return 'baru saja';
  if (mins < 60) return `${mins} mnt lalu`;
  if (mins < 24 * 60) return `${Math.floor(mins / 60)} jam lalu`;
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (d.getFullYear() === yesterday.getFullYear() && d.getMonth() === yesterday.getMonth() && d.getDate() === yesterday.getDate()) return 'kemarin';
  const day = `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  return d.getFullYear() === now.getFullYear() ? day : `${day} ${d.getFullYear()}`;
}

/** Sama dengan TAG_RE inti Python. Hanya untuk menyorot #tag di kartu; tag sebenarnya dari Python. */
const TAG_RE = /(?<!\S)#[\p{L}\p{M}\p{N}_]+(?:-[\p{L}\p{M}\p{N}_]+)*/gu;

export function tagSegments(text: string): { text: string; tag: boolean }[] {
  const out: { text: string; tag: boolean }[] = [];
  let last = 0;
  for (const m of text.matchAll(TAG_RE)) {
    if (m.index > last) out.push({ text: text.slice(last, m.index), tag: false });
    out.push({ text: m[0], tag: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), tag: false });
  return out;
}

/** Enter menyimpan hanya dengan pointer halus, tanpa Shift, dan tidak saat IME menyusun. */
export const shouldSubmit = (e: { key: string; shiftKey: boolean; isComposing: boolean }, finePointer: boolean) =>
  finePointer && e.key === 'Enter' && !e.shiftKey && !e.isComposing;

export const counterVisible = (length: number) => length >= MAX_IDEA * 0.8;
