/*
 * IdeaVault di Tools: logika murni di sisi TypeScript. Aturan konversi ide ke markdown tetap
 * milik inti Python repo ideavault (render_note, unique_name) yang dijalankan lewat Pyodide di
 * worker; berkas ini hanya mengurus inbox, penyimpanan dan bantuan tampilan.
 */

import type { EngineStatus } from './localkeyEngine';
import { toolStorageKey } from './storage';

/** Inti Python yang diterbitkan GitHub Pages repo ideavault. */
export const CORE_URL = 'https://cassieorcasey.github.io/ideavault/py/ideavault/';
export const CORE_FILES = ['__init__.py', 'core.py'] as const;

export const INBOX_KEY = toolStorageKey('ideavault', 'inbox');
export const VAULT_KEY = toolStorageKey('ideavault', 'vault');
export const DRAFT_KEY = toolStorageKey('ideavault', 'draft');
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
  /** diisi inti Python saat mengubah; catatan lama tidak punya dan tampil sebagai markdown */
  mindmap?: boolean;
}

const pad = (n: number) => String(n).padStart(2, '0');
export const localStamp = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

export const newId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 6));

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

/**
 * Kembalikan ide (atau catatan) yang dihapus ke posisinya: di indeks asal `index` bila urutan `ts`
 * (terbaru di depan) tetap terjaga di sana (penting saat beberapa ide tercatat di menit yang sama),
 * selain itu menurut `ts`.
 */
export function restoreIdea<T extends { id: string; ts: string }>(list: T[], idea: T, index?: number): T[] {
  if (list.some((i) => i.id === idea.id)) return list;
  if (index !== undefined && index >= 0 && index <= list.length) {
    const prev = list[index - 1];
    const next = list[index];
    if ((!prev || prev.ts >= idea.ts) && (!next || next.ts <= idea.ts)) return [...list.slice(0, index), idea, ...list.slice(index)];
  }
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

/** Draft composer yang tersimpan (string JSON); rusak atau bukan string menjadi kosong. */
export function parseDraft(raw: string | null): string {
  try {
    const v: unknown = JSON.parse(raw ?? '""');
    return typeof v === 'string' ? v.slice(0, MAX_IDEA) : '';
  } catch {
    return '';
  }
}

const isObj =(v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isStr = (v: unknown): v is string => typeof v === 'string';

export const isIdea = (v: unknown): v is Idea => isObj(v) && isStr(v.id) && isStr(v.ts) && isStr(v.text);
export const isNote = (v: unknown): v is Note =>
  isObj(v) && isStr(v.id) && isStr(v.ts) && isStr(v.name) && isStr(v.markdown) && isStr(v.title) && Array.isArray(v.tags) && v.tags.every(isStr);

export const takenNames = (vault: Note[]) => vault.map((n) => n.name);

/**
 * Baca kunci untuk digabung: null bila isinya tidak bisa dipercaya (diblokir, rusak, bukan array,
 * atau belum ada), supaya penggabungan tidak menganggap semua ide "dihapus di tab lain".
 */
export function tryReadKey<T>(storage: Pick<Storage, 'getItem'>, key: string, guard: (v: unknown) => v is T): T[] | null {
  try {
    const raw = storage.getItem(key);
    if (raw === null) return null;
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? v.filter(guard) : null;
  } catch {
    return null;
  }
}

type Stamped = { id: string; ts: string };
const byTsDesc = <T extends Stamped>(list: T[]) => [...list].sort((a, b) => (a.ts < b.ts ? 1 : a.ts > b.ts ? -1 : 0));

/**
 * Penggabungan tiga arah untuk dua tab yang membuka IdeaVault (review I1). `prev` = isi
 * penyimpanan yang terakhir dikenal tab ini, `next` = keinginan tab ini, `stored` = isi sekarang.
 * Yang ditambahkan tab lain ikut dipertahankan; yang dihapus (atau diubah) tab lain ikut hilang.
 */
export function mergeLists<T extends Stamped>(stored: T[], next: T[], prev: T[]): T[] {
  const prevIds = new Set(prev.map((i) => i.id));
  const storedIds = new Set(stored.map((i) => i.id));
  const nextIds = new Set(next.map((i) => i.id));
  const kept = next.filter((i) => !prevIds.has(i.id) || storedIds.has(i.id));
  const addedElsewhere = stored.filter((i) => !prevIds.has(i.id) && !nextIds.has(i.id));
  return byTsDesc([...kept, ...addedElsewhere]);
}

/**
 * Hasil Python diterapkan hanya pada ide yang masih ada di inbox: ide yang dihapus selagi Python
 * bekerja tidak hidup lagi sebagai catatan, ide yang dicatat selagi itu tetap di inbox.
 */
export function applyConversion(
  inbox: Idea[],
  vault: Note[],
  batch: Idea[],
  notes: Omit<Note, 'id' | 'ts'>[],
): { inbox: Idea[]; vault: Note[]; converted: number } {
  const still = new Set(inbox.map((i) => i.id));
  const made: Note[] = [];
  batch.forEach((idea, i) => {
    if (still.has(idea.id) && notes[i]) made.push({ id: idea.id, ts: idea.ts, ...notes[i] });
  });
  const done = new Set(made.map((n) => n.id));
  return { inbox: inbox.filter((i) => !done.has(i.id)), vault: byTsDesc([...made, ...vault]), converted: made.length };
}

/**
 * Simpan hasil konversi: vault dulu, inbox hanya bila vault tersimpan (review C1). Gagal di vault
 * = penyimpanan tidak berubah sama sekali; gagal di inbox = ide sempat dobel, tidak pernah hilang.
 */
export function persistConversion(storage: Pick<Storage, 'setItem'>, inbox: Idea[], vault: Note[]): 'ok' | 'vault-failed' | 'inbox-failed' {
  if (!writeKey(storage, VAULT_KEY, vault)) return 'vault-failed';
  return writeKey(storage, INBOX_KEY, inbox) ? 'ok' : 'inbox-failed';
}

/** Esc: tutup sheet bila terbuka, telan selama sheet beranimasi keluar, selain itu teruskan. */
export const escAction = (sheet: { closing: boolean; dirty?: boolean } | null): 'pass' | 'close-sheet' | 'swallow' | 'hold' =>
  !sheet ? 'pass' : sheet.closing ? 'swallow' : sheet.dirty ? 'hold' : 'close-sheet';

// ---- edit ----

const CREATED_RE = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})$/;

