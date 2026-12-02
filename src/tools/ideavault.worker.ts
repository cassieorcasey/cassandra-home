/*
 * Inti Python IdeaVault di Pyodide, di module worker: memuat ~10 MB Python tidak boleh
 * mematahkan animasi jendela di thread utama. Terpisah dari worker LocalKey dan Calculator
 * supaya keduanya tidak berubah.
 */
import { CORE_FILES, CORE_URL, type ImportFile, type ImportResult } from './ideavault';
import { PYODIDE_URL } from './localkey';

export interface ConvertItem {
  text: string;
  ts: string;
}
export interface ConvertedNote {
  name: string;
  markdown: string;
  title: string;
  tags: string[];
  mindmap: boolean;
}

interface Pyodide {
  FS: { mkdirTree(path: string): void; writeFile(path: string, data: string): void };
  runPython(code: string): unknown;
  globals: { get(name: string): (...args: string[]) => string };
}
/** Catatan yang dirender ulang dari teks hasil edit; nama berkas tidak berubah. */
export type RenderedNote = Omit<ConvertedNote, 'name'>;
export type ToWorker =
  | { type: 'load' }
  | { type: 'convert'; id: number; items: ConvertItem[]; taken: string[] }
  | { type: 'render'; id: number; text: string; created: string }
  | { type: 'import'; id: number; files: ImportFile[]; max: number };
export type FromWorker =
  | { type: 'ready' }
  | { type: 'failed' }
  | { type: 'result'; id: number; notes: ConvertedNote[] }
  | { type: 'rendered'; id: number; note: RenderedNote }
  | { type: 'imported'; id: number; results: ImportResult[] }
  | { type: 'error'; id: number };

const ctx = self as unknown as { postMessage(m: FromWorker): void; onmessage: ((e: MessageEvent<ToWorker>) => void) | null };
const ROOT = '/ideavault_core';

// data lewat JSON (bukan proxy JS): tidak ada objek Python yang perlu di-destroy
const RUNNER = `
import json
import sys
sys.path.insert(0, "${ROOT}")
from ideavault.core import import_markdown, parse_branches, render_note, unique_name

def _iv_note(text, created):
    note = render_note(text, created)
    note["mindmap"] = parse_branches(text)["mindmap"]
    return note

def _iv_run(items_json, taken_json):
    taken = set(json.loads(taken_json))
    notes = []
    for item in json.loads(items_json):
        note = _iv_note(item["text"], item["ts"])
        note["name"] = unique_name(note["name"], taken)
        taken.add(note["name"])
        notes.append(note)
    return json.dumps(notes, ensure_ascii=False)

def _iv_render(text, created):
    note = _iv_note(text, created)
    del note["name"]
    return json.dumps(note, ensure_ascii=False)

def _iv_import(files_json, max_source):
    return json.dumps(
        [import_markdown(f["text"], f["name"], f["modified"], int(max_source)) for f in json.loads(files_json)],
        ensure_ascii=False,
    )
`;

type PyFn = ReturnType<Pyodide['globals']['get']>;

let core: Promise<{ run: PyFn; render: PyFn; importer: PyFn }> | null = null;

async function load() {
  const [{ loadPyodide }, files] = await Promise.all([
    import(/* @vite-ignore */ `${PYODIDE_URL}pyodide.mjs`) as Promise<{ loadPyodide(o: { indexURL: string }): Promise<Pyodide> }>,
    Promise.all(
      CORE_FILES.map(async (name) => {
        // selalu periksa ulang ke server (Pages memberi max-age=600): inti yang baru terbit
        // langsung terpakai dan berkas tidak tercampur antarversi; tak berubah = 304
        const res = await fetch(CORE_URL + name, { cache: 'no-cache' });
        if (!res.ok) throw new Error(`missing ${name}`);
        return [name, await res.text()] as const;
      }),
    ),
  ]);
  const py = await loadPyodide({ indexURL: PYODIDE_URL });
  py.FS.mkdirTree(`${ROOT}/ideavault`);
  for (const [name, text] of files) py.FS.writeFile(`${ROOT}/ideavault/${name}`, text);
  py.runPython(RUNNER);
  return { run: py.globals.get('_iv_run'), render: py.globals.get('_iv_render'), importer: py.globals.get('_iv_import') };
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
  // galat Python apa pun dijawab 'error', tidak pernah dibiarkan tanpa jawaban
  try {
    const py = await (core ??= load());
    if (data.type === 'render') {
      ctx.postMessage({ type: 'rendered', id: data.id, note: JSON.parse(py.render(data.text, data.created)) as RenderedNote });
      return;
    }
    if (data.type === 'import') {
      // max dikirim sebagai string; Python mengubahnya dengan int()
      const results = JSON.parse(py.importer(JSON.stringify(data.files), String(data.max))) as ImportResult[];
      ctx.postMessage({ type: 'imported', id: data.id, results });
      return;
    }
    const notes = JSON.parse(py.run(JSON.stringify(data.items), JSON.stringify(data.taken))) as ConvertedNote[];
    ctx.postMessage({ type: 'result', id: data.id, notes });
  } catch (err) {
    console.error(err);
    ctx.postMessage({ type: 'error', id: data.id });
  }
};
