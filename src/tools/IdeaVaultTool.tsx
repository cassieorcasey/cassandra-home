import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  INBOX_KEY,
  MAX_IDEA,
  VAULT_KEY,
  addIdea,
  boardItems,
  isIdea,
  isNote,
  pendingCount,
  readKey,
  relativeTime,
  removeIdea,
  tagSegments,
  takenNames,
  writeKey,
  type BoardItem,
  type Filter,
  type Idea,
  type Note,
} from './ideavault';
import { convertIdeas, ensureIdeaEngine, ideaEngineStatus, retryIdeaEngine, subscribeIdeaEngine } from './ideavaultEngine';
import { ivStyle } from './ideavaultTheme';
import { IdeaSheet } from './IdeaSheet';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'pending', label: 'Belum diubah' },
  { id: 'md', label: 'Markdown' },
];
const STORAGE_FAIL = 'Penyimpanan penuh atau diblokir';

// localStorage bisa melempar saat diakses (Safari privat); readKey/writeKey sendiri tidak melempar
function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
const load = <T,>(key: string, guard: (v: unknown) => v is T): T[] => {
  const s = storage();
  return s ? readKey(s, key, guard) : [];
};
const save = (key: string, value: unknown) => {
  const s = storage();
  return s ? writeKey(s, key, value) : false;
};

const keyOf = (b: BoardItem) => (b.kind === 'idea' ? b.idea.id : b.note.id);

/**
 * IdeaVault sebagai tool native di jendela Tools, bergaya Google Keep (Material 3, amber):
 * composer di atas, chip filter, papan kartu tonal, extended FAB "Ubah N ide".
 * Ide disimpan langsung di localStorage tanpa menunggu Python; Python (inti
 * cassieorcasey/ideavault di worker) hanya dipakai saat mengubah ide jadi markdown.
 */