/**
 * Teks asli dan waktu dibuat dari frontmatter catatan, meniru read_meta inti Python: hanya blok
 * `---` pembuka yang dibaca, nilai pertama tiap kunci menang. Null untuk catatan tanpa `source`
 * (dibuat sebelum fitur edit) atau JSON yang rusak.
 */
export function noteSource(markdown: string): { created: string; source: string } | null {
  const lines = markdown.replace(/^﻿/, '').replace(/\r\n|\r/g, '\n').split('\n');
  const end = lines.indexOf('---', 1);
  if (lines[0] !== '---' || end < 0) return null;
  const fields = new Map<string, string>();
  for (const line of lines.slice(1, end)) {
    const at = line.indexOf(':');
    if (at < 0) continue;
    const key = line.slice(0, at).trim();
    if (!fields.has(key)) fields.set(key, line.slice(at + 1).trim());
  }
  const created = CREATED_RE.exec(fields.get('created') ?? '');
  const raw = fields.get('source');
  if (!created || raw === undefined) return null;
  try {
    const source: unknown = JSON.parse(raw);
    return typeof source === 'string' ? { created: `${created[1]}T${created[2]}`, source } : null;
  } catch {
    return null;
  }
}

/** Teks hasil edit: akhir baris jadi \n, spasi di ujung dibuang (sama dengan CLI). */
export const cleanEdit = (text: string) => text.replace(/\r\n|\r/g, '\n').trim();

/** Ganti teks satu ide; `id` dan `ts` tetap. Id tak dikenal mengembalikan `list` yang sama. */
export function replaceIdea(list: Idea[], id: string, text: string): Idea[] {
  return list.some((i) => i.id === id) ? list.map((i) => (i.id === id ? { ...i, text } : i)) : list;
}

/** Ganti isi satu catatan hasil render ulang; `id`, `ts` dan nama berkas tetap. */
export function replaceNote(list: Note[], id: string, rendered: Pick<Note, 'markdown' | 'title' | 'tags' | 'mindmap'>): Note[] {
  return list.some((n) => n.id === id) ? list.map((n) => (n.id === id ? { ...n, ...rendered } : n)) : list;
}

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

// ---- mind map ----

/** Cabang mind map ditulis di teks ide sendiri (aturan di inti Python, parse_branches). */
export const BRANCH_HINT = '## Nama = cabang baru · baris di bawahnya = isinya · 2 spasi = anak';

export interface MindNode {
  text: string;
  children: MindNode[];
}
export interface MindSection {
  name: string;
  nodes: MindNode[];
}

const HEADING_RE = /^## (.+)$/;
const ITEM_RE = /^((?: {2})*)- (.+)$/;

/**
 * Baca badan markdown mind map buatan inti Python ("# ide", lalu "## Cabang" berisi daftar "-"
 * menjorok 2 spasi per tingkat) menjadi pohon. Ketat: bentuk lain mengembalikan null.
 */
