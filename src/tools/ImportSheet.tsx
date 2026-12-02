import { useEffect } from 'react';
import { SheetFrame } from './IdeaSheet';
import { importSummary, type ImportPlan } from './ideavault';

interface Props {
  plan: ImportPlan;
  closing: boolean;
  saving: boolean;
  onSave(): void;
  /** Batal, Esc, atau klik latar: tidak ada yang disimpan */
  onCancel(): void;
  onExited(): void;
}

/**
 * Ringkasan unggah .md sebelum disimpan: jumlah per jenis, file yang dilewati beserta alasannya,
 * lalu Simpan atau Batal. Memakai kerangka sheet yang sama dengan detail kartu.
 */
export function ImportSheet({ plan, closing, saving, onSave, onCancel, onExited }: Props) {
  // Esc menutup lembar ini saja, tidak diteruskan ke penutup jendela Tools
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      e.stopPropagation();
      if (!closing) onCancel();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [closing, onCancel]);

  const empty = plan.notes.length === 0;
  return (
    <SheetFrame closing={closing} onClose={onCancel} onExited={onExited} label="Ringkasan unggah" title="Unggah markdown">
      <p className="iv-import-summary" role="status">
        {importSummary(plan)}
      </p>
      {plan.skipped.length > 0 && (
        <ul className="iv-import-list" tabIndex={0} aria-label="File yang dilewati">
          {plan.skipped.map((s, i) => (
            <li key={i}>
              <span className="iv-import-file">{s.file}</span>
              <span className="iv-import-reason">{s.reason}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="iv-sheet-actions">
        <button type="button" className="iv-btn is-tonal iv-state" onClick={onSave} disabled={empty || saving}>
          {saving ? 'Menyimpan…' : 'Simpan'}
        </button>
        <button type="button" className="iv-btn is-outlined iv-state" onClick={onCancel} disabled={saving}>
          Batal
        </button>
      </div>
    </SheetFrame>
  );
}
