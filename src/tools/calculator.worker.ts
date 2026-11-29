/*
 * Inti Python Calculator di Pyodide, di module worker: memuat ~10 MB Python tidak boleh
 * mematahkan animasi jendela di thread utama. Terpisah dari worker LocalKey supaya LocalKey
 * tidak berubah.
 */
import { CORE_FILES, CORE_URL, type CalcErrorCode } from './calculator';
import { PYODIDE_URL } from './localkey';

interface PyDict {
  toJs(o: { dict_converter: typeof Object.fromEntries }): { ok: boolean; value?: number; display?: string; code?: string };
  destroy(): void;
}
interface Pyodide {
  FS: { mkdirTree(path: string): void; writeFile(path: string, data: string): void };
  runPython(code: string): unknown;
  globals: { get(name: string): (text: string, degrees: boolean, ans: number | null) => PyDict };
}
export type ToWorker = { type: 'load' } | { type: 'eval'; id: number; text: string; degrees: boolean; ans: number | null };
export type FromWorker =
  | { type: 'ready' }
  | { type: 'failed' }
  | { type: 'result'; id: number; value: number; display: string }
  | { type: 'error'; id: number; code: CalcErrorCode };

const ctx = self as unknown as { postMessage(m: FromWorker): void; onmessage: ((e: MessageEvent<ToWorker>) => void) | null };
const ROOT = '/calculator_core';
const CODES = new Set<string>(['syntax', 'domain', 'too_big', 'no_ans']);

// galat CalcError menjadi kode; galat Python lain dijawab 'other' di sisi JS
const RUNNER = `
import sys
sys.path.insert(0, "${ROOT}")
from calculator import CalcError, evaluate

def _calc_run(text, degrees, ans):
    # null dari JS tiba sebagai JsNull, bukan None
    if not isinstance(ans, (int, float)):
        ans = None
    try:
        r = evaluate(text, degrees=bool(degrees), ans=ans)
        return {"ok": True, "value": r["value"], "display": r["display"]}
    except CalcError as e:
        return {"ok": False, "code": e.code}
`;

let core: Promise<ReturnType<Pyodide['globals']['get']>> | null = null;

async function load() {
  const [{ loadPyodide }, files] = await Promise.all([
    import(/* @vite-ignore */ `${PYODIDE_URL}pyodide.mjs`) as Promise<{ loadPyodide(o: { indexURL: string }): Promise<Pyodide> }>,
    Promise.all(
      CORE_FILES.map(async (name) => {
        // selalu periksa ulang ke server (Pages memberi max-age=600): inti yang baru terbit
        // langsung terpakai, dan ketiga berkas tidak tercampur antarversi; tak berubah = 304
        const res = await fetch(CORE_URL + name, { cache: 'no-cache' });
        if (!res.ok) throw new Error(`missing ${name}`);
        return [name, await res.text()] as const;
      }),
    ),
  ]);
  const py = await loadPyodide({ indexURL: PYODIDE_URL });
  py.FS.mkdirTree(`${ROOT}/calculator`);
  for (const [name, text] of files) py.FS.writeFile(`${ROOT}/calculator/${name}`, text);
  py.runPython(RUNNER);
  return py.globals.get('_calc_run');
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
  try {
    const run = await (core ??= load());
    const r = run(data.text, data.degrees, data.ans);
    try {
      const o = r.toJs({ dict_converter: Object.fromEntries });
      if (o.ok) ctx.postMessage({ type: 'result', id: data.id, value: o.value!, display: o.display! });
      else ctx.postMessage({ type: 'error', id: data.id, code: CODES.has(o.code!) ? (o.code as CalcErrorCode) : 'other' });
    } finally {
      r.destroy();
    }
  } catch (err) {
    console.error(err);
    ctx.postMessage({ type: 'error', id: data.id, code: 'other' });
  }
};
