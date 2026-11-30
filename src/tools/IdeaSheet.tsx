import { noteMarkdownParts, tagSegments, type BoardItem } from './ideavault';

interface Props {
  item: BoardItem;
  onClose(): void;
  onDelete(): void;
  onCopy(markdown: string): void;
  onDownload(name: string, markdown: string): void;
}

/**
 * Detail satu kartu: sheet samping (desktop) atau bottom sheet (ponsel), hidup di dalam jendela
 * IdeaVault sehingga tidak menambah lapisan z-index di tumpukan Tools.
 */
export function IdeaSheet({ item, onClose, onDelete, onCopy, onDownload }: Props) {
  const isNote = item.kind === 'note';
  const title = isNote ? item.note.title : 'Ide mentah';
  return (
    <div className="iv-sheet-layer">
      <div className="iv-scrim" onClick={onClose} aria-hidden />
      <section className="iv-sheet" role="dialog" aria-modal="true" aria-label={isNote ? `Catatan: ${title}` : 'Ide yang belum diubah'}>
        <span className="iv-sheet-handle" aria-hidden />
        <header className="iv-sheet-head">
          <h2 className="iv-sheet-title" tabIndex={-1}>
            {title}
          </h2>
          <button type="button" className="iv-icon-btn" onClick={onClose} aria-label="Tutup detail" title="Tutup">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </header>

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
            <NotePreview markdown={item.note.markdown} />
            <div className="iv-sheet-actions">
              <button type="button" className="iv-btn is-tonal" onClick={() => onCopy(item.note.markdown)}>
                Salin
              </button>
              <button type="button" className="iv-btn is-outlined" onClick={() => onDownload(item.note.name, item.note.markdown)}>
                Unduh .md
              </button>
              <button type="button" className="iv-btn is-text" onClick={onDelete}>
                Hapus
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="iv-sheet-raw">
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
              <button type="button" className="iv-btn is-text" onClick={onDelete}>
                Hapus
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function NotePreview({ markdown }: { markdown: string }) {
  const { front, body } = noteMarkdownParts(markdown);
  return (
    <pre className="iv-preview" tabIndex={0} aria-label="Pratinjau markdown">
      {front && <span className="iv-front">{front}</span>}
      {body}
    </pre>
  );
}
