import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { getPresetById } from '../config/catalog';
import { ANGLE_KEY, KEYS, MAX_INPUT, MESSAGES, deleteBack, fullInput, insertKey, insertText, parseAngle, smartParen, type Angle, type CalcErrorCode, type Edit, type KeyId } from './calculator';
import { calcEngineStatus, ensureCalcEngine, evaluateExpr, retryCalcEngine, subscribeCalcEngine } from './calculatorEngine';
import { useReportWorkerStatus } from './workerStatusBus';

type Action = KeyId | 'back' | 'enter' | 'clear' | 'paren';
/** baris terakhir yang di-Enter; satu-satunya "riwayat" di tampilan ini */
interface Last {
  expr: string;
  display: string;
  /** nilai penuh; yang disisipkan saat hasil diklik */
  value: number;
}
/** hasil langsung untuk teks, sudut dan ans tertentu (dipakai hanya bila ketiganya masih sama) */
interface Live {
  text: string;
  angle: Angle;
  ans: number | null;
  display: string;
}

// keypad utama 4 kolom seperti kalkulator Pixel
const MAIN: Action[] = ['clear', 'paren', 'percent', 'divide', 'd7', 'd8', 'd9', 'times', 'd4', 'd5', 'd6', 'minus', 'd1', 'd2', 'd3', 'plus', 'd0', 'dot', 'back', 'enter'];
// baris ilmiah yang selalu tampil, lalu panel yang dibuka dengan ⌄ (semua fungsi lainnya)
const SCI_ROW: Action[] = ['sqrt', 'pi', 'power', 'fact'];
const SCI_PANEL: Action[] = ['sin', 'cos', 'tan', 'ln', 'log', 'asin', 'acos', 'atan', 'expE', 'e', 'abs', 'root', 'round', 'ans', 'comma', 'mean', 'stdev', 'stdevp', 'nPr', 'nCr'];
const ACTIONS: Record<'back' | 'enter' | 'clear' | 'paren', { label: string; aria: string }> = {
  back: { label: '⌫', aria: 'Hapus' },
  enter: { label: '=', aria: 'Hitung' },
  clear: { label: 'AC', aria: 'Hapus semua' },
  paren: { label: '()', aria: 'Kurung buka atau tutup' },
};
// label gaya Pixel untuk tombol yang di keypad Desmos berlabel lain
const LABELS: Partial<Record<KeyId, string>> = { power: '^' };

function savedAngle(): Angle {
  try {
    return parseAngle(localStorage.getItem(ANGLE_KEY));
  } catch {
    return 'deg'; // penyimpanan diblokir
  }
}

/** peran tonal Material: angka, operator, tombol bantu, AC, =, dan fungsi ilmiah */
const kindOf = (a: Action) =>
  a === 'enter'
    ? 'enter'
    : a === 'clear'
      ? 'clear'
      : a === 'back'
        ? 'action'
        : /^d\d$|^dot$/.test(a)
          ? 'num'
          : /^(plus|minus|times|divide)$/.test(a)
            ? 'op'
            : a === 'paren' || a === 'percent'
              ? 'aux'
              : 'fn';

/**
 * Calculator sebagai tool native di jendela Tools, bergaya kalkulator Pixel (Material You):
 * keypad pil 4 kolom, baris ilmiah yang bisa dibuka, hasil langsung tampil selagi mengetik,
 * `=` memindahkannya ke baris terakhir di atas. Ekspresi dihitung inti Python
 * cassieorcasey/calculator di worker.
 */
