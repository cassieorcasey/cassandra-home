import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { getPresetById } from '../config/catalog';
import type { HomeLang } from '../lib/homeCopy';
import { ANGLE_KEY, KEYS, MAX_INPUT, calcMessages, deleteBack, fullInput, insertKey, insertText, parseAngle, smartParen, type Angle, type CalcErrorCode, type Edit, type KeyId } from './calculator';
import { calcEngineStatus, ensureCalcEngine, evaluateExpr, retryCalcEngine, subscribeCalcEngine } from './calculatorEngine';
import { useReportWorkerStatus } from './workerStatusBus';

type Action = KeyId | 'back' | 'enter' | 'clear' | 'paren';
interface Last {
  expr: string;
  display: string;
  value: number;
}
interface Live {
  text: string;
  angle: Angle;
  ans: number | null;
  display: string;
}

const MAIN: Action[] = ['clear', 'paren', 'percent', 'divide', 'd7', 'd8', 'd9', 'times', 'd4', 'd5', 'd6', 'minus', 'd1', 'd2', 'd3', 'plus', 'd0', 'dot', 'back', 'enter'];
const SCI_ROW: Action[] = ['sqrt', 'pi', 'power', 'fact'];
const SCI_PANEL: Action[] = ['sin', 'cos', 'tan', 'ln', 'log', 'asin', 'acos', 'atan', 'expE', 'e', 'abs', 'root', 'round', 'ans', 'comma', 'mean', 'stdev', 'stdevp', 'nPr', 'nCr'];
const LABELS: Partial<Record<KeyId, string>> = { power: '^' };

const COPY = {
  en: {
    actions: {
      back: { label: '⌫', aria: 'Delete' },
      enter: { label: '=', aria: 'Calculate' },
      clear: { label: 'AC', aria: 'Clear all' },
      paren: { label: '()', aria: 'Parentheses' },
    },
    exprLabel: 'Expression',
    liveLabel: 'Preview result',
    insertTitle: 'Insert result',
    insertAria: (expr: string, display: string) => `${expr} equals ${display}. Insert result`,
    loading: 'Loading Python…',
    failed: "Couldn't load Python.",
    retry: 'Try again',
    degAria: 'Angle unit: degrees. Switch to radians',
    radAria: 'Angle unit: radians. Switch to degrees',
    degTitle: 'Degrees (click for radians)',
    radTitle: 'Radians (click for degrees)',
    sciClose: 'Hide scientific functions',
    sciOpen: 'Show scientific functions',
  },
  id: {
    actions: {
      back: { label: '⌫', aria: 'Hapus' },
      enter: { label: '=', aria: 'Hitung' },
      clear: { label: 'AC', aria: 'Hapus semua' },
      paren: { label: '()', aria: 'Kurung buka atau tutup' },
    },
    exprLabel: 'Ekspresi',
    liveLabel: 'Hasil sementara',
    insertTitle: 'Sisipkan ke masukan',
    insertAria: (expr: string, display: string) => `${expr} sama dengan ${display}. Sisipkan hasilnya`,
    loading: 'Memuat Python…',
    failed: 'Gagal memuat Python.',
    retry: 'Coba lagi',
    degAria: 'Satuan sudut: derajat. Ganti ke radian',
    radAria: 'Satuan sudut: radian. Ganti ke derajat',
    degTitle: 'Derajat (ketuk untuk radian)',
    radTitle: 'Radian (ketuk untuk derajat)',
    sciClose: 'Tutup fungsi ilmiah',
    sciOpen: 'Buka fungsi ilmiah',
  },
} as const;

function savedAngle(): Angle {
  try {
    return parseAngle(localStorage.getItem(ANGLE_KEY));
  } catch {
    return 'deg';
  }
}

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

export function CalculatorTool({ lang = 'en', presetId }: { lang?: HomeLang; presetId?: string } = {}) {
  const status = useSyncExternalStore(subscribeCalcEngine, calcEngineStatus);
  useReportWorkerStatus('calculator', status, retryCalcEngine);
  const copy = COPY[lang];
  const messages = calcMessages(lang);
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
  const caretNext = useRef<number | null>(null);
  const latest = useRef(0);
  const liveSeq = useRef(0);
  const textNow = useRef(text);
  useLayoutEffect(() => {
    textNow.current = text;
  });

  useEffect(() => ensureCalcEngine(), []);
  useEffect(() => inputRef.current?.focus({ preventScroll: true }), []);

  useLayoutEffect(() => {
    const p = caretNext.current;
    if (p === null) return;
    caretNext.current = null;
    inputRef.current?.setSelectionRange(p, p);
  });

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
    latest.current++;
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
    const meta = a in copy.actions ? copy.actions[a as keyof typeof copy.actions] : { aria: KEYS[a as KeyId].aria, label: LABELS[a as KeyId] ?? KEYS[a as KeyId].label };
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
      <div className="calc" lang={lang} data-sci={sciOpen || undefined}>
        <div className="calc-screen">
          <p className="calc-last" aria-live="polite">
            {last && (
              <button type="button" onClick={insertLast} aria-label={copy.insertAria(last.expr, last.display)} title={copy.insertTitle}>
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
            aria-label={copy.exprLabel}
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
          <output className="calc-live" aria-label={copy.liveLabel}>
            {liveDisplay}
          </output>
          <p id="calc-status" className={error ? 'calc-status is-error' : 'calc-status'} role={error ? 'alert' : undefined}>
            {error ? (
              messages[error]
            ) : status === 'loading' ? (
              copy.loading
            ) : status === 'failed' ? (
              <>
                {copy.failed}{' '}
                <button type="button" className="lk-retry" onClick={retryCalcEngine}>
                  {copy.retry}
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
            aria-label={angle === 'deg' ? copy.degAria : copy.radAria}
            title={angle === 'deg' ? copy.degTitle : copy.radTitle}
          >
            {angle.toUpperCase()}
          </button>
          <button
            type="button"
            className="calc-expand"
            aria-expanded={sciOpen}
            aria-controls="calc-sci-panel"
            aria-label={sciOpen ? copy.sciClose : copy.sciOpen}
            title={sciOpen ? copy.sciClose : copy.sciOpen}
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
