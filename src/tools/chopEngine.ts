import type { ChopWorkerFile, ChopWorkerOptions, FromChopWorker, ToChopWorker } from './chop.worker';

/*
 * Satu worker Python + Pillow untuk seluruh halaman Tools: dibuat saat jendela Chop pertama dibuka,
 * dipakai ulang saat jendela dibuka lagi sehingga Pyodide dan Pillow tidak dimuat dua kali.
 */
export type ChopEngineStatus = 'loading' | 'ready' | 'failed';

export type ChopFileEvent =
  | {
      kind: 'done';
      fileId: string;
      sourceName: string;
      outputName: string;
      inputBytes: number;
      outputBytes: number;
      width: number;
      height: number;
      bytes: Uint8Array;
    }
  | {
      kind: 'error';
      fileId: string;
      sourceName: string;
      message: string;
    };

interface ActiveJob {
  onFile: (event: ChopFileEvent) => void;
  resolve: (completed: boolean) => void;
}

let worker: Worker | null = null;
let status: ChopEngineStatus = 'loading';
let seq = 0;
const subs = new Set<() => void>();
const jobs = new Map<number, ActiveJob>();

const setStatus = (s: ChopEngineStatus) => {
  status = s;
  subs.forEach((f) => f());
};

const dropJobs = () => {
  jobs.forEach((job) => job.resolve(false));
  jobs.clear();
};

function start() {
  setStatus('loading');
  const w = new Worker(new URL('./chop.worker.ts', import.meta.url), { type: 'module' });
  worker = w;
  w.onmessage = ({ data }: MessageEvent<FromChopWorker>) => {
    if (w !== worker) return; // worker lama sesudah retry
    if (data.type === 'ready') {
      setStatus('ready');
      return;
    }
    if (data.type === 'failed') {
      setStatus('failed');
      dropJobs();
      return;
    }
    const job = jobs.get(data.jobId);
    if (!job) return;
    if (data.type === 'file-done') {
      job.onFile({
        kind: 'done',
        fileId: data.fileId,
        sourceName: data.sourceName,
        outputName: data.outputName,
        inputBytes: data.inputBytes,
        outputBytes: data.outputBytes,
        width: data.width,
        height: data.height,
        bytes: new Uint8Array(data.bytes),
      });
    } else if (data.type === 'file-error') {
      job.onFile({
        kind: 'error',
        fileId: data.fileId,
        sourceName: data.sourceName,
        message: data.message,
      });
    } else if (data.type === 'done') {
      jobs.delete(data.jobId);
      job.resolve(true);
    }
  };
  w.onerror = () => {
    if (w !== worker) return;
    setStatus('failed');
    dropJobs();
  };
  w.postMessage({ type: 'load' } satisfies ToChopWorker);
}

/** Pastikan worker Chop berjalan (aman dipanggil berkali-kali). */
export function ensureChopEngine() {
  if (!worker) start();
}

export const subscribeChopEngine = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};

export const chopEngineStatus = () => status;

/** Kirim satu antrean gambar ke worker; hasil tiap file dilaporkan segera lewat `onFile`. */
export function processChopBatch(
  files: readonly ChopWorkerFile[],
  opts: ChopWorkerOptions,
  onFile: (event: ChopFileEvent) => void,
): Promise<boolean> {
  ensureChopEngine();
  const jobId = ++seq;
  // salin buffer watermark PNG agar buffer milik UI tidak terlepas (detached) saat ditransfer
  const wmCopy = opts.watermarkMode === 'png' && opts.watermarkPngBytes ? opts.watermarkPngBytes.slice(0) : null;
  const payloadFiles = files.map((f) => ({ fileId: f.fileId, name: f.name, bytes: f.bytes }));
  const transfers: Transferable[] = payloadFiles.map((f) => f.bytes);
  if (wmCopy) transfers.push(wmCopy);

  return new Promise((resolve) => {
    jobs.set(jobId, { onFile, resolve });
    worker!.postMessage(
      {
        type: 'process',
        jobId,
        files: payloadFiles,
        opts: { ...opts, watermarkPngBytes: wmCopy },
      } satisfies ToChopWorker,
      transfers,
    );
  });
}

/** Gagal muat: hentikan worker lama dan muat ulang dari awal. */
export function retryChopEngine() {
  worker?.terminate();
  worker = null;
  dropJobs();
  start();
}
