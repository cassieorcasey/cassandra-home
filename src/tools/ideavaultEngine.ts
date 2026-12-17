import type { ConvertItem, ConvertedNote, FromWorker, RenderedNote, ToWorker } from './ideavault.worker';
import type { EngineStatus } from './localkeyEngine';
import { MAX_IDEA, type ImportFile, type ImportResult } from './ideavault';

export type ConvertOutcome = { ok: true; notes: ConvertedNote[] } | { ok: false };
export type RenderOutcome = { ok: true; note: RenderedNote } | { ok: false };

export type ImportOutcome = { ok: true; results: ImportResult[] } | { ok: false };

type Kind = 'convert' | 'render' | 'import';
type Answer = Extract<FromWorker, { id: number }>;

let worker: Worker | null = null;
let status: EngineStatus = 'loading';
let seq = 0;
const subs = new Set<() => void>();
const pending = new Map<number, { kind: Kind; answer(a: Answer | null): void }>();

const setStatus = (s: EngineStatus) => {
  status = s;
  subs.forEach((f) => f());
};
const dropPending = (kind?: Kind) => {
  for (const [id, p] of pending) {
    if (kind && p.kind !== kind) continue;
    pending.delete(id);
    p.answer(null);
  }
};

function start() {
  setStatus('loading');
  const w = new Worker(new URL('./ideavault.worker.ts', import.meta.url), { type: 'module' });
  worker = w;
  w.onmessage = ({ data }: MessageEvent<FromWorker>) => {
    if (w !== worker) return; // worker lama sesudah retry
    if (data.type === 'ready') setStatus('ready');
    else if (data.type === 'failed') {
      setStatus('failed');
      dropPending();
    } else {
      const p = pending.get(data.id);
      pending.delete(data.id);
      p?.answer(data);
    }
  };
  w.onerror = () => {
    if (w !== worker) return;
    setStatus('failed');
    dropPending();
  };
  w.postMessage({ type: 'load' } satisfies ToWorker);
}

export function ensureIdeaEngine() {
  if (!worker) start();
}

export const subscribeIdeaEngine = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};
export const ideaEngineStatus = () => status;

function ask(kind: Kind, message: (id: number) => ToWorker, answer: (a: Answer | null) => void) {
  ensureIdeaEngine();
  const id = ++seq;
  dropPending(kind);
  pending.set(id, { kind, answer });
  worker!.postMessage(message(id));
}

export function convertIdeas(items: ConvertItem[], taken: string[]): Promise<ConvertOutcome> {
  return new Promise((resolve) =>
    ask(
      'convert',
      (id) => ({ type: 'convert', id, items, taken }),
      (a) => resolve(a?.type === 'result' ? { ok: true, notes: a.notes } : { ok: false }),
    ),
  );
}

// Render edit tidak menggugurkan Convert/Import yang berjalan (dan sebaliknya).
export function renderNote(text: string, created: string): Promise<RenderOutcome> {
  return new Promise((resolve) =>
    ask(
      'render',
      (id) => ({ type: 'render', id, text, created }),
      (a) => resolve(a?.type === 'rendered' ? { ok: true, note: a.note } : { ok: false }),
    ),
  );
}

export function importMarkdown(files: ImportFile[]): Promise<ImportOutcome> {
  return new Promise((resolve) =>
    ask(
      'import',
      (id) => ({ type: 'import', id, files, max: MAX_IDEA }),
      (a) => resolve(a?.type === 'imported' ? { ok: true, results: a.results } : { ok: false }),
    ),
  );
}

export function retryIdeaEngine() {
  worker?.terminate();
  worker = null;
  dropPending();
  start();
}
