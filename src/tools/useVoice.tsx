import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import './voice.css';
import { MAX_IDEA } from './ideavault';
import { ChipCheck } from './IdeaSheet';
import { dictate, insertSpeech, language, LANG_KEY, speechEngine, type Language, type Phase } from './voice';
import { dictateLocal, localVoiceSupported } from './localVoice';
import { appendVoiceCommand, voiceCommand } from './voiceStructure';

const Engine = window.isSecureContext ? speechEngine(window as Parameters<typeof speechEngine>[0]) : undefined;
const LOCAL = localVoiceSupported();
type Backend = 'browser' | 'local';
const LABELS: Record<Phase, string> = {
  request: 'Menunggu izin mikrofon…',
  listening: 'Mendengarkan',
  processing: 'Menyelesaikan dikte…',
};
const LANGUAGES: { id: Language; label: string; short: string }[] = [
  { id: 'id-ID', label: 'Indonesia', short: 'ID' },
  { id: 'en-US', label: 'English (US)', short: 'EN' },
];

function initialLanguage(): Language {
  try {
    return language(localStorage.getItem(LANG_KEY));
  } catch {
    return language(null);
  }
}

function useDuration(listening: boolean) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!listening) return;
    const start = Date.now();
    const id = window.setInterval(() => setSeconds(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => {
      window.clearInterval(id);
      setSeconds(0);
    };
  }, [listening]);
  return (
    <span className="iv-voice-timer" aria-hidden>
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
    </span>
  );
}

