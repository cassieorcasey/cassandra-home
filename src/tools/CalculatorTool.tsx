import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ANGLE_KEY, KEYS, MAX_INPUT, MESSAGES, deleteBack, fullInput, insertKey, insertText, parseAngle, type Angle, type CalcErrorCode, type Edit, type KeyId } from './calculator';
import { calcEngineStatus, ensureCalcEngine, evaluateExpr, retryCalcEngine, subscribeCalcEngine } from './calculatorEngine';

type Action = KeyId | 'back' | 'enter';
type Tab = 'main' | 'functions';
/** baris terakhir yang di-Enter; satu-satunya "riwayat" di tampilan minimal */
interface Last {
  expr: string;
  display: string;
  /** nilai penuh; yang disisipkan saat hasil diklik */
  value: number;
}
/** hasil langsung untuk teks dan satuan sudut tertentu (dipakai hanya bila keduanya masih sama) */
interface Live {
  text: string;
  angle: Angle;
  ans: number | null;
  display: string;
}

// susunan keypad seperti kalkulator ilmiah Desmos: kelompok kiri, angka, kanan
const MAIN: Action[][] = [
  ['square', 'power', 'abs', 'sqrt', 'root', 'pi', 'sin', 'cos', 'tan', 'lparen', 'rparen', 'comma'],
  ['d7', 'd8', 'd9', 'divide', 'd4', 'd5', 'd6', 'times', 'd1', 'd2', 'd3', 'minus', 'd0', 'dot', 'ans', 'plus'],
  ['percent', 'back', 'frac', 'enter'],
];
const FUNCTIONS: Action[][] = [
  ['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'mean', 'stdev', 'stdevp', 'nPr', 'nCr', 'fact'],
  ['power', 'sqrt', 'root', 'expE', 'abs', 'round', 'ln', 'log', 'back', 'e', 'pi', 'enter'],
];
const ACTIONS: Record<'back' | 'enter', { label: string; aria: string }> = {
  back: { label: '⌫', aria: 'Hapus' },
  enter: { label: '↵', aria: 'Hitung' },
};

function savedAngle(): Angle {
  try {
    return parseAngle(localStorage.getItem(ANGLE_KEY));
  } catch {
    return 'deg'; // penyimpanan diblokir
  }
}

const kindOf = (a: Action) => (a === 'enter' ? 'enter' : a === 'back' ? 'action' : /^d\d$|^dot$/.test(a) ? 'num' : 'fn');

/**
 * Calculator sebagai tool native di jendela Tools, tampilan minimal seperti kalkulator ponsel:
 * hasil langsung tampil selagi mengetik, Enter memindahkannya ke baris terakhir di atas.
 * Ekspresi dihitung inti Python cassieorcasey/calculator di worker.
 */
export function CalculatorTool() {
  const status = useSyncExternalStore(subscribeCalcEngine, calcEngineStatus);
  const [text, setText] = useState('');
  const [last, setLast] = useState<Last | null>(null);
  const [live, setLive] = useState<Live | null>(null);
  const [ans, setAns] = useState<number | null>(null);
  const [error, setError] = useState<CalcErrorCode | null>(null);
  const [tab, setTab] = useState<Tab>('main');
  const [angle, setAngleState] = useState(savedAngle);
  const inputRef = useRef<HTMLInputElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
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

  const press = (a: Action) => {
    const [s, e] = selection();
    if (a === 'enter') submit();
    else if (a === 'back') apply(deleteBack(text, s, e));
    else apply(insertKey(text, s, e, a));
  };

  const clearAll = () => {
    latest.current++; // jawaban yang masih di jalan diabaikan
    setText('');
    setLast(null);
    setAns(null);
    setError(null);
    inputRef.current?.focus();
  };

  const insertLast = () => {
    if (!last) return;
    const [s, e] = selection();
    apply(insertText(text, s, e, fullInput(last.value)));
    inputRef.current?.focus();
  };

  const key = (a: Action, i: number) => {
    const meta = a in ACTIONS ? ACTIONS[a as keyof typeof ACTIONS] : KEYS[a as KeyId];
    return (
      <button
        key={`${a}-${i}`}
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

  const tabs: { id: Tab; label: string }[] = [
    { id: 'main', label: 'Main' },
    { id: 'functions', label: 'Functions' },
  ];
  const onTabKey = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = (i + d + tabs.length) % tabs.length;
    setTab(tabs[n].id);
    tabRefs.current[n]?.focus();
  };

  const groups = tab === 'main' ? MAIN : FUNCTIONS;

  return (
    <div className="calc-scroll">
      <div className="calc" lang="en">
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

        <div className="calc-bar">
          <div className="calc-tabs" role="tablist" aria-label="Keypad">
            {tabs.map((t, i) => (
              <button
                key={t.id}
                ref={(el) => {
                  tabRefs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`calc-tab-${t.id}`}
                aria-selected={tab === t.id}
                aria-controls="calc-pad"
                tabIndex={tab === t.id ? 0 : -1}
                onClick={() => setTab(t.id)}
                onKeyDown={(e) => onTabKey(e, i)}
              >
                {t.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="calc-angle"
            onClick={() => setAngle(angle === 'deg' ? 'rad' : 'deg')}
            aria-label={angle === 'deg' ? 'Satuan sudut: derajat. Ganti ke radian' : 'Satuan sudut: radian. Ganti ke derajat'}
            title={angle === 'deg' ? 'Derajat (ketuk untuk radian)' : 'Radian (ketuk untuk derajat)'}
          >
            {angle.toUpperCase()}
          </button>
          <button type="button" className="calc-clear" onClick={clearAll} aria-label="Hapus semua" title="Hapus semua">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
              <path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>

        <div id="calc-pad" className="calc-pad" data-tab={tab} role="tabpanel" aria-labelledby={`calc-tab-${tab}`}>
          {groups.map((g, gi) => (
            <div key={gi} className="calc-group" data-group={gi}>
              {g.map(key)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
