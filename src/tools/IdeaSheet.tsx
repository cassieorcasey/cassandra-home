import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { IdeaMap } from './IdeaMap';
import { cleanEdit, downloadName, noteMarkdownParts, noteSource, parseMindmap, shouldDismiss, tagSegments, type BoardItem, type Note } from './ideavault';
import type { EngineStatus } from './localkeyEngine';

interface FrameProps {
  closing: boolean;
  onClose(): void;
  /** animasi keluar selesai: sheet boleh dilepas */
  onExited(): void;
}

/** Hasil menyimpan edit: tersimpan, atau gagal (pesan lewat snackbar). */
export type SaveResult = 'saved' | 'failed';

interface Props extends FrameProps {
  item: BoardItem;
  onDelete(): void;
  onCopy(markdown: string): void;
  onDownload(name: string, markdown: string): void;
  /** teks sudah dibersihkan dan berbeda dari yang lama */
  onSave(text: string): Promise<SaveResult>;
  /** ada suntingan yang belum disimpan: sheet tidak boleh ditutup */
  onDirtyChange(dirty: boolean): void;
  /** bertambah setiap kali menutup ditahan karena suntingan belum disimpan */
  held: number;
  /** petunjuk cabang ##, sama dengan di kotak tulis */
  hint: string;
  engine: EngineStatus;
  onRetryEngine(): void;
}

const MOBILE = '(max-width: 767px)';

/**
 * Kerangka sheet: sheet samping (desktop) atau bottom sheet (ponsel), hidup di dalam jendela
 * IdeaVault sehingga tidak menambah lapisan z-index di tumpukan Tools. Masuk 280 ms, keluar 220 ms
 * (CSS, kurva suite); reduced motion: pudar 120 ms.
 */
