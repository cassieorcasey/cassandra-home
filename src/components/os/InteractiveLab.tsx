import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type PointerEvent } from 'react';
import { getPresetById, getProjectById } from '../../config/catalog';
import { EASE_ARR } from '../../config/motion';
import { ProjectTile } from '../../tools/ProjectTile';
import { TabIndicator } from '../ui/TabIndicator';
import { ProjectsLink } from './ProjectsLink';

export type StageToolId = 'vertex' | 'localkey' | 'ideavault';
type StageViewTab = 'model' | 'code' | 'notes';

interface Props {
  activeTool: StageToolId;
  reduced: boolean;
  onSelectTool: (id: StageToolId) => void;
  onOpenNote?: (slug: string) => void;
}

interface StageMeta {
  id: StageToolId;
  chapter: string;
  label: string;
  hook: string;
  marginalia: string;
}

const STAGE_ORDER: readonly StageToolId[] = ['vertex', 'localkey', 'ideavault'];

const VIEW_TABS = [
  { id: 'model', label: 'Model' },
  { id: 'code', label: 'Code' },
  { id: 'notes', label: 'Notes' },
] as const;

const STAGE_ITEMS: Record<StageToolId, StageMeta> = {
  localkey: {
    id: 'localkey',
    chapter: 'Ch. 01',
    label: 'LocalKey',
    hook: 'Change the length or character types. Strength updates right away.',
    marginalia: 'Checks run strictly inside this tab with no external lookup.',
  },
  ideavault: {
    id: 'ideavault',
    chapter: 'Ch. 02',
    label: 'IdeaVault',
    hook: 'Pick a topic or type a line to see how notes link together.',
    marginalia: 'Built for rough drafts before organizing them into longer notes.',
  },
  vertex: {
    id: 'vertex',
    chapter: 'Ch. 03',
    label: 'Vertex',
    hook: 'Move price and sales quota to see where profit drops and bump risk passes 5%.',
    marginalia: 'Fig. 1. Profit bends down once overflow penalties grow quadratically past 100 seats.',
  },
};

/* ============ Interactive Explorable Number (Click, Drag, Arrow Keys) ============ */

interface InlineScrubProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  clickStep?: number;
  format?: (value: number) => string;
  label: string;
  onChange: (next: number) => void;
}

function InlineScrubNumber({
  value,
  min,
  max,
  step = 1,
  clickStep = 1,
  format = (v) => String(v),
  label,
  onChange,
}: InlineScrubProps) {
  const dragRef = useRef<{ startX: number; startVal: number; moved: boolean } | null>(null);

  const clamp = (n: number) => Math.max(min, Math.min(max, Math.round(n / step) * step));

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { startX: event.clientX, startVal: value, moved: false };
  };

  const onPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = event.clientX - drag.startX;
    if (Math.abs(dx) > 4) drag.moved = true;
    if (!drag.moved) return;
    const delta = Math.round(dx / 8) * step;
    onChange(clamp(drag.startVal + delta));
  };

  const onPointerUp = (event: PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (!drag || drag.moved) return;
    const stepped = value + clickStep;
    onChange(stepped > max ? min : clamp(stepped));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault();
      onChange(clamp(value + step));
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault();
      onChange(clamp(value - step));
    } else if (event.key === 'Home') {
      event.preventDefault();
      onChange(min);
    } else if (event.key === 'End') {
      event.preventDefault();
      onChange(max);
    }
  };

  return (
    <button
      type="button"
      className="explorable-num"
      title="Drag horizontally, click to step, or use arrow keys"
      aria-label={`${label}: ${format(value)}. Click, drag, or use arrow keys to adjust.`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        dragRef.current = null;
      }}
      onKeyDown={onKeyDown}
    >
      {format(value)}
    </button>
  );
}

/* ============ LocalKey Two-Way Stage ============ */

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

