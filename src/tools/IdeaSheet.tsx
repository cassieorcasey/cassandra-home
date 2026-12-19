import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { HomeLang } from '../lib/homeCopy';
import { IdeaMap } from './IdeaMap';
import { cleanEdit, downloadName, noteMarkdownParts, noteSource, parseMindmap, shouldDismiss, tagSegments, type BoardItem, type Note } from './ideavault';
import type { EngineStatus } from './localkeyEngine';

interface FrameProps {
  lang?: HomeLang;
  closing: boolean;
  onClose(): void;
  onExited(): void;
}

export type SaveResult = 'saved' | 'failed';

interface Props extends FrameProps {
  item: BoardItem;
  onDelete(): void;
  onCopy(markdown: string): void;
  onDownload(name: string, markdown: string): void;
  onSave(text: string): Promise<SaveResult>;
  onDirtyChange(dirty: boolean): void;
  held: number;
  hint: string;
  engine: EngineStatus;
  onRetryEngine(): void;
}

const MOBILE = '(max-width: 767px)';

const COPY = {
  en: {
    delete: 'Delete',
    close: 'Close',
    closeDetail: 'Close details',
    rawIdea: 'Raw idea',
    editNoteLabel: (title: string) => `Edit note: ${title}`,
    editNoteTitle: (title: string) => `Edit: ${title}`,
    editIdea: 'Edit idea',
    ideaTextLabel: 'Idea text',
    saveShortcut: 'Ctrl+Enter to save',
    heldNotice: 'Save or cancel your edits first.',
    pythonFailed: 'Python failed to load; note cannot be saved yet.',
    pythonLoading: 'Preparing Python… your text is safe.',
    retry: 'Try again',
    saving: 'Saving…',
    save: 'Save',
    cancel: 'Cancel',
    edit: 'Edit',
    noteLabel: (title: string) => `Note: ${title}`,
    draftLabel: 'Unconverted idea',
    deleteNote: 'Delete note',
    deleteIdea: 'Delete idea',
    tagsAria: 'Tags',
    legacyHint: 'This note was created before editing was added; original text was not saved.',
    copy: 'Copy',
    download: 'Download .md',
    viewAria: 'Note view',
    map: 'Map',
    markdown: 'Markdown',
    previewAria: 'Markdown preview',
  },
  id: {
    delete: 'Hapus',
    close: 'Tutup',
    closeDetail: 'Tutup detail',
    rawIdea: 'Ide mentah',
    editNoteLabel: (title: string) => `Edit catatan: ${title}`,
    editNoteTitle: (title: string) => `Edit: ${title}`,
    editIdea: 'Edit ide',
    ideaTextLabel: 'Teks ide',
    saveShortcut: 'Ctrl+Enter simpan',
    heldNotice: 'Simpan atau batalkan suntingan dulu.',
    pythonFailed: 'Python gagal dimuat; catatan belum bisa disimpan.',
    pythonLoading: 'Menyiapkan Python… teksmu tetap aman.',
    retry: 'Coba lagi',
    saving: 'Menyimpan…',
    save: 'Simpan',
    cancel: 'Batal',
    edit: 'Edit',
    noteLabel: (title: string) => `Catatan: ${title}`,
    draftLabel: 'Ide yang belum diubah',
    deleteNote: 'Hapus catatan',
    deleteIdea: 'Hapus ide',
    tagsAria: 'Tag',
    legacyHint: 'Catatan ini dibuat sebelum fitur edit; teks aslinya tidak tersimpan.',
    copy: 'Salin',
    download: 'Unduh .md',
    viewAria: 'Tampilan catatan',
    map: 'Peta',
    markdown: 'Markdown',
    previewAria: 'Pratinjau markdown',
  },
} as const;

