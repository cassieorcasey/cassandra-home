/*
 * Inti Python IdeaVault di Pyodide, di module worker: memuat ~10 MB Python tidak boleh
 * mematahkan animasi jendela di thread utama. Terpisah dari worker LocalKey dan Calculator
 * supaya keduanya tidak berubah.
 */
import { CORE_FILES, CORE_URL } from './ideavault';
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
  globals: { get(name: string): (itemsJson: string, takenJson: string, branchText: string) => string };
}
/** `branches` = teks berformat cabang.txt; kosong berarti cabang bawaan inti Python. */
export type ToWorker = { type: 'load' } | { type: 'convert'; id: number; items: ConvertItem[]; taken: string[]; branches: string };
export type FromWorker =
  | { type: 'ready' }
  | { type: 'failed' }
  | { type: 'result'; id: number; notes: ConvertedNote[]; warnings: string[] }
  /** teks cabang tidak punya satu pun baris sah: tidak ada yang diubah */
  | { type: 'rejected'; id: number; reasons: string[] }
  | { type: 'error'; id: number };
type RunResult = { ok: true; notes: ConvertedNote[]; warnings: string[] } | { ok: false; warnings: string[] };

const ctx = self as unknown as { postMessage(m: FromWorker): void; onmessage: ((e: MessageEvent<ToWorker>) => void) | null };
const ROOT = '/ideavault_core';

// data lewat JSON (bukan proxy JS): tidak ada objek Python yang perlu di-destroy
const RUNNER = `
import json
import sys
sys.path.insert(0, "${ROOT}")
from ideavault.core import DEFAULT_BRANCHES, parse_branch_list, parse_branches, render_note, unique_name

def _iv_run(items_json, taken_json, branch_text):
    if branch_text.replace("\\ufeff", "").strip():
        branches, warnings = parse_branch_list(branch_text)
    else:
        branches, warnings = DEFAULT_BRANCHES, []
    if not branches:
        return json.dumps({"ok": False, "warnings": warnings}, ensure_ascii=False)
    taken = set(json.loads(taken_json))
    notes = []
    for item in json.loads(items_json):
        note = render_note(item["text"], item["ts"], branches)
        note["mindmap"] = parse_branches(item["text"], branches)["mindmap"]
        note["name"] = unique_name(note["name"], taken)
        taken.add(note["name"])
        notes.append(note)
    return json.dumps({"ok": True, "notes": notes, "warnings": warnings}, ensure_ascii=False)
`;

let core: Promise<ReturnType<Pyodide['globals']['get']>> | null = null;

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
  return py.globals.get('_iv_run');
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
    const run = await (core ??= load());
    const out = JSON.parse(run(JSON.stringify(data.items), JSON.stringify(data.taken), data.branches)) as RunResult;
    ctx.postMessage(
      out.ok ? { type: 'result', id: data.id, notes: out.notes, warnings: out.warnings } : { type: 'rejected', id: data.id, reasons: out.warnings },
    );
  } catch (err) {
    console.error(err);
    ctx.postMessage({ type: 'error', id: data.id });
  }
};
