import { useState, type ComponentProps } from 'react';
import { DEFAULT_BRANCH_TEXT, MAX_BRANCHES_TEXT, branchList } from './ideavault';
import { SheetFrame } from './IdeaSheet';

interface Props extends Pick<ComponentProps<typeof SheetFrame>, 'closing' | 'onClose' | 'onExited'> {
  /** teks tersimpan; kosong = cabang bawaan */
  text: string;
  /** alasan dari inti Python saat konversi ditolak */
  errors: string[];
  onSave(text: string): void;
}

/** Atur cabang mind map, satu "kode: Nama" per baris (format cabang.txt di CLI). */
export function IdeaBranches({ text, errors, onSave, ...frame }: Props) {
  const [draft, setDraft] = useState(text || DEFAULT_BRANCH_TEXT);
  const list = branchList(draft);
  const skipped = draft.trim() ? draft.split('\n').filter((l) => l.trim()).length - list.length : 0;
  return (
    <SheetFrame {...frame} label="Cabang mind map" title="Cabang">
      <div className="iv-branches">
        {errors.length > 0 && (
          <ul className="iv-branch-errors" aria-label="Alasan konversi dibatalkan">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}
        <label htmlFor="iv-branch-text">Satu cabang per baris, ditulis kode: Nama</label>
        <textarea
          id="iv-branch-text"
          rows={6}
          value={draft}
          maxLength={MAX_BRANCHES_TEXT}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          aria-describedby="iv-branch-read"
          onChange={(e) => setDraft(e.target.value)}
        />
        <p id="iv-branch-read" aria-live="polite">
          {list.length
            ? `Terbaca: ${list.map(([code, name]) => `${code} → ${name}`).join(' · ')}`
            : 'Belum ada cabang yang sah: ide tidak akan diubah.'}
          {skipped > 0 && ` (${skipped} baris diabaikan)`}
        </p>
      </div>
      <div className="iv-sheet-actions">
        <button type="button" className="iv-btn is-tonal iv-state" onClick={() => onSave(draft)}>
          Simpan
        </button>
        <button type="button" className="iv-btn is-outlined iv-state" onClick={() => onSave('')}>
          Pakai bawaan
        </button>
      </div>
    </SheetFrame>
  );
}
