import { expect, test } from 'vitest';
import { appendVoiceCommand, voiceCommand } from './voiceStructure';

test.each([
  ['Judul: Proyek baru', 'title', 'Proyek baru'],
  ['title Project', 'title', 'Project'],
  ['CABANG Riset', 'branch', '## Riset'],
  ['branch Design', 'branch', '## Design'],
  ['poin Uji prototipe', 'point', '- Uji prototipe'],
  ['point Research', 'point', '- Research'],
  ['subpoin Cari referensi', 'child', '  - Cari referensi'],
  ['subpoint Samples', 'child', '  - Samples'],
])('recognizes one explicit command: %s', (speech, kind, line) => {
  expect(voiceCommand(speech)).toEqual({ kind, line });
});

test.each(['', 'cabang', 'cabang   ', 'kita buat cabang Riset', 'pointless test', 'subpoin:'])('does not guess a command: %s', (speech) => {
  expect(voiceCommand(speech)).toBeNull();
});

test('builds core-compatible Markdown one command at a time', () => {
  let draft = '';
  for (const spoken of ['judul Proyek', 'cabang Riset', 'poin Uji', 'subpoin Sampel', 'subpoin Data', 'cabang Desain', 'poin UI']) {
    const result = appendVoiceCommand(draft, voiceCommand(spoken)!, 5000);
    if ('error' in result) throw Error(result.error);
    draft = result.value;
    expect(result.cursor).toBe(draft.length);
  }
  expect(draft).toBe('Proyek\n## Riset\n- Uji\n  - Sampel\n  - Data\n## Desain\n- UI');
});

test('does not overwrite text, create an orphan or modify an open code fence', () => {
  expect(appendVoiceCommand('Ide', voiceCommand('judul Baru')!, 5000)).toHaveProperty('error');
  expect(appendVoiceCommand('', voiceCommand('cabang Riset')!, 5000)).toHaveProperty('error');
  expect(appendVoiceCommand('Ide', voiceCommand('poin A')!, 5000)).toHaveProperty('error');
  expect(appendVoiceCommand('Ide\n## Riset', voiceCommand('subpoin A')!, 5000)).toHaveProperty('error');
  expect(appendVoiceCommand('Ide\n```\n## Riset', voiceCommand('poin A')!, 5000)).toHaveProperty('error');
  expect(appendVoiceCommand('Ide\n## Riset\n- A\n~~~\n~~~', voiceCommand('subpoin B')!, 5000)).toHaveProperty('error');
  expect(appendVoiceCommand('Ide\n  ## Riset', voiceCommand('poin A')!, 5000)).toHaveProperty('error');
});

test('preserves the exact draft and applies the length limit before mutation', () => {
  const draft = 'Ide\r\n## A\n';
  const command = voiceCommand('poin B')!;
  expect(appendVoiceCommand(draft, command, draft.length + 3)).toEqual({ value: draft + '- B', cursor: draft.length + 3 });
  expect(appendVoiceCommand(draft, command, draft.length + 2)).toHaveProperty('error');
});
