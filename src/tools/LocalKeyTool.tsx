import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { getPresetById } from '../config/catalog';
import { clampLength, DEFAULTS, LENGTH_MAX, LENGTH_MIN, pickLang, STRINGS, validate, type KeyResult, type Lang, type Options } from './localkey';
import { engineStatus, ensureEngine, generateKey, retryEngine, subscribeEngine } from './localkeyEngine';
import { useReportWorkerStatus } from './workerStatusBus';

const CHIPS = ['lowercase', 'uppercase', 'digits', 'symbols'] as const;
const LANG_KEY = 'tools.localkey.lang';

/** Pilihan bahasa tersimpan; bila belum ada, ikuti bahasa browser seperti demo LocalKey. */
function savedLang(): Lang {
  try {
    const l = localStorage.getItem(LANG_KEY);
    if (l === 'en' || l === 'id') return l;
  } catch {
    /* penyimpanan diblokir: pakai bahasa browser */
  }
  return pickLang(navigator.language);
}

/**
 * LocalKey sebagai tool native di jendela Tools (gaya tool cutefish). Password dibuat oleh
 * random_password Python asli LocalKey di worker; di sini hanya opsi dan tampilan.
 */
export function LocalKeyTool({ presetId }: { presetId?: string } = {}) {
  const status = useSyncExternalStore(subscribeEngine, engineStatus);
  useReportWorkerStatus('localkey', status, retryEngine);
  const [opts, setOpts] = useState<Options>(() => {
    const preset = presetId ? getPresetById('localkey', presetId) : undefined;
    if (!preset) return DEFAULTS;
    return {
      ...DEFAULTS,
      length: clampLength(Number(preset.params.length ?? DEFAULTS.length)),
      uppercase: Boolean(preset.params.upper ?? DEFAULTS.uppercase),
      lowercase: Boolean(preset.params.lower ?? DEFAULTS.lowercase),
      digits: Boolean(preset.params.digits ?? DEFAULTS.digits),
      symbols: Boolean(preset.params.symbols ?? DEFAULTS.symbols),
    };
  });
  // teks kolom panjang boleh kosong sementara diketik; nilainya dijepit saat dipakai
  const [lenText, setLenText] = useState(() => String(opts.length));
  const [nonce, setNonce] = useState(0);
  const [out, setOut] = useState<{ result: KeyResult | null; failed: boolean }>({ result: null, failed: false });
  const [copied, setCopied] = useState(false);
  const [lang, setLangState] = useState(savedLang);
  const t = STRINGS[lang];
  const setLang = (l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem(LANG_KEY, l);
    } catch {
      /* tidak tersimpan: tetap berlaku untuk kunjungan ini */
    }
  };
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
  const value = status === 'failed' ? '' : ok ? out.result!.value : invalid ? '' : t.loading;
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
        lang={lang}
        onSubmit={(e) => {
          e.preventDefault();
          setNonce((n) => n + 1);
        }}
      >
        <div className="lk-row">
          <span className="lk-label" id="lk-out-label">
            {t.password}
          </span>
          <div className="lk-lang" role="group" aria-label="Bahasa">
            {(['en', 'id'] as const).map((l) => (
              <button key={l} type="button" aria-pressed={lang === l} lang={l} onClick={() => setLang(l)}>
                {l.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        <div className={status === 'loading' && !invalid ? 'lk-out is-loading' : 'lk-out'}>
          <output className="lk-value" aria-labelledby="lk-out-label" aria-live="polite">
            {value}
          </output>
          <button type="button" className="lk-copy" onClick={copy} disabled={!ok} data-copied={copied || undefined} aria-label={copied ? 'Tersalin' : 'Salin password'} title={copied ? t.copied : t.copy}>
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
            {t.loadFailed}{' '}
            <button type="button" className="lk-retry" onClick={retryEngine}>
              {t.tryAgain}
            </button>
          </p>
        ) : invalid || out.failed ? (
          <p className="lk-status lk-error" role="alert">
            {t[invalid ?? 'other']}
          </p>
        ) : (
          <p className="lk-status lk-meter">
            {ok ? (
              <>
                {t.entropy} <b>{out.result!.entropyBits.toFixed(1)}</b> {t.bits} · <span className={`lk-strength is-${out.result!.strength}`}>{t[out.result!.strength]}</span>
              </>
            ) : (
              t.idle
            )}
          </p>
        )}

        <div className="lk-row">
          <label className="lk-label" htmlFor="lk-len">
            {t.length}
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
          <legend className="lk-label">{t.characters}</legend>
          {CHIPS.map((k) => (
            <label key={k} className="lk-chip">
              <input type="checkbox" name={k} checked={opts[k]} onChange={(e) => set(k, e.target.checked)} />
              <span>{t[k]}</span>
            </label>
          ))}
        </fieldset>

        <label className="lk-switch">
          <input type="checkbox" role="switch" checked={opts.excludeAmbiguous} onChange={(e) => set('excludeAmbiguous', e.target.checked)} />
          <span>{t.avoid}</span>
        </label>
        <label className="lk-switch">
          <input type="checkbox" role="switch" checked={opts.requireEach} onChange={(e) => set('requireEach', e.target.checked)} />
          <span>{t.requireEach}</span>
        </label>

        <button type="submit" className="lk-go" disabled={!!invalid || status !== 'ready'}>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
            <path d="M20 12a8 8 0 1 1-2.4-5.7M20 4v4.5h-4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {t.generate}
        </button>
      </form>
    </div>
  );
}
