import { useMemo, useState } from 'react';
import { getPresetById } from '../../../config/catalog';
import { InlineScrubNumber } from './InlineScrubNumber';

const CHAR_SETS = {
  upper: 'ABCDEFGHJKLMNPQRSTUVWXYZ',
  lower: 'abcdefghijkmnopqrstuvwxyz',
  digits: '23456789',
  symbols: '!@#$%&*?',
} as const;

type CharRule = keyof typeof CHAR_SETS;

const RULE_LABELS: readonly { id: CharRule; label: string }[] = [
  { id: 'upper', label: 'A–Z' },
  { id: 'lower', label: 'a–z' },
  { id: 'digits', label: '0–9' },
  { id: 'symbols', label: '#!' },
];

function buildSamplePassword(length: number, rules: Record<CharRule, boolean>, seed: number): string {
  const active = (Object.keys(CHAR_SETS) as CharRule[]).filter((k) => rules[k]);
  const pool = active.map((k) => CHAR_SETS[k]).join('') || CHAR_SETS.lower;
  const out: string[] = [];

  let state = (seed * 1664525 + 1013904223) >>> 0;
  const nextRand = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state;
  };

  for (const key of active) {
    const set = CHAR_SETS[key];
    out.push(set[nextRand() % set.length]);
  }
  while (out.length < length) {
    out.push(pool[nextRand() % pool.length]);
  }
  for (let i = out.length - 1; i > 0; i--) {
    const j = nextRand() % (i + 1);
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out.slice(0, length).join('');
}

function hasAdjacentRepeat(value: string): boolean {
  for (let i = 1; i < value.length; i++) {
    if (value[i] === value[i - 1]) return true;
  }
  return false;
}

export function LocalKeyStage({ presetId }: { presetId?: string }) {
  const preset = getPresetById('localkey', presetId);
  const [length, setLength] = useState<number>(() => Number(preset?.params.length ?? 16));
  const [seed, setSeed] = useState<number>(42);
  const [rules, setRules] = useState<Record<CharRule, boolean>>(() => ({
    upper: Boolean(preset?.params.upper ?? true),
    lower: Boolean(preset?.params.lower ?? true),
    digits: Boolean(preset?.params.digits ?? true),
    symbols: Boolean(preset?.params.symbols ?? true),
  }));

  const activeKeys = (Object.keys(rules) as CharRule[]).filter((k) => rules[k]);
  const activeCount = activeKeys.length;
  const poolSize = activeKeys.reduce((sum, key) => sum + CHAR_SETS[key].length, 0);
  const password = useMemo(() => buildSamplePassword(length, rules, seed), [length, rules, seed]);
  const entropyBits = Math.round(length * Math.log2(Math.max(poolSize, 2)));
  const noRepeats = !hasAdjacentRepeat(password);

  const segments =
    entropyBits >= 88 && length >= 16 && activeCount >= 3
      ? 4
      : entropyBits >= 64 && length >= 12 && activeCount >= 2
        ? 3
        : entropyBits >= 44 && length >= 10
          ? 2
          : 1;

  const strengthLabel = segments === 4 ? 'Strong' : segments === 3 ? 'Good' : segments === 2 ? 'Fair' : 'Weak';

  const auditChecks = [
    { id: 'len', label: 'Length at least 16 characters', ok: length >= 16 },
    { id: 'mix', label: '3+ character classes enabled', ok: activeCount >= 3 },
    { id: 'seq', label: 'No adjacent duplicate characters', ok: noRepeats },
    { id: 'loc', label: 'Validated strictly on this device', ok: true },
  ];

  const toggleRule = (key: CharRule) => {
    setRules((prev) => {
      if (prev[key] && activeCount <= 1) return prev;
      return { ...prev, [key]: !prev[key] };
    });
  };

  return (
    <div className="stage-panel-stack">
      <p className="explorable-sentence" aria-live="polite">
        Generate a{' '}
        <InlineScrubNumber
          value={length}
          min={8}
          max={32}
          step={1}
          clickStep={2}
          label="Password length"
          onChange={setLength}
        />
        -character password using the sets below. Estimated strength:{' '}
        <strong className="explorable-stat">{strengthLabel}</strong>{' '}
        <span className="explorable-meta">(~{entropyBits} bits)</span>.
      </p>

      <div className="stage-split">
        <div className="stage-panel-controls" aria-label="LocalKey controls">
          <div className="stage-lk-output">
            <code className="stage-lk-pass">{password}</code>
            <button
              type="button"
              className="stage-mini-btn"
              onClick={() => setSeed((s) => s + 19)}
              aria-label="Generate a new sample password"
            >
              Refresh
            </button>
          </div>

          <div className="stage-slider-group">
            <div className="stage-slider-row">
              <label htmlFor="stage-lk-length" className="stage-field-label">
                Length
              </label>
              <span className="stage-slider-val">{length} chars</span>
            </div>
            <input
              id="stage-lk-length"
              type="range"
              className="stage-slider"
              min={8}
              max={32}
              value={length}
              onChange={(event) => setLength(Number(event.target.value))}
            />
          </div>

          <div className="stage-rules-block">
            <span className="stage-field-label">Character sets</span>
            <div className="stage-lk-rules" role="group" aria-label="Character sets">
              {RULE_LABELS.map((rule) => (
                <button
                  key={rule.id}
                  type="button"
                  className="stage-chip"
                  aria-pressed={rules[rule.id]}
                  onClick={() => toggleRule(rule.id)}
                >
                  {rule.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="stage-panel-proof" aria-label="Pattern and entropy audit">
          <div className="proof-surface">
            <div className="proof-head">
              <span className="proof-title">Pattern &amp; entropy check</span>
              <span className="proof-metric" data-level={strengthLabel.toLowerCase()}>
                {strengthLabel} · ~{entropyBits} bits
              </span>
            </div>

            <div
              className="audit-segments"
              role="meter"
              aria-label="Password strength"
              aria-valuemin={1}
              aria-valuemax={4}
              aria-valuenow={segments}
              aria-valuetext={strengthLabel}
            >
              {[1, 2, 3, 4].map((step) => (
                <span key={step} className="audit-seg" data-filled={step <= segments} />
              ))}
            </div>

            <ul className="audit-list">
              {auditChecks.map((check) => (
                <li key={check.id} className="audit-item" data-ok={check.ok}>
                  <span className="audit-mark" aria-hidden>
                    {check.ok ? '✓' : '·'}
                  </span>
                  <span>{check.label}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
