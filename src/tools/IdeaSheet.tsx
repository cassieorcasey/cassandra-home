import { useEffect, useRef, useState, type ReactNode } from 'react';
import { IdeaMap } from './IdeaMap';
import { noteMarkdownParts, parseMindmap, shouldDismiss, tagSegments, type BoardItem, type Note } from './ideavault';

interface FrameProps {
  closing: boolean;
  onClose(): void;
  /** animasi keluar selesai: sheet boleh dilepas */
  onExited(): void;
}

interface Props extends FrameProps {
  item: BoardItem;
  onDelete(): void;
  onCopy(markdown: string): void;
  onDownload(name: string, markdown: string): void;
}

const MOBILE = '(max-width: 767px)';

/**
 * Kerangka sheet: sheet samping (desktop) atau bottom sheet (ponsel), hidup di dalam jendela
 * IdeaVault sehingga tidak menambah lapisan z-index di tumpukan Tools. Masuk 280 ms, keluar 220 ms
 * (CSS, kurva suite); reduced motion: pudar 120 ms.
 */
export function SheetFrame({ closing, onClose, onExited, label, title, children }: FrameProps & { label: string; title: string; children: ReactNode }) {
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

/** Detail satu kartu. */
export function IdeaSheet({ item, onDelete, onCopy, onDownload, ...frame }: Props) {
  const isNote = item.kind === 'note';
  const title = isNote ? item.note.title : 'Ide mentah';
  return (
    <SheetFrame {...frame} label={isNote ? `Catatan: ${title}` : 'Ide yang belum diubah'} title={title}>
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
          <div className="iv-sheet-actions">
            <button type="button" className="iv-btn is-tonal iv-state" onClick={() => onCopy(item.note.markdown)}>
              Salin
            </button>
            <button type="button" className="iv-btn is-outlined iv-state" onClick={() => onDownload(item.note.name, item.note.markdown)}>
              Unduh .md
            </button>
            <button type="button" className="iv-btn is-text iv-state" onClick={onDelete}>
              Hapus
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
          <div className="iv-sheet-actions">
            <button type="button" className="iv-btn is-text iv-state" onClick={onDelete}>
              Hapus
            </button>
          </div>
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

/** Frontmatter tidak ditampilkan; Salin dan Unduh tetap memakai markdown utuh. */
function NotePreview({ markdown }: { markdown: string }) {
  return (
    <pre className="iv-preview" tabIndex={0} aria-label="Pratinjau markdown">
      {noteMarkdownParts(markdown).body.replace(/^\n+/, '')}
    </pre>
  );
}
