import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { clampLength, DEFAULTS, LENGTH_MAX, LENGTH_MIN, validate, type KeyResult, type Options } from './localkey';
import { engineStatus, ensureEngine, generateKey, retryEngine, subscribeEngine } from './localkeyEngine';

const CHIPS = [
  ['lowercase', 'a-z'],
  ['uppercase', 'A-Z'],
  ['digits', '0-9'],
  ['symbols', 'Symbols'],
] as const;
const ERRORS = {
  noClass: 'Select at least one character type.',
  lengthTooShort: 'Length must be at least the number of selected types.',
  other: 'Something went wrong. Try other settings.',
};

/**
 * LocalKey sebagai tool native di jendela Tools (gaya tool cutefish). Password dibuat oleh
 * random_password Python asli LocalKey di worker; di sini hanya opsi dan tampilan.
 */
export function LocalKeyTool() {
  const status = useSyncExternalStore(subscribeEngine, engineStatus);
  const [opts, setOpts] = useState<Options>(DEFAULTS);
  // teks kolom panjang boleh kosong sementara diketik; nilainya dijepit saat dipakai
  const [lenText, setLenText] = useState(String(DEFAULTS.length));
  const [nonce, setNonce] = useState(0);
  const [out, setOut] = useState<{ result: KeyResult | null; failed: boolean }>({ result: null, failed: false });
  const [copied, setCopied] = useState(false);
  const latest = useRef(0);

  useEffect(() => ensureEngine(), []);

  const invalid = validate(opts);
  useEffect(() => {
    if (invalid || status === 'failed') return;
    // hanya jawaban permintaan terakhir yang ditampilkan (opsi bisa berubah sebelum Python menjawab)
    const id = ++latest.current;
    generateKey(opts).then((result) => {
      if (id === latest.current) setOut({ result, failed: !result });
    });
  }, [opts, nonce, invalid, status]);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(t);
  }, [copied]);

  const set = <K extends keyof Options>(k: K, v: Options[K]) => setOpts((o) => ({ ...o, [k]: v }));
  const setLength = (n: number) => {
    const len = clampLength(n);
    setLenText(String(len));
    set('length', len);
  };

  const ok = !invalid && !out.failed && !!out.result && status === 'ready';
  const value = status === 'failed' ? '' : ok ? out.result!.value : invalid ? '' : 'Loading Python…';
  const copy = async () => {
    if (!ok) return;
    try {
      await navigator.clipboard.writeText(out.result!.value);
      setCopied(true);
    } catch {
      /* clipboard ditolak browser: biarkan, password tetap terlihat untuk disalin manual */
    }
  };

  return (
    <div className="lk-scroll">
      <form
        className="lk"
        lang="en"
        onSubmit={(e) => {
          e.preventDefault();
          setNonce((n) => n + 1);
        }}
      >
        <span className="lk-label" id="lk-out-label">
          Password
        </span>
        <div className={status === 'loading' && !invalid ? 'lk-out is-loading' : 'lk-out'}>
          <output className="lk-value" aria-labelledby="lk-out-label" aria-live="polite">
            {value}
          </output>
          <button type="button" className="lk-copy" onClick={copy} disabled={!ok} data-copied={copied || undefined} aria-label={copied ? 'Tersalin' : 'Salin password'} title={copied ? 'Tersalin' : 'Salin'}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
              {copied ? (
                <path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              ) : (
                <>
                  <rect x="8" y="8" width="12" height="12" rx="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
                  <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" fill="none" stroke="currentColor" strokeWidth="1.8" />
                </>
              )}
            </svg>
          </button>
        </div>
        {status === 'failed' ? (
          <p className="lk-status lk-error">
            Couldn&apos;t load Python. Check your connection.{' '}
            <button type="button" className="lk-retry" onClick={retryEngine}>
              Try again
            </button>
          </p>
        ) : invalid || out.failed ? (
          <p className="lk-status lk-error" role="alert">
            {ERRORS[invalid ?? 'other']}
          </p>
        ) : (
          <p className="lk-status lk-meter">
            {ok ? (
              <>
                Entropy <b>{out.result!.entropyBits.toFixed(1)}</b> bits · <span className={`lk-strength is-${out.result!.strength}`}>{out.result!.strength}</span>
              </>
            ) : (
              'Python runs right here, in your browser.'
            )}
          </p>
        )}

        <div className="lk-row">
          <label className="lk-label" htmlFor="lk-len">
            Length
          </label>
          <input
            className="lk-len-num"
            type="number"
            inputMode="numeric"
            min={LENGTH_MIN}
            max={LENGTH_MAX}
            value={lenText}
            aria-label="Panjang password"
            onChange={(e) => setLenText(e.target.value)}
            onBlur={() => setLength(parseInt(lenText, 10))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                setLength(parseInt(lenText, 10));
              }
            }}
          />
        </div>
        <input
          id="lk-len"
          className="lk-range"
          type="range"
          min={LENGTH_MIN}
          max={LENGTH_MAX}
          value={opts.length}
          onChange={(e) => setLength(Number(e.target.value))}
          style={{ '--fill': `${((opts.length - LENGTH_MIN) / (LENGTH_MAX - LENGTH_MIN)) * 100}%` } as React.CSSProperties}
        />

        <fieldset className="lk-chips">
          <legend className="lk-label">Characters</legend>
          {CHIPS.map(([k, label]) => (
            <label key={k} className="lk-chip">
              <input type="checkbox" name={k} checked={opts[k]} onChange={(e) => set(k, e.target.checked)} />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>

        <label className="lk-switch">
          <input type="checkbox" role="switch" checked={opts.excludeAmbiguous} onChange={(e) => set('excludeAmbiguous', e.target.checked)} />
          <span>Avoid look-alikes (0 O o 1 l I |)</span>
        </label>
        <label className="lk-switch">
          <input type="checkbox" role="switch" checked={opts.requireEach} onChange={(e) => set('requireEach', e.target.checked)} />
          <span>At least one of each type</span>
        </label>

        <button type="submit" className="lk-go" disabled={!!invalid || status !== 'ready'}>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
            <path d="M20 12a8 8 0 1 1-2.4-5.7M20 4v4.5h-4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Generate
        </button>
      </form>
    </div>
  );
}
