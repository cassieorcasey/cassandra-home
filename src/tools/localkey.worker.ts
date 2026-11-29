/*
 * Python asli LocalKey di Pyodide, di module worker: memuat dan mengompilasi ~10 MB Python
 * tidak boleh mematahkan animasi jendela di thread utama. Isinya meniru loadCore/generate di
 * bridge.js demo web; validasi opsi sudah dilakukan pemanggil (localkey.ts).
 */
import { CORE_FILES, CORE_URL, PYODIDE_URL, strengthEn, type Options } from './localkey';

interface PyResult {
  value: string;
  entropy_bits: number;
  strength: string;
  destroy(): void;
}
interface Pyodide {
  FS: { mkdirTree(path: string): void; writeFile(path: string, data: string): void };
  runPython(code: string): unknown;
  pyimport(name: string): { random_password: { callKwargs(kw: Record<string, unknown>): PyResult } };
}
export type ToWorker = { type: 'load' } | { type: 'gen'; id: number; opts: Options };
export type FromWorker =
  | { type: 'ready' }
  | { type: 'failed' }
  | { type: 'result'; id: number; value: string; entropyBits: number; strength: ReturnType<typeof strengthEn> }
  | { type: 'error'; id: number };

const ctx = self as unknown as { postMessage(m: FromWorker): void; onmessage: ((e: MessageEvent<ToWorker>) => void) | null };
const ROOT = '/localkey_core';

let core: Promise<ReturnType<Pyodide['pyimport']>> | null = null;

async function load() {
  // runtime dan berkas inti diambil bersamaan
  const [{ loadPyodide }, files] = await Promise.all([
    import(/* @vite-ignore */ `${PYODIDE_URL}pyodide.mjs`) as Promise<{ loadPyodide(o: { indexURL: string }): Promise<Pyodide> }>,
    Promise.all(
      CORE_FILES.map(async (name) => {
        // selalu periksa ulang ke server (Pages memberi max-age=600): inti yang baru terbit
        // langsung terpakai, dan berkas inti tidak tercampur antarversi; tak berubah = 304
        const res = await fetch(CORE_URL + name, { cache: 'no-cache' });
        if (!res.ok) throw new Error(`missing ${name}`);
        return [name, await res.text()] as const;
      }),
    ),
  ]);
  const py = await loadPyodide({ indexURL: PYODIDE_URL });
  py.FS.mkdirTree(`${ROOT}/localkey`);
  for (const [name, text] of files) py.FS.writeFile(`${ROOT}/localkey/${name}`, text);
  py.runPython(`import sys\nsys.path.insert(0, "${ROOT}")`);
  return py.pyimport('localkey');
}

ctx.onmessage = async ({ data }) => {
  if (data.type === 'load') {
    core ??= load();
    try {
      await core;
      ctx.postMessage({ type: 'ready' });
    } catch (err) {
      console.error(err);
      ctx.postMessage({ type: 'failed' });
    }
    return;
  }
  // permintaan sebelum Python siap menunggu muatan yang sama
  try {
    const lk = await (core ??= load());
    const o = data.opts;
    const r = lk.random_password.callKwargs({
      length: o.length,
      lowercase: o.lowercase,
      uppercase: o.uppercase,
      digits: o.digits,
      symbols: o.symbols,
      require_each: o.requireEach,
      exclude_ambiguous: o.excludeAmbiguous,
    });
    try {
      ctx.postMessage({ type: 'result', id: data.id, value: r.value, entropyBits: r.entropy_bits, strength: strengthEn(r.strength) });
    } finally {
      r.destroy();
    }
  } catch {
    ctx.postMessage({ type: 'error', id: data.id });
  }
};