export function SheetFrame({
  lang = 'en',
  closing,
  onClose,
  onExited,
  label,
  title,
  children,
  onDelete,
  deleteLabel,
}: FrameProps & { label: string; title: string; children: ReactNode; onDelete?: () => void; deleteLabel?: string }) {
  const copy = COPY[lang];
  const sheetRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const drag = useRef<{ y: number; t: number; dy: number; vy: number } | null>(null);

  useEffect(() => titleRef.current?.focus({ preventScroll: true }), []);

  // cadangan bila animationend tidak datang (tab tersembunyi, animasi dimatikan)
  useEffect(() => {
    if (!closing) return;
    const t = window.setTimeout(onExited, 320);
    return () => window.clearTimeout(t);
  }, [closing, onExited]);

  const onPointerDown = (e: React.PointerEvent) => {
    // tombol di kepala sheet (Tutup) tetap menerima klik: seretan tidak dimulai dari tombol
    if (!window.matchMedia(MOBILE).matches || e.button !== 0 || (e.target as Element).closest('button')) return;
    drag.current = { y: e.clientY, t: e.timeStamp, dy: 0, vy: 0 };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    const el = sheetRef.current;
    if (!d || !el) return;
    const dy = Math.max(0, e.clientY - d.y);
    const dt = Math.max(1, e.timeStamp - d.t);
    d.vy = (dy - d.dy) / dt;
    d.dy = dy;
    d.t = e.timeStamp;
    el.style.transform = `translateY(${dy}px)`;
  };
  const onPointerUp = () => {
    const d = drag.current;
    const el = sheetRef.current;
    drag.current = null;
    if (!d || !el) return;
    el.style.transform = '';
    if (shouldDismiss(d.dy, d.vy)) onClose();
  };

  return (
    <div className={closing ? 'iv-sheet-layer is-closing' : 'iv-sheet-layer'}>
      <div className="iv-scrim" onClick={onClose} aria-hidden />
      <section
        ref={sheetRef}
        className="iv-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onAnimationEnd={(e) => {
          if (closing && e.target === e.currentTarget) onExited();
        }}
        onKeyDown={(e) => {
          // Tab berputar di dalam sheet: tidak keluar ke kepala jendela atau jendela lain
          if (e.key !== 'Tab') return;
          const f = [...e.currentTarget.querySelectorAll<HTMLElement>('button, textarea, [tabindex="0"]')];
          if (!f.length) return;
          const first = f[0];
          const last = f[f.length - 1];
          const active = document.activeElement;
          if (e.shiftKey && (active === first || active === titleRef.current)) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && active === last) {
            e.preventDefault();
            first.focus();
          }
        }}
      >
        <div className="iv-sheet-grip" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
          <span className="iv-sheet-handle" aria-hidden />
          <header className="iv-sheet-head">
            <h2 ref={titleRef} className="iv-sheet-title" tabIndex={-1}>
              {title}
            </h2>
            {onDelete && (
              <button type="button" className="iv-icon-btn iv-delete iv-state" onClick={onDelete} aria-label={deleteLabel ?? copy.delete} title={copy.delete}>
                <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
                  <path
                    d="M4 7h16M10 7V5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v2M6.5 7l.8 11.2A2 2 0 0 0 9.3 20h5.4a2 2 0 0 0 2-1.8L17.5 7M10.2 11v5M13.8 11v5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            )}
            <button type="button" className="iv-icon-btn iv-state" onClick={onClose} aria-label={copy.closeDetail} title={copy.close}>
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
                <path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </header>
        </div>

        {children}
      </section>
    </div>
  );
}

