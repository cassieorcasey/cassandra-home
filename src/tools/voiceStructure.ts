// Perintah sengaja terpisah dari dikte biasa: satu perintah per sesi, tanpa tebakan.
export type VoiceCommand = { kind: 'title' | 'branch' | 'point' | 'child'; line: string };

export function voiceCommand(transcript: string): VoiceCommand | null {
  const spoken = transcript.trim().replace(/\s+/gu, ' ');
  const match = /^(judul|title|cabang|branch|poin|point|subpoin|subpoint)\b\s*[:,-]?\s+(.+)$/iu.exec(spoken);
  if (!match) return null;
  const content = match[2].trim();
  if (!content) return null;
  switch (match[1].toLowerCase()) {
    case 'judul': case 'title': return { kind: 'title', line: content };
    case 'cabang': case 'branch': return { kind: 'branch', line: `## ${content}` };
    case 'poin': case 'point': return { kind: 'point', line: `- ${content}` };
    default: return { kind: 'child', line: `  - ${content}` };
  }
}

type StructureResult = { value: string; cursor: number } | { error: string };

// Struktur ditambahkan di akhir draf, bukan di tengah baris atau pagar kode.
export function appendVoiceCommand(draft: string, command: VoiceCommand, limit: number): StructureResult {
  // Sama dengan pemisah baris str.splitlines() di inti Python.
  // oxlint-disable-next-line eslint/no-control-regex
  const [title = '', ...body] = draft.split(/\r\n|[\r\n\u0085\u2028\u2029\v\f\u001c-\u001e]/u);
  if (command.kind === 'title' && draft.trim()) return { error: 'Draf sudah berisi teks. Sunting judul secara manual.' };
  if (command.kind !== 'title' && !title.trim()) return { error: 'Isi judul ide terlebih dahulu.' };

  let fenced = false;
  let branch = false;
  let parent = false;
  for (const line of body) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (/^(?:```|~~~)/u.test(trimmed)) { fenced = !fenced; parent = false; continue; }
    if (fenced) continue;
    const indent = (line.match(/^[ \t]*/u)?.[0] ?? '').replace(/\t/gu, '  ').length;
    if (indent < 2 && /^##\s+\S/u.test(trimmed)) { branch = true; parent = false; }
    else if (indent < 2) parent = Boolean(trimmed.replace(/^[-*+](?:\s+|$)/u, '').trim());
  }
  if (fenced) return { error: 'Tutup pagar kode sebelum menambahkan struktur.' };
  if ((command.kind === 'point' || command.kind === 'child') && !branch) return { error: 'Buat cabang terlebih dahulu.' };
  if (command.kind === 'child' && !parent) return { error: 'Buat poin induk terlebih dahulu.' };

  const separator = draft && !/[\r\n]$/u.test(draft) ? '\n' : '';
  const value = command.kind === 'title' ? command.line : draft + separator + command.line;
  return value.length > limit ? { error: `Draf akan melebihi ${limit} karakter.` } : { value, cursor: value.length };
}