export function useVoice(input: RefObject<HTMLTextAreaElement | null>, setText: (value: string) => void, blocked: boolean) {
  const [lang, setLang] = useState<Language>(initialLanguage);
  const [backend, setBackend] = useState<Backend>(Engine ? 'browser' : 'local');
  const [structure, setStructure] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [setup, setSetup] = useState(false);
  const [phase, setPhase] = useState<Phase | null>(null);
  const [preview, setPreview] = useState('');
  const [message, setMessage] = useState('');
  const [overflow, setOverflow] = useState('');
  const [copied, setCopied] = useState(false);
  const duration = useDuration(phase === 'listening');
  const mic = useRef<HTMLButtonElement>(null);
  const session = useRef<ReturnType<typeof dictate> | null>(null);
  const informed = useRef(new Set<Backend>());
  const cursor = useRef<number | null>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const copyTimer = useRef(0);

  useLayoutEffect(() => {
    const el = transcript.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [preview]);
  useLayoutEffect(() => {
    if (cursor.current === null) return;
    input.current?.setSelectionRange(cursor.current, cursor.current);
    cursor.current = null;
  });
  useLayoutEffect(() => {
    if (blocked) session.current?.interrupt();
  }, [blocked]);
  useEffect(() => {
    const interrupt = () => session.current?.interrupt();
    const hide = () => {
      if (document.hidden) interrupt();
    };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', interrupt);
    return () => {
      window.clearTimeout(copyTimer.current);
      session.current?.cancel();
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', interrupt);
    };
  }, []);

  function cancel() {
    session.current?.cancel();
    session.current = null;
    setSetup(false);
    setPhase(null);
    setPreview('');
    setMessage('');
    setPending(null);
    input.current?.focus();
  }

  useEffect(() => {
    if (blocked || (!phase && !setup && pending === null)) return;
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !e.isComposing) {
        e.preventDefault();
        e.stopPropagation();
        cancel();
      }
    };
    window.addEventListener('keydown', escape, true);
    return () => window.removeEventListener('keydown', escape, true);
  });

  function chooseLang(next: Language) {
    setLang(next);
    try {
      localStorage.setItem(LANG_KEY, next);
    } catch {
    }
  }

  function insertFinal(final: string) {
    const ta = input.current;
    if (!ta || !final) return;
    // Pakai teks dan posisi terbaru agar ketikan selama dikte tidak tertimpa.
    const next = insertSpeech(ta.value, ta.selectionEnd, final, MAX_IDEA);
    if (!next) {
      setOverflow(final);
      setCopied(false);
      return;
    }
    cursor.current = next.cursor;
    setText(next.value);
    if (!document.hidden && !ta.closest('[inert]') && ta.form?.contains(document.activeElement)) ta.focus();
  }

  function finish(final: string, error: string) {
    session.current = null;
    setPhase(null);
    setPreview('');
    setMessage(error);
    if (structure && final) setPending(final);
    else insertFinal(final);
  }

  function applyStructure() {
    if (blocked || pending === null || !input.current) return;
    const command = voiceCommand(pending);
    if (!command) return;
    const next = appendVoiceCommand(input.current.value, command, MAX_IDEA);
    if ('error' in next) { setMessage(next.error); return; }
    cursor.current = next.cursor;
    setText(next.value);
    setPending(null);
    setMessage('');
    input.current.focus();
  }

  function toggle() {
    if (blocked || overflow || pending !== null) return;
    if (session.current) {
      if (phase === 'request') cancel();
      else session.current.stop();
      return;
    }
    if (!Engine && !LOCAL) {
      setMessage('Dikte memerlukan HTTPS dan peramban yang mendukung perekaman atau pengenalan suara. Kamu tetap bisa mengetik.');
      return;
    }
    setMessage('');
    if (!informed.current.has(backend) && !setup) {
      setSetup(true);
      return;
    }
    if (setup) mic.current?.focus();
    informed.current.add(backend);
    setSetup(false);
    setPhase('request');
    try {
      const update = (state: Phase, value: string) => {
        setPhase(state);
        setPreview(value);
      };
      const next = backend === 'local' && LOCAL ? dictateLocal(lang, update, finish)
        : backend === 'browser' && Engine ? dictate(new Engine(), lang, update, finish) : null;
      if (!next) { finish('', 'Mesin dikte ini tidak tersedia. Pilih mesin lain atau tetap mengetik.'); return; }
      if (next.active) session.current = next;
    } catch {
      finish('', 'Mikrofon tidak dapat dimulai.');
    }
  }

  function copyOverflow() {
    if (!overflow) return;
    void navigator.clipboard?.writeText(overflow).then(
      () => {
        setCopied(true);
        window.clearTimeout(copyTimer.current);
        copyTimer.current = window.setTimeout(() => setCopied(false), 2000);
      },
      () => {
      },
    );
  }

  function dismissNotice() {
    setOverflow('');
    setMessage('');
    setCopied(false);
    input.current?.focus();
  }

  function shortcut(e: React.KeyboardEvent) {
    if (blocked || e.nativeEvent.isComposing || e.defaultPrevented) return;
    if (e.key === 'Escape' && (message || overflow)) {
      e.preventDefault();
      e.stopPropagation();
      dismissNotice();
    } else if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyV') {
      e.preventDefault();
      if (!e.repeat) toggle();
    }
  }

  const shortLang = lang === 'id-ID' ? 'ID' : 'EN';
  const label = phase === 'request' ? 'Batalkan permintaan' : phase ? 'Hentikan dikte' : 'Mulai dikte';
  const open = !!(setup || phase || message || overflow || pending !== null);
  const mode = phase ? phase : overflow ? 'overflow' : pending !== null ? 'review' : message ? 'error' : setup ? 'setup' : undefined;
  const command = pending === null ? null : voiceCommand(pending);

  const controls = (
    <div className="iv-voice-controls">
      {(Engine || LOCAL) && !phase && !overflow && pending === null && (
        <button
          type="button"
          className="iv-lang iv-state"
          aria-label="Pengaturan dikte"
          aria-expanded={setup}
          title={`Pengaturan dikte · ${shortLang} · ${backend === 'local' ? 'Whisper lokal' : 'Peramban'}`}
          onClick={() => {
            setMessage('');
            setSetup((s) => !s);
          }}
        >
          {shortLang}
        </button>
      )}
      <button
        ref={mic}
        type="button"
        className="iv-mic iv-state"
        data-phase={phase ?? undefined}
        aria-label={label}
        title={`${label} (Alt+Shift+V)`}
        aria-keyshortcuts="Alt+Shift+V"
        aria-pressed={!!phase}
        aria-disabled={phase === 'processing' || !!overflow || pending !== null || undefined}
        onClick={toggle}
      >
        {phase === 'processing' ? (
          <svg className="iv-spinner" viewBox="0 0 24 24" width="20" height="20" aria-hidden>
            <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="40 100" />
          </svg>
        ) : phase ? (
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
            <rect x="6" y="6" width="12" height="12" rx="3" fill="currentColor" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <rect x="9" y="2.5" width="6" height="12" rx="3" />
            <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5v4M9 21.5h6" />
          </svg>
        )}
      </button>
    </div>
  );

  const panel = open && (
    <div className="iv-voice" data-mode={mode}>
      {setup && !phase && (
        <>
          <div className="iv-voice-head">
            <div className="iv-voice-title-row">
              <span className="iv-voice-title">Dikte suara</span>
              <span className="iv-badge">Neuron 1.5</span>
            </div>
            <button type="button" className="iv-voice-text-btn iv-state" onClick={cancel}>
              Batal
            </button>
          </div>
          <div className="iv-voice-langs" role="group" aria-label="Pilih bahasa dikte">
            {LANGUAGES.map((item) => (
              <button
                key={item.id}
                type="button"
                className="iv-chip iv-state"
                aria-pressed={lang === item.id}
                onClick={() => chooseLang(item.id)}
              >
                {lang === item.id && <ChipCheck />}
                {item.label}
              </button>
            ))}
          </div>
          <div className="iv-voice-langs" role="group" aria-label="Mesin dikte">
            {Engine && <button type="button" className="iv-chip iv-state" aria-pressed={backend === 'browser'} onClick={() => setBackend('browser')}>Peramban</button>}
            {LOCAL && <button type="button" className="iv-chip iv-state" aria-pressed={backend === 'local'} onClick={() => setBackend('local')}>Whisper lokal</button>}
          </div>
          <div className="iv-voice-langs" role="group" aria-label="Mode dikte">
            <button type="button" className="iv-chip iv-state" aria-pressed={!structure} onClick={() => setStructure(false)}>Teks biasa</button>
            <button type="button" className="iv-chip iv-state" aria-pressed={structure} onClick={() => setStructure(true)}>Struktur</button>
          </div>
          {structure && <p className="iv-voice-note">{lang === 'id-ID' ? 'Satu perintah: judul, cabang, poin, atau subpoin, diikuti isinya.' : 'Satu perintah: title, branch, point, atau subpoint, diikuti isinya.'} Periksa hasil sebelum ditambahkan ke akhir draf.</p>}
          <p className="iv-voice-note">
            {backend === 'local' ? 'Eksperimental: Whisper memproses audio di perangkat (maks. 30 detik). Unduhan awal model dan runtime dapat besar dan memerlukan internet. Audio tidak disimpan atau dikirim; model dapat tersimpan dalam cache peramban.' : 'Peramban dapat mengirim suara ke layanan daring. IdeaVault tidak menyimpan audio; teks final masuk ke draf lokal.'}
          </p>
          <div className="iv-voice-actions">
            <button type="button" className="iv-voice-cta iv-state" onClick={toggle}>
              Mulai dikte
            </button>
            <span className="iv-voice-shortcut" aria-hidden>
              Alt+Shift+V
            </span>
          </div>
        </>
      )}

      {phase && (
        <>
          <div className="iv-voice-head">
            <div className="iv-voice-status-row">
              {phase === 'listening' ? (
                <span className="iv-voice-dot" aria-hidden />
              ) : (
                <svg className="iv-spinner iv-voice-spin" viewBox="0 0 24 24" width="16" height="16" aria-hidden>
                  <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeDasharray="40 100" />
                </svg>
              )}
              <span role="status" className="iv-voice-status">
                {backend === 'local' && phase === 'processing' ? preview || 'Menyiapkan transkripsi lokal…' : LABELS[phase]}
              </span>
              <span className="iv-voice-pill" aria-hidden>
                {shortLang}{structure ? ' · Struktur' : ''}{backend === 'local' ? ' · Lokal' : ''}
              </span>
              {phase === 'listening' && duration}
            </div>
            <div className="iv-voice-head-actions">
              {phase === 'listening' && (
                <button type="button" className="iv-voice-cta iv-state" onClick={toggle}>
                  Selesai
                </button>
              )}
              <button type="button" className="iv-voice-text-btn iv-state" onClick={cancel}>
                Batal
              </button>
            </div>
          </div>
          {(phase === 'listening' || (backend === 'browser' && preview)) && (
            <div className={preview ? 'iv-transcript' : 'iv-transcript is-empty'} ref={transcript}>
              {preview || (backend === 'local' ? 'Merekam hingga 30 detik…' : 'Mulai berbicara…')}
            </div>
          )}
        </>
      )}

      {pending !== null && !phase && (
        <>
          <div className="iv-voice-head">
            <span className="iv-voice-title">Periksa perintah struktur</span>
            <button type="button" className="iv-voice-text-btn iv-state" onClick={cancel}>Batal</button>
          </div>
          <textarea className="iv-voice-recovery" rows={2} aria-label="Perintah suara" value={pending} onChange={(e) => { setPending(e.target.value); setMessage(''); }} />
          <p className="iv-voice-note">{command ? 'Ditambahkan ke akhir draf:' : 'Perintah tidak dikenali. Sunting atau sisipkan sebagai teks biasa.'}</p>
          {command && <pre className="iv-transcript iv-voice-command">{command.line}</pre>}
          <div className="iv-voice-actions">
            <button type="button" className="iv-voice-cta iv-state" disabled={!command} onClick={applyStructure}>Terapkan</button>
            <button type="button" className="iv-voice-text-btn iv-state" disabled={!pending.trim()} onClick={() => { setPending(null); setMessage(''); insertFinal(pending.trim()); }}>Sisipkan teks</button>
          </div>
        </>
      )}

      {!phase && message && (
        <div className="iv-voice-notice">
          <svg className="iv-voice-err-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 8v5M12 16.5h.01" />
          </svg>
          <span role="status" className="iv-voice-notice-text">
            {message}
          </span>
          <button type="button" className="iv-voice-text-btn iv-state" onClick={dismissNotice}>
            Tutup
          </button>
        </div>
      )}

      {overflow && (
        <>
          <div className="iv-voice-head">
            <span className="iv-voice-title">Hasil dikte melebihi batas</span>
            <button type="button" className="iv-voice-text-btn iv-state" onClick={dismissNotice}>
              Tutup
            </button>
          </div>
          <p className="iv-voice-note">Draf akan melebihi {MAX_IDEA} karakter. Salin hasil dikte sebelum menutupnya.</p>
          <textarea
            className="iv-voice-recovery"
            readOnly
            rows={3}
            aria-label="Hasil dikte lengkap"
            value={overflow}
            onFocus={(e) => e.target.select()}
          />
          <div className="iv-voice-actions">
            <button type="button" className="iv-voice-cta iv-state" onClick={copyOverflow}>
              {copied ? 'Tersalin' : 'Salin teks'}
            </button>
          </div>
        </>
      )}
    </div>
  );

  return { controls, panel, shortcut, active: !!phase || pending !== null, recording: !!phase, open };
}
