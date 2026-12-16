import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import './voice.css';
import { MAX_IDEA } from './ideavault';
import { ChipCheck } from './IdeaSheet';
import { dictate, insertSpeech, language, LANG_KEY, speechEngine, type Language, type Phase } from './voice';

const Engine = window.isSecureContext ? speechEngine(window as Parameters<typeof speechEngine>[0]) : undefined;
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
  const [setup, setSetup] = useState(false);
  const [phase, setPhase] = useState<Phase | null>(null);
  const [preview, setPreview] = useState('');
  const [message, setMessage] = useState('');
  const [overflow, setOverflow] = useState('');
  const [copied, setCopied] = useState(false);
  const duration = useDuration(phase === 'listening');
  const mic = useRef<HTMLButtonElement>(null);
  const session = useRef<ReturnType<typeof dictate> | null>(null);
  const informed = useRef(false);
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
    input.current?.focus();
  }

  useEffect(() => {
    if (blocked || (!phase && !setup)) return;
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
      /* tetap berlaku selama jendela terbuka */
    }
  }

  function finish(final: string, error: string) {
    session.current = null;
    setPhase(null);
    setPreview('');
    setMessage(error);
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

  function toggle() {
    if (blocked || overflow) return;
    if (session.current) {
      if (phase === 'request') cancel();
      else session.current.stop();
      return;
    }
    if (!Engine) {
      setMessage('Dikte memerlukan HTTPS dan peramban yang mendukung pengenalan suara. Kamu tetap bisa mengetik.');
      return;
    }
    setMessage('');
    if (!informed.current && !setup) {
      setSetup(true);
      return;
    }
    if (setup) mic.current?.focus();
    informed.current = true;
    setSetup(false);
    setPhase('request');
    try {
      const engine = new Engine();
      const next = dictate(
        engine,
        lang,
        (state, value) => {
          setPhase(state);
          setPreview(value);
        },
        finish,
      );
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
        /* fallback: pengguna tetap bisa menyalin manual dari textarea */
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
  const open = !!(setup || phase || message || overflow);
  const mode = phase ? phase : overflow ? 'overflow' : message ? 'error' : setup ? 'setup' : undefined;

  const controls = (
    <div className="iv-voice-controls">
      {Engine && !phase && !overflow && (
        <button
          type="button"
          className="iv-lang iv-state"
          aria-label="Pengaturan bahasa dikte"
          aria-expanded={setup}
          title={`Bahasa dikte: ${lang === 'id-ID' ? 'Indonesia' : 'English (US)'}`}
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
        aria-disabled={phase === 'processing' || !!overflow || undefined}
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
              <span className="iv-badge">Neuron 1.0</span>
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
          <p className="iv-voice-note">
            Peramban dapat mengirim suara ke layanan daring. IdeaVault tidak menyimpan audio; teks final masuk ke draf lokal.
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
                {LABELS[phase]}
              </span>
              <span className="iv-voice-pill" aria-hidden>
                {shortLang}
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
          {(preview || phase === 'listening') && (
            <div className={preview ? 'iv-transcript' : 'iv-transcript is-empty'} ref={transcript}>
              {preview || 'Mulai berbicara…'}
            </div>
          )}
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

  return { controls, panel, shortcut, active: !!phase, open };
}