export function CalculatorTool({ presetId }: { presetId?: string } = {}) {
  const status = useSyncExternalStore(subscribeCalcEngine, calcEngineStatus);
  useReportWorkerStatus('calculator', status, retryCalcEngine);
  const initialPreset = presetId ? getPresetById('calculator', presetId) : undefined;
  const [text, setText] = useState(() =>
    typeof initialPreset?.params.expr === 'string' ? initialPreset.params.expr : '',
  );
  const [last, setLast] = useState<Last | null>(null);
  const [live, setLive] = useState<Live | null>(null);
  const [ans, setAns] = useState<number | null>(null);
  const [error, setError] = useState<CalcErrorCode | null>(null);
  const [sciOpen, setSciOpen] = useState(false);
  const [angle, setAngleState] = useState<Angle>(() =>
    initialPreset?.params.angle === 'rad'
      ? 'rad'
      : initialPreset?.params.angle === 'deg'
        ? 'deg'
        : savedAngle(),
  );
  const inputRef = useRef<HTMLInputElement>(null);
  // kursor yang dipasang setelah teks baru di-commit
  const caretNext = useRef<number | null>(null);
  const latest = useRef(0);
  const liveSeq = useRef(0);
  // teks terkini untuk jawaban yang tiba belakangan (disinkronkan setiap commit)
  const textNow = useRef(text);
  useLayoutEffect(() => {
    textNow.current = text;
  });

  useEffect(() => ensureCalcEngine(), []);
  // fokus awal di kolom masukan (jendela tidak memfokus tombol tutup untuk tool ini)
  useEffect(() => inputRef.current?.focus({ preventScroll: true }), []);

  useLayoutEffect(() => {
    const p = caretNext.current;
    if (p === null) return;
    caretNext.current = null;
    inputRef.current?.setSelectionRange(p, p);
  });

  // hasil langsung: setiap perubahan teks/sudut/ans dihitung; galat tidak ditampilkan selagi mengetik
  useEffect(() => {
    if (!text.trim() || status !== 'ready') return;
    const id = ++liveSeq.current;
    evaluateExpr(text, angle === 'deg', ans).then((r) => {
      if (id === liveSeq.current) setLive({ text, angle, ans, display: r.ok ? r.display : '' });
    });
  }, [text, angle, ans, status]);
  const liveDisplay = live && live.text === text && live.angle === angle && live.ans === ans ? live.display : '';

  const setAngle = (a: Angle) => {
    setAngleState(a);
    try {
      localStorage.setItem(ANGLE_KEY, a);
    } catch {
      /* tidak tersimpan: tetap berlaku untuk kunjungan ini */
    }
  };

  const selection = () => {
    const el = inputRef.current!;
    return [el.selectionStart ?? text.length, el.selectionEnd ?? text.length] as const;
  };
  const apply = (e: Edit) => {
    caretNext.current = e.caret;
    setText(e.text);
    setError(null);
  };

  const submit = () => {
    const submitted = text;
    if (!submitted.trim() || status !== 'ready') return;
    // hanya jawaban permintaan terakhir yang dipakai
    const id = ++latest.current;
    evaluateExpr(submitted, angle === 'deg', ans).then((r) => {
      if (id !== latest.current) return;
      if (r.ok) {
        setLast({ expr: submitted, display: r.display, value: r.value });
        setAns(r.value);
        setError(null);
        // yang diketik selagi menunggu jawaban tidak dihapus
        setText((cur) => {
          if (cur !== submitted) return cur;
          caretNext.current = 0;
          return '';
        });
      } else if (textNow.current === submitted) {
        // teks yang sudah diedit selagi menunggu tidak ditandai dengan galat milik teks lama
        setError(r.code);
      }
    });
  };

  const clearAll = () => {
    latest.current++; // jawaban yang masih di jalan diabaikan
    setText('');
    setLast(null);
    setAns(null);
    setError(null);
    inputRef.current?.focus();
  };

  const press = (a: Action) => {
    const [s, e] = selection();
    if (a === 'enter') submit();
    else if (a === 'clear') clearAll();
    else if (a === 'back') apply(deleteBack(text, s, e));
    else if (a === 'paren') apply(insertKey(text, s, e, smartParen(text, Math.min(s, e))));
    else apply(insertKey(text, s, e, a));
  };

  const insertLast = () => {
    if (!last) return;
    const [s, e] = selection();
    apply(insertText(text, s, e, fullInput(last.value)));
    inputRef.current?.focus();
  };

  const key = (a: Action) => {
    const meta = a in ACTIONS ? ACTIONS[a as keyof typeof ACTIONS] : { aria: KEYS[a as KeyId].aria, label: LABELS[a as KeyId] ?? KEYS[a as KeyId].label };
    return (
      <button
        key={a}
        type="button"
        className="calc-key"
        data-kind={kindOf(a)}
        data-key={a}
        aria-label={meta.aria}
        title={meta.aria}
        disabled={a === 'enter' && status !== 'ready'}
        // tombol tidak mengambil fokus: kursor dan seleksi di kolom masukan tetap
        onPointerDown={(e) => e.preventDefault()}
        onClick={(e) => {
          // klik mouse/jari: kursor tampil di kolom masukan; tombol yang dipilih lewat keyboard tetap fokus
          if (e.detail > 0) inputRef.current?.focus({ preventScroll: true });
          press(a);
        }}
      >
        {meta.label}
      </button>
    );
  };

  return (
    <div className="calc-scroll">
      <div className="calc" lang="en" data-sci={sciOpen || undefined}>
        <div className="calc-screen">
          <p className="calc-last" aria-live="polite">
            {last && (
              <button type="button" onClick={insertLast} aria-label={`${last.expr} sama dengan ${last.display}. Sisipkan hasilnya`} title="Sisipkan ke masukan">
                {last.expr} = {last.display}
              </button>
            )}
          </p>
          <input
            ref={inputRef}
            className="calc-input"
            type="text"
            inputMode="none"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            maxLength={MAX_INPUT}
            value={text}
            aria-label="Ekspresi"
            aria-invalid={!!error}
            aria-describedby="calc-status"
            onChange={(e) => apply({ text: e.target.value, caret: e.target.selectionStart ?? e.target.value.length })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                submit();
              }
            }}
          />
          <output className="calc-live" aria-label="Hasil sementara">
            {liveDisplay}
          </output>
          <p id="calc-status" className={error ? 'calc-status is-error' : 'calc-status'} role={error ? 'alert' : undefined}>
            {error ? (
              MESSAGES[error]
            ) : status === 'loading' ? (
              'Loading Python…'
            ) : status === 'failed' ? (
              <>
                Couldn't load Python.{' '}
                <button type="button" className="lk-retry" onClick={retryCalcEngine}>
                  Try again
                </button>
              </>
            ) : null}
          </p>
        </div>

        <div className="calc-sci">
          <div className="calc-sci-row">{SCI_ROW.map(key)}</div>
          <button
            type="button"
            className="calc-angle"
            onClick={() => setAngle(angle === 'deg' ? 'rad' : 'deg')}
            aria-label={angle === 'deg' ? 'Satuan sudut: derajat. Ganti ke radian' : 'Satuan sudut: radian. Ganti ke derajat'}
            title={angle === 'deg' ? 'Derajat (ketuk untuk radian)' : 'Radian (ketuk untuk derajat)'}
          >
            {angle.toUpperCase()}
          </button>
          <button
            type="button"
            className="calc-expand"
            aria-expanded={sciOpen}
            aria-controls="calc-sci-panel"
            aria-label={sciOpen ? 'Tutup fungsi ilmiah' : 'Buka fungsi ilmiah'}
            title={sciOpen ? 'Tutup fungsi ilmiah' : 'Fungsi ilmiah lainnya'}
            onClick={() => setSciOpen((o) => !o)}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
              <path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
        <div id="calc-sci-panel" className="calc-sci-panel" hidden={!sciOpen}>
          {SCI_PANEL.map(key)}
        </div>

        <div className="calc-main">{MAIN.map(key)}</div>
      </div>
    </div>
  );
}