export function parseMindmap(markdown: string): MindSection[] | null {
  const [title, ...lines] = noteMarkdownParts(markdown).body.split('\n').filter(Boolean);
  if (!title?.startsWith('# ')) return null;
  const sections: MindSection[] = [];
  let path: MindNode[] = []; // simpul terakhir di tiap tingkat
  for (const line of lines) {
    const heading = HEADING_RE.exec(line);
    if (heading) {
      sections.push({ name: heading[1], nodes: [] });
      path = [];
      continue;
    }
    const item = ITEM_RE.exec(line);
    const section = sections[sections.length - 1];
    if (!item || !section) return null;
    const depth = item[1].length / 2;
    if (depth > path.length) return null;
    const node: MindNode = { text: item[2], children: [] };
    path.length = depth;
    (depth ? path[depth - 1].children : section.nodes).push(node);
    path.push(node);
  }
  // cabang kosong tetap sah: tampil di peta sebagai simpul tanpa anak
  return sections.length ? sections : null;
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

/**
 * Enter menyimpan hanya dengan pointer halus, tanpa Shift, dan tidak saat IME menyusun. Safari
 * mengirim Enter penutup susunan IME dengan isComposing false tetapi keyCode 229.
 */
export const shouldSubmit = (e: { key: string; shiftKey: boolean; isComposing: boolean; keyCode?: number }, finePointer: boolean) =>
  finePointer && e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229;

export const counterVisible = (length: number) => length >= MAX_IDEA * 0.8;

/** Keadaan extended FAB menurut status Python dan jumlah ide yang belum diubah. */
export function fabState(engine: EngineStatus, pending: number): { visible: boolean; kind: EngineStatus; label: string } {
  const label = engine === 'loading' ? 'Menyiapkan…' : engine === 'failed' ? 'Gagal dimuat · Coba lagi' : `Ubah ${pending} ide`;
  return { visible: pending > 0, kind: engine, label };
}

/** Bottom sheet ponsel menutup bila diseret jauh (≥ 80 px) atau cepat (≥ 24 px dan ≥ 0.6 px/ms). */
export const shouldDismiss = (dy: number, vy: number) => dy >= 80 || (dy >= 24 && vy >= 0.6);

/** Satu file .md yang dipilih pengguna; `modified` = YYYY-MM-DDTHH:MM waktu lokal. */
export interface ImportFile {
  name: string;
  text: string;
  modified: string;
}

/** Hasil `import_markdown` Python untuk satu file. */
export type ImportResult =
  | { kind: 'ideavault' | 'converted'; name: string; markdown: string; title: string; tags: string[]; created: string; mindmap: boolean }
  | { kind: 'skipped'; reason: string };

export interface ImportPlan {
  /** yang akan ditambahkan, urutan masukan, id unik, ts = created */
  notes: Note[];
  skipped: { file: string; reason: string }[];
  counts: { ideavault: number; converted: number; skipped: number };
}

/** Satukan hasil Python dengan vault: nama sudah ada di vault atau di batch lebih dulu → duplikat. */
export function planImport(vault: Note[], files: ImportFile[], results: ImportResult[], makeId: () => string): ImportPlan {
  const taken = new Set(vault.map((x) => x.name));
  const plan: ImportPlan = { notes: [], skipped: [], counts: { ideavault: 0, converted: 0, skipped: 0 } };
  const skip = (file: string, reason: string) => {
    plan.skipped.push({ file, reason });
    plan.counts.skipped++;
  };
  files.forEach((f, i) => {
    const r = results[i];
    if (!r) return skip(f.name, 'tidak terbaca');
    if (r.kind === 'skipped') return skip(f.name, r.reason);
    if (taken.has(r.name)) return skip(f.name, 'duplikat');
    taken.add(r.name);
    plan.counts[r.kind]++;
    plan.notes.push({ id: makeId(), ts: r.created, name: r.name, markdown: r.markdown, title: r.title, tags: r.tags, mindmap: r.mindmap });
  });
  return plan;
}

/** Tambahkan catatan hasil rencana ke vault, terbaru di depan (byTsDesc). */
export const applyImport = (vault: Note[], plan: ImportPlan): Note[] => byTsDesc([...vault, ...plan.notes]);

export const importSummary = (plan: ImportPlan): string => {
  const total = plan.notes.length + plan.skipped.length;
  if (!total) return 'Tidak ada file';
  const { ideavault, converted, skipped } = plan.counts;
  const parts = [
    ideavault && `${ideavault} format IdeaVault`,
    converted && `${converted} dikonversi`,
    skipped && `${skipped} dilewati`,
  ].filter(Boolean);
  return `${total} file: ${parts.join(', ')}`;
};

/** Batas panjang nama file unduhan (tanpa `.md`). */
const DOWNLOAD_MAX = 80;

/**
 * Nama file saat catatan diunduh: judul catatan, bukan `name` bercap tanggal dari inti Python.
 * Karakter yang dilarang sistem file dibuang, spasi dirapikan, titik di ujung dibuang. Judul kosong →
 * `name` tanpa cap tanggal, atau `catatan.md`.
 */
export function downloadName(note: Pick<Note, 'title' | 'name'>): string {
  const clean = (s: string) =>
    s
      // oxlint-disable-next-line no-control-regex
      .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, DOWNLOAD_MAX)
      .replace(/[.\s]+$/, '');
  const title = clean(note.title);
  if (title) return `${title}.md`;
  const rest = clean(note.name.replace(/\.md$/i, '').replace(/^\d{4}-\d{2}-\d{2}-\d{4}-?/, ''));
  return `${rest || 'catatan'}.md`;
}
