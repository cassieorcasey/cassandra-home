import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { EASE_ARR } from '../../config/motion';
import { ProjectTile } from '../../tools/ProjectTile';
import { ProjectsLink } from './ProjectsLink';

export type StageToolId = 'localkey' | 'ideavault' | 'vertex';

interface Props {
  activeTool: StageToolId;
  reduced: boolean;
  onSelectTool: (id: StageToolId) => void;
}

interface StageMeta {
  id: StageToolId;
  label: string;
  kicker: string;
  hook: string;
  sessionTitle: string;
  statusBadge: string;
}

const STAGE_ORDER: readonly StageToolId[] = ['localkey', 'ideavault', 'vertex'];

const STAGE_ITEMS: Record<StageToolId, StageMeta> = {
  localkey: {
    id: 'localkey',
    label: 'LocalKey',
    kicker: '01 · SECURITY',
    hook: 'Generate strong passwords locally and inspect their strength before copying.',
    sessionTitle: 'localkey · offline session',
    statusBadge: '0 network calls',
  },
  ideavault: {
    id: 'ideavault',
    label: 'IdeaVault',
    kicker: '02 · NOTES',
    hook: 'Jot down quick thoughts and watch them branch into structured note cards.',
    sessionTitle: 'ideavault · local workspace',
    statusBadge: '0 network calls',
  },
  vertex: {
    id: 'vertex',
    label: 'Vertex',
    kicker: '03 · MODELING',
    hook: 'Explore ticket pricing and overbooking risk along a live quadratic profit curve.',
    sessionTitle: 'vertex · pricing model',
    statusBadge: '0 network calls',
  },
};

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

function LocalKeyStage() {
  const [length, setLength] = useState<number>(16);
  const [seed, setSeed] = useState<number>(42);
  const [rules, setRules] = useState<Record<CharRule, boolean>>({
    upper: true,
    lower: true,
    digits: true,
    symbols: true,
  });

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
    <div className="stage-split">
      <div className="stage-panel-controls" aria-label="LocalKey controls">
        <div className="stage-panel-head">
          <span className="stage-panel-label">Controls</span>
          <span className="stage-panel-hint">Adjust length or character sets</span>
        </div>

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
        <div className="proof-card">
          <div className="proof-head">
            <span className="proof-title">Pattern &amp; Entropy Audit</span>
            <span className="proof-badge" data-level={strengthLabel.toLowerCase()}>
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

function IdeaVaultStage() {
  const [presetIndex, setPresetIndex] = useState<number>(0);
  const [nodes, setNodes] = useState<string[]>([...IDEA_PRESETS[0].nodes]);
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
          <span className="stage-panel-label">Quick Capture</span>
          <span className="stage-panel-hint">Pick a preset or add a note</span>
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
        <div className="proof-card">
          <div className="proof-head">
            <span className="proof-title">Connected Idea Nodes</span>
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

function VertexStage() {
  const [price, setPrice] = useState<number>(107);
  const [quota, setQuota] = useState<number>(112);
  const [mode, setMode] = useState<'base' | 'stress'>('base');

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

  return (
    <div className="stage-split">
      <div className="stage-panel-controls" aria-label="Vertex pricing controls">
        <div className="stage-panel-head">
          <span className="stage-panel-label">Pricing &amp; Quota</span>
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
              Ticket Price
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
              Booking Quota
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

        <p className="stage-calc-hint">
          Slide price or booking quota to inspect expected profit and overbooking risk against a 5% threshold.
        </p>
      </div>

      <div className="stage-panel-proof" aria-label="Vertex profit curve and risk metrics">
        <div className="proof-card">
          <div className="proof-head">
            <span className="proof-title">Profit &amp; Risk Curve</span>
            <span className="proof-badge" data-level={current.feasible ? 'strong' : 'warn'}>
              {current.feasible ? 'Feasible' : 'Risk > 5%'}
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
              <span className="vertex-kpi-k">Fill</span>
              <strong className="vertex-kpi-v">
                {current.expectedFill}/{VERTEX_CAPACITY}
              </strong>
            </div>
            <div className="vertex-kpi-box">
              <span className="vertex-kpi-k">Risk</span>
              <strong className="vertex-kpi-v">{(current.overflowProb * 100).toFixed(1)}%</strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============ Stage-First Showcase Container ============ */

export function InteractiveLab({ activeTool, reduced, onSelectTool }: Props) {
  const tabRefs = useRef<Partial<Record<StageToolId, HTMLButtonElement | null>>>({});
  const activeMeta = STAGE_ITEMS[activeTool];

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
    <div className="stage-shell" data-active-tool={activeTool}>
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
                  <ProjectTile id={id} size={20} />
                  <span>{item.label}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="stage-header">
        <div className="stage-header-copy">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeTool}
              className="stage-header-meta"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 0 }}
              transition={{ duration: 0.16, ease: EASE_ARR }}
            >
              <span className="stage-kicker">{activeMeta.kicker}</span>
              <p className="stage-hook">{activeMeta.hook}</p>
            </motion.div>
          </AnimatePresence>
        </div>

        <ProjectsLink
          className="suite-btn suite-btn--primary stage-run-btn"
          reduced={reduced}
          open={activeTool}
          showArrow={false}
        >
          Run in Workspace <span aria-hidden>→</span>
        </ProjectsLink>
      </div>

      <div className="stage-frame">
        <div className="stage-chrome" aria-hidden>
          <span className="stage-dots">
            <i />
            <i />
            <i />
          </span>
          <span className="stage-session-title">{activeMeta.sessionTitle}</span>
          <span className="stage-status-badge">{activeMeta.statusBadge}</span>
        </div>

        <div className="stage-body">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeTool}
              id={`panel-${activeTool}`}
              role="tabpanel"
              aria-labelledby={`tab-${activeTool}`}
              className="stage-panel-motion"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 0 }}
              transition={{ duration: 0.16, ease: EASE_ARR }}
            >
              {activeTool === 'localkey' ? (
                <LocalKeyStage />
              ) : activeTool === 'ideavault' ? (
                <IdeaVaultStage />
              ) : (
                <VertexStage />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