export function SheetFrame({
  closing,
  onClose,
  onExited,
  label,
  title,
  children,
  onDelete,
  deleteLabel = 'Hapus',
}: FrameProps & { label: string; title: string; children: ReactNode; onDelete?: () => void; deleteLabel?: string }) {
  const sheetRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const drag = useRef<{ y: number; t: number; dy: number; vy: number } | null>(null);

  // fokus pindah ke judul saat sheet terbuka
  useEffect(() => titleRef.current?.focus({ preventScroll: true }), []);

  // cadangan bila animationend tidak datang (tab tersembunyi, animasi dimatikan)
  useEffect(() => {
    if (!closing) return;
    const t = window.setTimeout(onExited, 320);
    return () => window.clearTimeout(t);
  }, [closing, onExited]);

  // seret ke bawah untuk menutup (hanya bottom sheet ponsel)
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
            {/* Hapus: ikon tetap di pojok kanan atas, di samping Tutup (Urungkan lewat snackbar) */}
            {onDelete && (
              <button type="button" className="iv-icon-btn iv-delete iv-state" onClick={onDelete} aria-label={deleteLabel} title="Hapus">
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
            <button type="button" className="iv-icon-btn iv-state" onClick={onClose} aria-label="Tutup detail" title="Tutup">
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

/** Detail satu kartu, dengan mode edit untuk ide mentah dan catatan yang menyimpan teks aslinya. */
export function IdeaSheet({ item, onDelete, onCopy, onDownload, onSave, onDirtyChange, held, hint, engine, onRetryEngine, ...frame }: Props) {
  const isNote = item.kind === 'note';
  const title = isNote ? item.note.title : 'Ide mentah';
  // teks yang diedit: teks ide, atau teks asli catatan (null = catatan lama tanpa `source`)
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
    const why = needsPython ? (engine === 'failed' ? 'Python gagal dimuat; catatan belum bisa disimpan.' : 'Menyiapkan Python… teksmu tetap aman.') : '';
    return (
      <SheetFrame {...frame} label={isNote ? `Edit catatan: ${title}` : 'Edit ide'} title={isNote ? `Edit: ${title}` : 'Edit ide'}>
        <div className="iv-edit">
          <label htmlFor={`${ids}-text`} className="sr-only">
            Teks ide
          </label>
          <textarea
            ref={area}
            id={`${ids}-text`}
            value={draft}
            spellCheck
            aria-describedby={`${ids}-hint`}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              // Ctrl/Cmd+Enter menyimpan; Enter biasa tetap baris baru
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void save();
              }
            }}
          />
          <p id={`${ids}-hint`} className="iv-edit-hint">
            {hint}
 · Ctrl+Enter simpan
          </p>
          {dirty && held > 0 && (
            <p className="iv-edit-held" role="alert">
              Simpan atau batalkan suntingan dulu.
            </p>
          )}
          {why && (
            <p id={`${ids}-why`} className="iv-edit-hint">
              {why}
              {engine === 'failed' && (
                <button type="button" className="iv-btn is-text iv-state iv-edit-retry" onClick={onRetryEngine}>
                  Coba lagi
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
            {saving ? 'Menyimpan…' : 'Simpan'}
          </button>
          <button type="button" className="iv-btn is-outlined iv-state" onClick={stop} disabled={saving}>
            Batal
          </button>
        </div>
      </SheetFrame>
    );
  }

  const editButton =
    original === null ? null : (
      <button ref={editBtn} type="button" className="iv-btn is-outlined iv-state" onClick={start}>
        Edit
      </button>
    );
  return (
    <SheetFrame {...frame} label={isNote ? `Catatan: ${title}` : 'Ide yang belum diubah'} title={title} onDelete={onDelete} deleteLabel={isNote ? 'Hapus catatan' : 'Hapus ide'}>
      {isNote ? (
        <>
          {item.note.tags.length > 0 && (
            <ul className="iv-tags" aria-label="Tag">
              {item.note.tags.map((t) => (
                <li key={t} className="iv-tag">
                  #{t}
                </li>
              ))}
            </ul>
          )}
          <NoteBody note={item.note} />
          {original === null && <p className="iv-edit-hint">Catatan ini dibuat sebelum fitur edit; teks aslinya tidak tersimpan.</p>}
          <div className="iv-sheet-actions">
            <button type="button" className="iv-btn is-tonal iv-state" onClick={() => onCopy(noteBody(item.note.markdown))}>
              Salin
            </button>
            {editButton}
            <button type="button" className="iv-btn is-outlined iv-state" onClick={() => onDownload(downloadName(item.note), noteBody(item.note.markdown))}>
              Unduh .md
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

const VIEWS = [
  { id: 'map', label: 'Peta' },
  { id: 'md', label: 'Markdown' },
] as const;

/** Catatan mind map bisa dilihat sebagai peta atau markdown; catatan lain hanya markdown. */
function NoteBody({ note }: { note: Note }) {
  const [view, setView] = useState<'map' | 'md'>('map');
  const sections = note.mindmap ? parseMindmap(note.markdown) : null;
  if (!sections) return <NotePreview markdown={note.markdown} />;
  return (
    <>
      <div className="iv-views" role="group" aria-label="Tampilan catatan">
        {VIEWS.map((v) => (
          <button key={v.id} type="button" className="iv-chip iv-state" aria-pressed={view === v.id} onClick={() => setView(v.id)}>
            {view === v.id && <ChipCheck />}
            {v.label}
          </button>
        ))}
      </div>
      {view === 'map' ? <IdeaMap title={note.title} sections={sections} /> : <NotePreview markdown={note.markdown} />}
    </>
  );
}

/** Centang chip Material yang terpilih. */
export function ChipCheck() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden>
      <path d="m5 12 5 5 9-10" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Isi catatan tanpa frontmatter. Frontmatter (termasuk source untuk Edit) tetap tersimpan di browser. */
function noteBody(markdown: string): string {
  return noteMarkdownParts(markdown).body.replace(/^\n+/, '');
}

function NotePreview({ markdown }: { markdown: string }) {
  return (
    <pre className="iv-preview" tabIndex={0} aria-label="Pratinjau markdown">
      {noteBody(markdown)}
    </pre>
  );
}
