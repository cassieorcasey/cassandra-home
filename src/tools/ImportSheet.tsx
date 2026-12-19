import { useEffect } from 'react';
import type { HomeLang } from '../lib/homeCopy';
import { SheetFrame } from './IdeaSheet';
import { importSummary, type ImportPlan } from './ideavault';

interface Props {
  lang?: HomeLang;
  plan: ImportPlan;
  closing: boolean;
  saving: boolean;
  onSave(): void;
  onCancel(): void;
  onExited(): void;
}

const COPY = {
  en: {
    label: 'Upload summary',
    title: 'Upload markdown',
    skippedAria: 'Skipped files',
    saving: 'Saving…',
    save: 'Save',
    cancel: 'Cancel',
  },
  id: {
    label: 'Ringkasan unggah',
    title: 'Unggah markdown',
    skippedAria: 'File yang dilewati',
    saving: 'Menyimpan…',
    save: 'Simpan',
    cancel: 'Batal',
  },
} as const;

export function ImportSheet({ lang = 'en', plan, closing, saving, onSave, onCancel, onExited }: Props) {
  const copy = COPY[lang];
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
    <SheetFrame lang={lang} closing={closing} onClose={onCancel} onExited={onExited} label={copy.label} title={copy.title}>
      <p className="iv-import-summary" role="status">
        {importSummary(plan, lang)}
      </p>
      {plan.skipped.length > 0 && (
        <ul className="iv-import-list" tabIndex={0} aria-label={copy.skippedAria}>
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
          {saving ? copy.saving : copy.save}
        </button>
        <button type="button" className="iv-btn is-outlined iv-state" onClick={onCancel} disabled={saving}>
          {copy.cancel}
        </button>
      </div>
    </SheetFrame>
  );
}
