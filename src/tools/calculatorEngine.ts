import type { CalcErrorCode } from './calculator';
import type { FromWorker, ToWorker } from './calculator.worker';
import type { EngineStatus } from './localkeyEngine';

/*
 * Satu worker Python Calculator untuk seluruh halaman Tools: dibuat saat jendela Calculator
 * pertama dibuka, dipakai ulang saat dibuka lagi (Python tidak dimuat dua kali).
 */
export type CalcOutcome = { ok: true; value: number; display: string } | { ok: false; code: CalcErrorCode };

let worker: Worker | null = null;
let status: EngineStatus = 'loading';
let seq = 0;
const subs = new Set<() => void>();
const pending = new Map<number, (r: CalcOutcome) => void>();

const setStatus = (s: EngineStatus) => {
  status = s;
  subs.forEach((f) => f());
};
const dropPending = () => {
  pending.forEach((resolve) => resolve({ ok: false, code: 'other' }));
  pending.clear();
};

function start() {
  setStatus('loading');
  const w = new Worker(new URL('./calculator.worker.ts', import.meta.url), { type: 'module' });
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
      resolve?.(data.type === 'result' ? { ok: true, value: data.value, display: data.display } : { ok: false, code: data.code });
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
export function ensureCalcEngine() {
  if (!worker) start();
}

export const subscribeCalcEngine = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};
export const calcEngineStatus = () => status;

/** Hitung `text` dengan Python; galat apa pun dijawab sebagai kode, tidak pernah ditolak. */
export function evaluateExpr(text: string, degrees: boolean, ans: number | null): Promise<CalcOutcome> {
  ensureCalcEngine();
  const id = ++seq;
  return new Promise((resolve) => {
    pending.set(id, resolve);
    worker!.postMessage({ type: 'eval', id, text, degrees, ans } satisfies ToWorker);
  });
}

/** Gagal muat: buang worker lama dan mulai lagi dari awal. */
export function retryCalcEngine() {
  worker?.terminate();
  worker = null;
  dropPending();
  start();
}
