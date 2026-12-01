import type { ConvertItem, ConvertedNote, FromWorker, ToWorker } from './ideavault.worker';
import type { EngineStatus } from './localkeyEngine';

/*
 * Satu worker Python IdeaVault untuk seluruh halaman Tools: dibuat saat jendela IdeaVault
 * pertama dibuka, dipakai ulang saat dibuka lagi (Python tidak dimuat dua kali).
 */
export type ConvertOutcome = { ok: true; notes: ConvertedNote[]; warnings: string[] } | { ok: false; branchErrors?: string[] };

let worker: Worker | null = null;
let status: EngineStatus = 'loading';
let seq = 0;
const subs = new Set<() => void>();
const pending = new Map<number, (r: ConvertOutcome) => void>();

const setStatus = (s: EngineStatus) => {
  status = s;
  subs.forEach((f) => f());
};
// worker gagal: semua permintaan yang menunggu dijawab gagal, inbox tidak disentuh
const dropPending = () => {
  pending.forEach((resolve) => resolve({ ok: false }));
  pending.clear();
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
      const resolve = pending.get(data.id);
      pending.delete(data.id);
      if (data.type === 'result') resolve?.({ ok: true, notes: data.notes, warnings: data.warnings });
      else resolve?.(data.type === 'rejected' ? { ok: false, branchErrors: data.reasons } : { ok: false });
    }
  };
  w.onerror = () => {
    if (w !== worker) return;
    setStatus('failed');
    dropPending();
  };
  w.postMessage({ type: 'load' } satisfies ToWorker);
}

/** Pastikan worker berjalan (aman dipanggil berkali-kali). */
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

/**
 * Ubah ide jadi markdown dengan Python. `notes` searah dengan `items`, nama sudah unik terhadap
 * `taken` dan satu sama lain. `branches` = teks cabang mind map (kosong = bawaan); bila tidak ada
 * baris yang sah, jawabannya membawa `branchErrors`. Galat apa pun dijawab `{ ok: false }`, tidak
 * pernah ditolak.
 */
export function convertIdeas(items: ConvertItem[], taken: string[], branches: string): Promise<ConvertOutcome> {
  ensureIdeaEngine();
  const id = ++seq;
  return new Promise((resolve) => {
    // hanya jawaban permintaan terakhir yang dipakai: permintaan lama dijawab gagal
    dropPending();
    pending.set(id, resolve);
    worker!.postMessage({ type: 'convert', id, items, taken, branches } satisfies ToWorker);
  });
}

/** Gagal muat: buang worker lama dan mulai lagi dari awal. */
export function retryIdeaEngine() {
  worker?.terminate();
  worker = null;
  dropPending();
  start();
}
