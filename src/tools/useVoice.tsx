import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import './voice.css';
import { MAX_IDEA } from './ideavault';
import { dictate, insertSpeech, language, LANG_KEY, speechEngine, type Phase } from './voice';

const Engine = window.isSecureContext ? speechEngine(window as Parameters<typeof speechEngine>[0]) : undefined;
const labels = { request: 'Menunggu izin mikrofon…', listening: 'Mendengarkan', processing: 'Menyelesaikan dikte…' };

function initialLanguage() {
  try { return language(localStorage.getItem(LANG_KEY)); } catch { return language(null); }
}

function useDuration(listening: boolean) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!listening) return;
    const start = Date.now();
    const id = window.setInterval(() => setSeconds(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => { window.clearInterval(id); setSeconds(0); };
  }, [listening]);
  return <span aria-hidden>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</span>;
}

export function useVoice(input: RefObject<HTMLTextAreaElement | null>, setText: (value: string) => void, blocked: boolean) {
  const [lang, setLang] = useState(initialLanguage);
  const [setup, setSetup] = useState(false);
  const [phase, setPhase] = useState<Phase | null>(null);
  const [preview, setPreview] = useState('');
  const [message, setMessage] = useState('');
  const [overflow, setOverflow] = useState('');
  const duration = useDuration(phase === 'listening');
  const mic = useRef<HTMLButtonElement>(null);
  const session = useRef<ReturnType<typeof dictate> | null>(null);
  const informed = useRef(false);
  const cursor = useRef<number | null>(null);
  const transcript = useRef<HTMLDivElement>(null);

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
    const hide = () => { if (document.hidden) interrupt(); };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', interrupt);
    return () => {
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
      const next = dictate(engine, lang, (state, value) => {
        setPhase(state);
        setPreview(value);
      }, finish);
      if (next.active) session.current = next;
    } catch {
      finish('', 'Mikrofon tidak dapat dimulai.');
    }
  }

  function shortcut(e: React.KeyboardEvent) {
    if (blocked || e.nativeEvent.isComposing || e.defaultPrevented) return;
    if (e.key === 'Escape' && message) {
      e.preventDefault();
      e.stopPropagation();
      cancel();
    } else if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyV') {
      e.preventDefault();
      if (!e.repeat) toggle();
    }
  }

  const label = phase === 'request' ? 'Batalkan permintaan' : phase ? 'Hentikan dikte' : 'Mulai dikte';
  const controls = (
    <>
      {Engine && !phase && !overflow && (
        <button type="button" className="iv-lang iv-state" aria-label="Pengaturan bahasa dikte" aria-expanded={setup}
          title="Bahasa dikte" onClick={() => { setMessage(''); setSetup(!setup); }}>
          {lang === 'id-ID' ? 'ID' : 'EN'}
        </button>
      )}
      <button ref={mic} type="button" className="iv-send iv-state iv-mic" aria-label={label} title={label + ' (Alt+Shift+V)'}
        aria-keyshortcuts="Alt+Shift+V" aria-pressed={!!phase} aria-disabled={phase === 'processing' || !!overflow} onClick={toggle}>
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
          {phase ? <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" /> :
            <><rect x="9" y="2" width="6" height="13" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v4M9 22h6" /></>}
        </svg>
      </button>
    </>
  );
  const panel = (setup || phase || message || overflow) && (
    <div className="iv-voice">
      {setup && <>
        <p>Peramban bisa mengirim suara ke layanan daring. IdeaVault tidak menyimpan audio. Teks final masuk ke draf lokal.</p>
        <label>Bahasa <select value={lang} onChange={(e) => {
          const value = language(e.target.value);
          setLang(value);
          try { localStorage.setItem(LANG_KEY, value); } catch { /* tetap berlaku selama jendela terbuka */ }
        }}>
          <option value="id-ID">Indonesia</option>
          <option value="en-US">English (US)</option>
        </select></label>
        <button type="button" onClick={toggle}>Mulai</button>
      </>}
      <span role="status">{phase ? labels[phase] : message}</span>
      {phase === 'listening' && duration}
      {(phase || setup) && <button type="button" onClick={cancel}>Batal</button>}
      {preview && <div className="iv-transcript" ref={transcript}>{preview}</div>}
      {overflow && <>
        <p>Draf akan melebihi {MAX_IDEA} karakter. Salin hasil dikte sebelum menutupnya.</p>
        <textarea readOnly aria-label="Hasil dikte lengkap" value={overflow} onFocus={(e) => e.target.select()} />
      </>}
      {(message || overflow) && <button type="button" onClick={() => { setOverflow(''); setMessage(''); input.current?.focus(); }}>Tutup</button>}
    </div>
  );
  return { controls, panel, shortcut, active: !!phase };
}