function LocalKeyStage({ presetId }: { presetId?: string }) {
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

/* ============ IdeaVault Two-Way Stage ============ */

interface IdeaPreset {
  id: string;
  label: string;
  root: string;
  nodes: readonly string[];
}

const IDEA_PRESETS: readonly IdeaPreset[] = [
  {
    id: 'research',
    label: 'Research Notes',
    root: 'Applied Math Notes',
    nodes: ['Define core assumptions', 'Run local check', 'Export clean Markdown'],
  },
  {
    id: 'study',
    label: 'Study Outline',
    root: 'Linear Algebra Review',
    nodes: ['Eigenvalues intuition', 'Matrix decomposition', 'Practice sheet'],
  },
  {
    id: 'decision',
    label: 'Decision Log',
    root: 'Tooling Trade-offs',
    nodes: ['Keep zero backend', 'Run Python in Worker', 'Store drafts offline'],
  },
];

function IdeaVaultStage({ presetId }: { presetId?: string }) {
  const initialIdx = Math.max(
    0,
    IDEA_PRESETS.findIndex((p) => p.id === presetId),
  );
  const [presetIndex, setPresetIndex] = useState<number>(initialIdx);
  const [nodes, setNodes] = useState<string[]>(() => [...IDEA_PRESETS[initialIdx].nodes]);
  const [draft, setDraft] = useState<string>('');

  const preset = IDEA_PRESETS[presetIndex];

  const choosePreset = (idx: number) => {
    setPresetIndex(idx);
    setNodes([...IDEA_PRESETS[idx].nodes]);
    setDraft('');
  };

  const handleAdd = (event: FormEvent) => {
    event.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned) return;
    setNodes((prev) => [...prev.slice(-3), cleaned]);
    setDraft('');
  };

  const removeNode = (idx: number) => {
    setNodes((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));
  };

  return (
    <div className="stage-split">
      <div className="stage-panel-controls" aria-label="IdeaVault note editor">
        <div className="stage-panel-head">
          <span className="stage-panel-label">Quick capture</span>
          <span className="stage-panel-hint">Pick a topic or add a line</span>
        </div>

        <div className="stage-pill-row" role="group" aria-label="Note presets">
          {IDEA_PRESETS.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              className="stage-chip"
              aria-pressed={presetIndex === idx}
              onClick={() => choosePreset(idx)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <form className="stage-iv-form" onSubmit={handleAdd}>
          <label htmlFor="stage-iv-input" className="sr-only">
            Add a note node
          </label>
          <input
            id="stage-iv-input"
            type="text"
            className="stage-iv-input"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Write a quick note and press Enter…"
            maxLength={44}
          />
          <button type="submit" className="stage-mini-btn stage-mini-btn--solid">
            Add
          </button>
        </form>

        <ul className="stage-iv-drafts" aria-label="Captured thoughts">
          {nodes.map((text, idx) => (
            <li key={`${preset.id}-${idx}-${text}`} className="stage-iv-draft-row">
              <span className="stage-iv-draft-text">{text}</span>
              <button
                type="button"
                className="stage-iv-remove"
                onClick={() => removeNode(idx)}
                disabled={nodes.length <= 1}
                aria-label={`Remove ${text}`}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="stage-panel-proof" aria-label="Connected idea nodes">
        <div className="proof-surface">
          <div className="proof-head">
            <span className="proof-title">Connected notes</span>
            <span className="proof-meta">{nodes.length} linked</span>
          </div>

          <div className="iv-graph">
            <div className="iv-graph-root">
              <span className="iv-root-dot" aria-hidden />
              <span>{preset.root}</span>
            </div>

            <ul className="iv-node-list">
              {nodes.map((node, idx) => (
                <li key={`${preset.id}-node-${idx}-${node}`} className="iv-node-card">
                  <span className="iv-node-index">0{idx + 1}</span>
                  <span className="iv-node-label">{node}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============ Vertex Two-Way Stage ============ */

const VERTEX_CAPACITY = 100;
const VERTEX_MIN_PRICE = 40;
const VERTEX_MAX_PRICE = 180;
const VERTEX_RISK_LIMIT = 0.05;

/** Aproksimasi cepat CDF normal standar (Abramowitz & Stegun) untuk pratinjau risiko overbooking. */
function normalCdf(z: number): number {
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const poly =
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t);
  const erf = 1 - poly * Math.exp(-x * x);
  return 0.5 * (1 + sign * erf);
}

function evalVertexPreview(price: number, quota: number, showUpRate: number) {
  const sold = Math.min(quota, Math.max(0, 200 - price));
  const expectedShowUps = sold * showUpRate;
  const std = Math.sqrt(Math.max(sold * showUpRate * (1 - showUpRate), 0.25));
  const z = (VERTEX_CAPACITY + 0.5 - expectedShowUps) / std;
  const overflowProb = Math.max(0, Math.min(1, 1 - normalCdf(z)));
  const phi = Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
  const expectedOverflow = std * phi + (expectedShowUps - VERTEX_CAPACITY) * overflowProb;
  const revenue = sold * (price - 20);
  const penalty = expectedOverflow * 150 + expectedOverflow * expectedOverflow * 25;
  const profit = revenue - 3000 - penalty;
  return {
    profit,
    expectedFill: Math.min(VERTEX_CAPACITY, Math.round(expectedShowUps)),
    overflowProb,
    feasible: overflowProb <= VERTEX_RISK_LIMIT,
  };
}

function VertexStage({ presetId }: { presetId?: string }) {
  const preset = getPresetById('vertex', presetId);
  const [price, setPrice] = useState<number>(() => Number(preset?.params.price ?? 107));
  const [quota, setQuota] = useState<number>(() => Number(preset?.params.quota ?? 112));
  const [mode, setMode] = useState<'base' | 'stress'>(() =>
    preset?.params.mode === 'stress' ? 'stress' : 'base',
  );

  const showUpRate = mode === 'base' ? 0.88 : 0.93;
  const current = useMemo(() => evalVertexPreview(price, quota, showUpRate), [price, quota, showUpRate]);

  const curve = useMemo(() => {
    const pts: { price: number; profit: number }[] = [];
    for (let p = VERTEX_MIN_PRICE; p <= VERTEX_MAX_PRICE; p += 4) {
      pts.push({ price: p, profit: evalVertexPreview(p, quota, showUpRate).profit });
    }
    const profits = pts.map((pt) => pt.profit);
    const minY = Math.min(...profits, 0);
    const maxY = Math.max(...profits, 1000);
    const spanY = Math.max(maxY - minY, 1);

    const mapX = (p: number) => 12 + ((p - VERTEX_MIN_PRICE) / (VERTEX_MAX_PRICE - VERTEX_MIN_PRICE)) * 296;
    const mapY = (v: number) => 96 - ((v - minY) / spanY) * 80;

    const path = pts
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${mapX(pt.price).toFixed(1)} ${mapY(pt.profit).toFixed(1)}`)
      .join(' ');

    return {
      path,
      zeroY: mapY(0),
      curX: mapX(price),
      curY: mapY(current.profit),
    };
  }, [price, quota, showUpRate, current.profit]);

  const profitText =
    current.profit < 0
      ? `−$${Math.abs(Math.round(current.profit)).toLocaleString('en-US')}`
      : `$${Math.round(current.profit).toLocaleString('en-US')}`;
  const riskPct = `${(current.overflowProb * 100).toFixed(1)}%`;

  return (
    <div className="stage-panel-stack">
      <p className="explorable-sentence" aria-live="polite">
        Sell up to{' '}
        <InlineScrubNumber
          value={quota}
          min={100}
          max={120}
          step={1}
          clickStep={2}
          label="Sales quota"
          onChange={setQuota}
        />{' '}
        seats at{' '}
        <InlineScrubNumber
          value={price}
          min={VERTEX_MIN_PRICE}
          max={VERTEX_MAX_PRICE}
          step={1}
          clickStep={10}
          format={(v) => `$${v}`}
          label="Ticket price"
          onChange={setPrice}
        />
        . Expected profit is <strong className="explorable-stat">{profitText}</strong> with a{' '}
        <strong className="explorable-stat" data-warn={!current.feasible}>
          {riskPct}
        </strong>{' '}
        bump risk.
      </p>

      <div className="stage-split">
        <div className="stage-panel-controls" aria-label="Vertex pricing controls">
          <div className="stage-panel-head">
            <span className="stage-panel-label">Show-up rate</span>
            <div className="stage-angle-toggle" role="group" aria-label="Show-up scenario">
              <button
                type="button"
                className="stage-chip stage-chip--compact"
                aria-pressed={mode === 'base'}
                onClick={() => setMode('base')}
              >
                Base 88%
              </button>
              <button
                type="button"
                className="stage-chip stage-chip--compact"
                aria-pressed={mode === 'stress'}
                onClick={() => setMode('stress')}
              >
                Stress 93%
              </button>
            </div>
          </div>

          <div className="stage-slider-group">
            <div className="stage-slider-row">
              <label htmlFor="stage-vertex-price" className="stage-field-label">
                Ticket price
              </label>
              <span className="stage-slider-val">${price}</span>
            </div>
            <input
              id="stage-vertex-price"
              type="range"
              className="stage-slider"
              min={VERTEX_MIN_PRICE}
              max={VERTEX_MAX_PRICE}
              value={price}
              onChange={(event) => setPrice(Number(event.target.value))}
            />
          </div>

          <div className="stage-slider-group">
            <div className="stage-slider-row">
              <label htmlFor="stage-vertex-quota" className="stage-field-label">
                Sales quota
              </label>
              <span className="stage-slider-val">
                {quota} / {VERTEX_CAPACITY} seats
              </span>
            </div>
            <input
              id="stage-vertex-quota"
              type="range"
              className="stage-slider"
              min={100}
              max={120}
              value={quota}
              onChange={(event) => setQuota(Number(event.target.value))}
            />
          </div>
        </div>

        <div className="stage-panel-proof" aria-label="Vertex profit curve and risk metrics">
          <div className="proof-surface">
            <div className="proof-head">
              <span className="proof-title">Profit &amp; bump risk</span>
              <span className="proof-metric" data-level={current.feasible ? 'strong' : 'warn'}>
                {current.feasible ? 'Within 5% limit' : 'Above 5% limit'}
              </span>
            </div>

            <div className="stage-vertex-chart">
              <svg viewBox="0 0 320 112" className="stage-vertex-svg" aria-hidden focusable="false">
                <line
                  x1={12}
                  y1={curve.zeroY}
                  x2={308}
                  y2={curve.zeroY}
                  stroke="var(--paper-border-strong)"
                  strokeWidth={1}
                  strokeDasharray="3 3"
                />
                <path d={curve.path} fill="none" stroke="var(--paper-accent)" strokeWidth={2} />
                <line
                  x1={curve.curX}
                  y1={14}
                  x2={curve.curX}
                  y2={100}
                  stroke="var(--paper-border-strong)"
                  strokeWidth={1}
                  strokeDasharray="2 3"
                />
                <circle cx={curve.curX} cy={curve.curY} r={4.5} fill="var(--paper-accent)" />
              </svg>
              <div className="stage-vertex-axis">
                <span>${VERTEX_MIN_PRICE}</span>
                <span>Price: ${price}</span>
                <span>${VERTEX_MAX_PRICE}</span>
              </div>
            </div>

            <div className="vertex-kpi-strip" aria-live="polite">
              <div className="vertex-kpi-box">
                <span className="vertex-kpi-k">Profit</span>
                <strong className="vertex-kpi-v">{profitText}</strong>
              </div>
              <div className="vertex-kpi-box">
                <span className="vertex-kpi-k">Expected fill</span>
                <strong className="vertex-kpi-v">
                  {current.expectedFill}/{VERTEX_CAPACITY}
                </strong>
              </div>
              <div className="vertex-kpi-box">
                <span className="vertex-kpi-k">Bump risk</span>
                <strong className="vertex-kpi-v">{riskPct}</strong>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============ Book-Sheet Showcase Container ============ */

export function InteractiveLab({ activeTool, reduced, onSelectTool, onOpenNote }: Props) {
  const tabRefs = useRef<Partial<Record<StageToolId, HTMLButtonElement | null>>>({});
  const [viewTab, setViewTab] = useState<StageViewTab>('model');
  const [selectedPresets, setSelectedPresets] = useState<Partial<Record<StageToolId, string>>>({});
  const [copiedCode, setCopiedCode] = useState(false);

  const activeMeta = STAGE_ITEMS[activeTool];
  const project = getProjectById(activeTool);
  const presets = project?.presets ?? [];
  const activePresetId = selectedPresets[activeTool] ?? project?.defaultPresetId ?? presets[0]?.id;

  useEffect(() => {
    if (!copiedCode) return;
    const t = window.setTimeout(() => setCopiedCode(false), 1800);
    return () => window.clearTimeout(t);
  }, [copiedCode]);

  const handleCopyCode = () => {
    const snippet = project?.codeSnippet;
    if (!snippet || !navigator.clipboard?.writeText) return;
    navigator.clipboard.writeText(snippet).then(
      () => setCopiedCode(true),
      () => {},
    );
  };

  const handleTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const currentIndex = STAGE_ORDER.indexOf(activeTool);
    let nextIndex = -1;

    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % STAGE_ORDER.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + STAGE_ORDER.length) % STAGE_ORDER.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = STAGE_ORDER.length - 1;
    }

    if (nextIndex === -1) return;
    event.preventDefault();
    const nextId = STAGE_ORDER[nextIndex];
    onSelectTool(nextId);
    tabRefs.current[nextId]?.focus();
  };

  return (
    <div className="stage-shell stage-pad" data-active-tool={activeTool}>
      <div className="showcase-tabs-wrap">
        <div
          className="showcase-tabs"
          role="tablist"
          aria-label="Choose a tool to test"
          onKeyDown={handleTabKeyDown}
        >
          {STAGE_ORDER.map((id) => {
            const item = STAGE_ITEMS[id];
            const selected = id === activeTool;
            return (
              <button
                key={id}
                ref={(el) => {
                  tabRefs.current[id] = el;
                }}
                id={`tab-${id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`panel-${id}`}
                tabIndex={selected ? 0 : -1}
                className="showcase-tab"
                onClick={() => onSelectTool(id)}
              >
                {selected && (
                  <motion.span
                    layoutId="showcase-tab-pill"
                    className="showcase-tab-pill"
                    aria-hidden
                    transition={{ duration: 0.22, ease: EASE_ARR }}
                  />
                )}
                <span className="showcase-tab-content">
                  <ProjectTile id={id} size={18} />
                  <span>{item.label}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="stage-sheet">
        <div className="stage-running-head">
          <h2 className="stage-chapter-title">
            <span className="stage-chapter-num">{project?.stageChapter ?? activeMeta.chapter}</span>
            <span className="stage-chapter-name">{activeMeta.label}</span>
          </h2>

          <TabIndicator
            items={VIEW_TABS}
            value={viewTab}
            onChange={setViewTab}
            ariaLabel="Showcase view mode"
            layoutId="stage-view-pill"
          />
        </div>

        <div className="stage-intro">
          <div className="stage-intro-main">
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={activeTool}
                className="stage-hook"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 0 }}
                transition={{ duration: 0.16, ease: EASE_ARR }}
              >
                {project?.stageHook ?? activeMeta.hook}
              </motion.p>
            </AnimatePresence>

            {presets.length > 0 && viewTab === 'model' && (
              <div className="stage-preset-bar" role="group" aria-label={`${activeMeta.label} presets`}>
                <span className="stage-preset-label">Preset</span>
                {presets.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="stage-chip stage-chip--compact"
                    aria-pressed={activePresetId === p.id}
                    onClick={() => setSelectedPresets((prev) => ({ ...prev, [activeTool]: p.id }))}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <aside className="stage-marginalia" aria-label={`${activeMeta.label} margin note`}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={activeTool}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16, ease: EASE_ARR }}
              >
                {project?.stageMarginalia ?? activeMeta.marginalia}
              </motion.p>
            </AnimatePresence>
          </aside>
        </div>

        <div className="stage-body">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${activeTool}-${viewTab}`}
              id={`panel-${activeTool}`}
              role="tabpanel"
              aria-labelledby={`tab-${activeTool}`}
              className="stage-panel-motion"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 0 }}
              transition={{ duration: 0.16, ease: EASE_ARR }}
            >
              {viewTab === 'model' ? (
                activeTool === 'localkey' ? (
                  <LocalKeyStage key={activePresetId} presetId={activePresetId} />
                ) : activeTool === 'ideavault' ? (
                  <IdeaVaultStage key={activePresetId} presetId={activePresetId} />
                ) : (
                  <VertexStage key={activePresetId} presetId={activePresetId} />
                )
              ) : viewTab === 'code' ? (
                <div className="stage-code-card">
                  <div className="stage-code-head">
                    <span className="stage-code-lang">
                      {project?.title} · {project?.codeLanguage ?? 'ts'}
                    </span>
                    <button type="button" className="stage-mini-btn" onClick={handleCopyCode}>
                      {copiedCode ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <pre className="stage-code-pre">
                    <code>{project?.codeSnippet ?? '// Source snippet unavailable'}</code>
                  </pre>
                </div>
              ) : (
                <div className="stage-notes-card">
                  <p className="stage-notes-text">{project?.notesInsight ?? project?.summary}</p>
                  <dl className="stage-notes-meta">
                    <div>
                      <dt>Runtime</dt>
                      <dd>{project?.runtime}</dd>
                    </div>
                    <div>
                      <dt>Architecture</dt>
                      <dd>{project?.architecture}</dd>
                    </div>
                  </dl>
                  {project?.noteSlug && onOpenNote && (
                    <button
                      type="button"
                      className="suite-text-link"
                      onClick={() => onOpenNote(project.noteSlug!)}
                    >
                      Read full note →
                    </button>
                  )}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <footer className="stage-action-bar">
          <span className="stage-action-context">
            {project?.runtime}
            {activePresetId ? ` · Preset: ${presets.find((p) => p.id === activePresetId)?.label ?? activePresetId}` : ''}
          </span>
          <ProjectsLink
            className="suite-btn suite-btn--primary suite-btn--sm"
            reduced={reduced}
            open={activeTool}
            preset={activePresetId}
            showArrow={false}
          >
            Open in Lab <span aria-hidden>↗</span>
          </ProjectsLink>
        </footer>
      </div>
    </div>
  );
}
