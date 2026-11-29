import type { KeyResult, Options } from './localkey';
import type { FromWorker, ToWorker } from './localkey.worker';

/*
 * Satu worker Python untuk seluruh halaman Tools: dibuat saat jendela LocalKey pertama dibuka,
 * dipakai ulang saat jendela dibuka lagi (Python tidak dimuat dua kali).
 */
export type EngineStatus = 'loading' | 'ready' | 'failed';

let worker: Worker | null = null;
let status: EngineStatus = 'loading';
let seq = 0;
const subs = new Set<() => void>();
const pending = new Map<number, (r: KeyResult | null) => void>();

const setStatus = (s: EngineStatus) => {
  status = s;
  subs.forEach((f) => f());
};
const dropPending = () => {
  pending.forEach((resolve) => resolve(null));
  pending.clear();
};

function start() {
  setStatus('loading');
  const w = new Worker(new URL('./localkey.worker.ts', import.meta.url), { type: 'module' });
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
      resolve?.(data.type === 'result' ? { value: data.value, entropyBits: data.entropyBits, strength: data.strength } : null);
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
export function ensureEngine() {
  if (!worker) start();
}

export const subscribeEngine = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};
export const engineStatus = () => status;

/** Password dari random_password Python; null bila Python gagal atau mengangkat galat. */
export function generateKey(opts: Options): Promise<KeyResult | null> {
  ensureEngine();
  const id = ++seq;
  return new Promise((resolve) => {
    pending.set(id, resolve);
    worker!.postMessage({ type: 'gen', id, opts } satisfies ToWorker);
  });
}

/** Gagal muat: buang worker lama dan mulai lagi dari awal. */
export function retryEngine() {
  worker?.terminate();
  worker = null;
  dropPending();
  start();
}