export function IdeaVaultTool() {
  const status = useSyncExternalStore(subscribeIdeaEngine, ideaEngineStatus);
  const [inbox, setInbox] = useState<Idea[]>(() => load(INBOX_KEY, isIdea));
  const [vault, setVault] = useState<Note[]>(() => load(VAULT_KEY, isNote));
  const [text, setText] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const [converting, setConverting] = useState(false);
  const [convertFailed, setConvertFailed] = useState(false);
  const [snack, setSnack] = useState<string | null>(null);
  const [announce, setAnnounce] = useState('');
  const [now, setNow] = useState(() => new Date());
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => ensureIdeaEngine(), []);
  // fokus awal di composer (jendela tidak memfokus tombol tutup untuk tool ini)
  useEffect(() => inputRef.current?.focus({ preventScroll: true }), []);
  // waktu relatif di kartu diperbarui tiap menit
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(t);
  }, []);
  useEffect(() => {
    if (!snack) return;
    const t = window.setTimeout(() => setSnack(null), 3000);
    return () => window.clearTimeout(t);
  }, [snack]);

  const items = boardItems(inbox, vault, filter);
  const pending = pendingCount(inbox);
  const open = openId ? (boardItems(inbox, vault, 'all').find((b) => keyOf(b) === openId) ?? null) : null;

  function send() {
    const next = addIdea(inbox, text, new Date());
    if (next === inbox) return;
    // ide tetap hidup di memori walau gagal disimpan; kolom tidak dikosongkan supaya teksnya tidak hilang
    setInbox(next);
    if (save(INBOX_KEY, next)) {
      setText('');
      setAnnounce('Ide tersimpan');
    } else setSnack(STORAGE_FAIL);
    inputRef.current?.focus();
  }

  async function convert() {
    if (converting || !inbox.length) return;
    if (status === 'failed') retryIdeaEngine();
    setConverting(true);
    setConvertFailed(false);
    const batch = inbox;
    const r = await convertIdeas(
      batch.map((i) => ({ text: i.text, ts: i.ts })),
      takenNames(vault),
    );
    setConverting(false);
    if (!r.ok || r.notes.length !== batch.length) {
      // inbox tidak diubah sama sekali (Review Focus 5)
      setConvertFailed(true);
      return;
    }
    const notes: Note[] = batch.map((idea, i) => ({ id: idea.id, ts: idea.ts, ...r.notes[i] }));
    const done = new Set(batch.map((i) => i.id));
    // ide yang ditambahkan selagi Python bekerja tetap di inbox
    const nextInbox = inbox.filter((i) => !done.has(i.id));
    const nextVault = [...notes, ...vault];
    setInbox((cur) => cur.filter((i) => !done.has(i.id)));
    setVault(nextVault);
    const msg = `${notes.length} ide diubah jadi markdown`;
    if (save(VAULT_KEY, nextVault) && save(INBOX_KEY, nextInbox)) setSnack(msg);
    else setSnack(STORAGE_FAIL);
    setAnnounce(msg);
  }

  function remove(item: BoardItem) {
    if (item.kind === 'idea') {
      const { list } = removeIdea(inbox, item.idea.id);
      setInbox(list);
      if (!save(INBOX_KEY, list)) setSnack(STORAGE_FAIL);
    } else {
      const list = vault.filter((n) => n.id !== item.note.id);
      setVault(list);
      if (!save(VAULT_KEY, list)) setSnack(STORAGE_FAIL);
    }
    setOpenId(null);
    setAnnounce(item.kind === 'idea' ? 'Ide dihapus' : 'Catatan dihapus');
  }

  async function copy(markdown: string) {
    try {
      await navigator.clipboard.writeText(markdown);
      setSnack('Tersalin');
    } catch {
      setSnack('Gagal menyalin');
    }
  }

  function download(name: string, markdown: string) {
    const url = URL.createObjectURL(new Blob([markdown], { type: 'text/markdown;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const fabLabel = convertFailed ? 'Coba lagi' : converting ? 'Mengubah…' : `Ubah ${pending} ide`;

  return (
    <div className="iv" style={ivStyle() as React.CSSProperties}>
      <div className="iv-main" inert={open ? true : undefined}>
        <form
          className="iv-composer"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <textarea
            ref={inputRef}
            className="iv-input"
            rows={1}
            value={text}
            maxLength={MAX_IDEA}
            placeholder="Catat ide…"
            aria-label="Ide baru"
            enterKeyHint="enter"
            onChange={(e) => setText(e.target.value)}
          />
          <button type="submit" className="iv-send" disabled={!text.trim()} aria-label="Simpan ide" title="Simpan">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
              <path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </form>

        <div className="iv-filters" role="group" aria-label="Saring kartu">
          {FILTERS.map((f) => (
            <button key={f.id} type="button" className="iv-chip" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
              {f.label}
            </button>
          ))}
        </div>

        <div className="iv-board-scroll">
          {items.length === 0 ? (
            <p className="iv-empty">{filter === 'md' ? 'Belum ada catatan markdown.' : 'Catat ide pertamamu di atas.'}</p>
          ) : (
            <ul className="iv-board" aria-label="Kartu ide">
              {items.map((b) => (
                <li key={keyOf(b)}>
                  <button type="button" className={b.kind === 'note' ? 'iv-card is-note' : 'iv-card'} onClick={() => setOpenId(keyOf(b))}>
                    {b.kind === 'note' ? (
                      <>
                        <span className="iv-card-title">{b.note.title}</span>
                        {b.note.tags.length > 0 && (
                          <span className="iv-tags">
                            {b.note.tags.map((t) => (
                              <span key={t} className="iv-tag">
                                #{t}
                              </span>
                            ))}
                          </span>
                        )}
                        <span className="iv-card-meta">
                          <span className="iv-badge">.md</span> {relativeTime(b.note.ts, now)}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="iv-card-text">
                          {tagSegments(b.idea.text).map((s, i) =>
                            s.tag ? (
                              <span key={i} className="iv-tag is-inline">
                                {s.text}
                              </span>
                            ) : (
                              s.text
                            ),
                          )}
                        </span>
                        <span className="iv-card-meta">{relativeTime(b.idea.ts, now)}</span>
                      </>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {pending > 0 && (
          <button type="button" className={convertFailed ? 'iv-fab is-error' : 'iv-fab'} onClick={() => void convert()} aria-busy={converting || undefined}>
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
              <path d="M8 4h6l4 4v12H8zM14 4v4h4M11 13h4M11 16h4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
            </svg>
            <span>{fabLabel}</span>
          </button>
        )}
      </div>

      {snack && (
        <div className="iv-snackbar" role="status">
          {snack}
        </div>
      )}
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>

      {open && <IdeaSheet item={open} onClose={() => setOpenId(null)} onDelete={() => remove(open)} onCopy={(md) => void copy(md)} onDownload={download} />}
    </div>
  );
}