export function IdeaSheet({ lang = 'en', item, onDelete, onCopy, onDownload, onSave, onDirtyChange, held, hint, engine, onRetryEngine, ...frame }: Props) {
  const copy = COPY[lang];
  const isNote = item.kind === 'note';
  const title = isNote ? item.note.title : copy.rawIdea;
  const original = isNote ? (noteSource(item.note.markdown)?.source ?? null) : item.idea.text;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const editBtn = useRef<HTMLButtonElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const ids = useId();
  const cleaned = cleanEdit(draft);
  const dirty = editing && original !== null && cleaned !== cleanEdit(original);
  const needsPython = isNote && engine !== 'ready';

  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange(false), [onDirtyChange]);

  // fokus pindah setelah render (bukan per frame): masuk edit ke kolom teks, keluar ke tombol Edit
  const wasEditing = useRef(false);
  useEffect(() => {
    if (editing) {
      const ta = area.current;
      ta?.focus({ preventScroll: true });
      ta?.setSelectionRange(ta.value.length, ta.value.length);
    } else if (wasEditing.current) editBtn.current?.focus({ preventScroll: true });
    wasEditing.current = editing;
  }, [editing]);

  const start = () => {
    setDraft(original ?? '');
    setEditing(true);
  };
  const stop = () => setEditing(false);
  async function save() {
    if (saving || !cleaned || needsPython) return;
    if (!dirty) return stop();
    setSaving(true);
    const r = await onSave(cleaned);
    setSaving(false);
    if (r === 'saved') setEditing(false);
  }

  if (editing) {
    const why = needsPython ? (engine === 'failed' ? copy.pythonFailed : copy.pythonLoading) : '';
    return (
      <SheetFrame {...frame} lang={lang} label={isNote ? copy.editNoteLabel(title) : copy.editIdea} title={isNote ? copy.editNoteTitle(title) : copy.editIdea}>
        <div className="iv-edit">
          <label htmlFor={`${ids}-text`} className="sr-only">
            {copy.ideaTextLabel}
          </label>
          <textarea
            ref={area}
            id={`${ids}-text`}
            value={draft}
            spellCheck
            aria-describedby={`${ids}-hint`}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void save();
              }
            }}
          />
          <p id={`${ids}-hint`} className="iv-edit-hint">
            {hint} · {copy.saveShortcut}
          </p>
          {dirty && held > 0 && (
            <p className="iv-edit-held" role="alert">
              {copy.heldNotice}
            </p>
          )}
          {why && (
            <p id={`${ids}-why`} className="iv-edit-hint">
              {why}
              {engine === 'failed' && (
                <button type="button" className="iv-btn is-text iv-state iv-edit-retry" onClick={onRetryEngine}>
                  {copy.retry}
                </button>
              )}
            </p>
          )}
        </div>
        <div className="iv-sheet-actions">
          <button
            type="button"
            className="iv-btn is-tonal iv-state"
            onClick={() => void save()}
            aria-disabled={saving || !cleaned || needsPython || undefined}
            aria-describedby={why ? `${ids}-why` : undefined}
          >
            {saving ? copy.saving : copy.save}
          </button>
          <button type="button" className="iv-btn is-outlined iv-state" onClick={stop} disabled={saving}>
            {copy.cancel}
          </button>
        </div>
      </SheetFrame>
    );
  }

  const editButton =
    original === null ? null : (
      <button ref={editBtn} type="button" className="iv-btn is-outlined iv-state" onClick={start}>
        {copy.edit}
      </button>
    );
  return (
    <SheetFrame {...frame} lang={lang} label={isNote ? copy.noteLabel(title) : copy.draftLabel} title={title} onDelete={onDelete} deleteLabel={isNote ? copy.deleteNote : copy.deleteIdea}>
      {isNote ? (
        <>
          {item.note.tags.length > 0 && (
            <ul className="iv-tags" aria-label={copy.tagsAria}>
              {item.note.tags.map((t) => (
                <li key={t} className="iv-tag">
                  #{t}
                </li>
              ))}
            </ul>
          )}
          <NoteBody note={item.note} lang={lang} />
          {original === null && <p className="iv-edit-hint">{copy.legacyHint}</p>}
          <div className="iv-sheet-actions">
            <button type="button" className="iv-btn is-tonal iv-state" onClick={() => onCopy(noteBody(item.note.markdown))}>
              {copy.copy}
            </button>
            {editButton}
            <button type="button" className="iv-btn is-outlined iv-state" onClick={() => onDownload(downloadName(item.note), noteBody(item.note.markdown))}>
              {copy.download}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="iv-sheet-raw" tabIndex={0}>
            {tagSegments(item.idea.text).map((s, i) =>
              s.tag ? (
                <span key={i} className="iv-tag is-inline">
                  {s.text}
                </span>
              ) : (
                s.text
              ),
            )}
          </p>
          {editButton && <div className="iv-sheet-actions">{editButton}</div>}
        </>
      )}
    </SheetFrame>
  );
}

function NoteBody({ note, lang }: { note: Note; lang: HomeLang }) {
  const copy = COPY[lang];
  const [view, setView] = useState<'map' | 'md'>('map');
  const sections = note.mindmap ? parseMindmap(note.markdown) : null;
  if (!sections) return <NotePreview markdown={note.markdown} ariaLabel={copy.previewAria} />;
  const views = [
    { id: 'map' as const, label: copy.map },
    { id: 'md' as const, label: copy.markdown },
  ];
  return (
    <>
      <div className="iv-views" role="group" aria-label={copy.viewAria}>
        {views.map((v) => (
          <button key={v.id} type="button" className="iv-chip iv-state" aria-pressed={view === v.id} onClick={() => setView(v.id)}>
            {view === v.id && <ChipCheck />}
            {v.label}
          </button>
        ))}
      </div>
      {view === 'map' ? <IdeaMap title={note.title} sections={sections} /> : <NotePreview markdown={note.markdown} ariaLabel={copy.previewAria} />}
    </>
  );
}

export function ChipCheck() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden>
      <path d="m5 12 5 5 9-10" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function noteBody(markdown: string): string {
  return noteMarkdownParts(markdown).body.replace(/^\n+/, '');
}

function NotePreview({ markdown, ariaLabel }: { markdown: string; ariaLabel: string }) {
  return (
    <pre className="iv-preview" tabIndex={0} aria-label={ariaLabel}>
      {noteBody(markdown)}
    </pre>
  );
}
