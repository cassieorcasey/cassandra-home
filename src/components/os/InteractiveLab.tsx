import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { EASE_ARR } from '../../config/motion';
import type { ProjectId } from '../../tools/projects';
import { ProjectTile } from '../../tools/ProjectTile';
import { ProjectsLink } from './ProjectsLink';

interface Props {
  activeTool: ProjectId;
  reduced: boolean;
  onSelectTool: (id: ProjectId) => void;
}

interface StageMeta {
  id: ProjectId;
  label: string;
  kicker: string;
  hook: string;
  sessionTitle: string;
  statusBadge: string;
}

const STAGE_ORDER: readonly ProjectId[] = ['localkey', 'ideavault', 'calculator'];

const STAGE_ITEMS: Record<ProjectId, StageMeta> = {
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
  calculator: {
    id: 'calculator',
    label: 'Calculator',
    kicker: '03 · MATH',
    hook: 'Evaluate scientific expressions safely with live results on a running tape.',
    sessionTitle: 'calculator · ast engine',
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

/* ============ Calculator Two-Way Stage ============ */

interface CalcFormula {
  id: string;
  expr: string;
  deg: string;
  rad: string;
}

interface TapeEntry {
  id: number;
  expr: string;
  angle: 'DEG' | 'RAD';
  result: string;
}

const CALC_FORMULAS: readonly CalcFormula[] = [
  { id: 'f1', expr: '2sin(30) + √16', deg: '5', rad: '2.0239' },
  { id: 'f2', expr: 'cos(60) + 1/2', deg: '1', rad: '−0.4524' },
  { id: 'f3', expr: 'log(100) × 4', deg: '8', rad: '8' },
  { id: 'f4', expr: 'π × 3²', deg: '28.2743', rad: '28.2743' },
  { id: 'f5', expr: 'tan(45) + 2³', deg: '9', rad: '9.6198' },
  { id: 'f6', expr: '√144 ÷ 3', deg: '4', rad: '4' },
];

function CalculatorStage() {
  const [angle, setAngle] = useState<'deg' | 'rad'>('deg');
  const [activeId, setActiveId] = useState<string>(CALC_FORMULAS[0].id);
  const [nextId, setNextId] = useState<number>(2);
  const [tape, setTape] = useState<TapeEntry[]>([
    { id: 1, expr: CALC_FORMULAS[0].expr, angle: 'DEG', result: CALC_FORMULAS[0].deg },
  ]);

  const runFormula = (formula: CalcFormula, mode: 'deg' | 'rad' = angle) => {
    const result = mode === 'deg' ? formula.deg : formula.rad;
    const entry: TapeEntry = {
      id: nextId,
      expr: formula.expr,
      angle: mode === 'deg' ? 'DEG' : 'RAD',
      result,
    };
    setActiveId(formula.id);
    setNextId((n) => n + 1);
    setTape((prev) => [entry, ...prev].slice(0, 5));
  };

  const switchAngle = (nextAngle: 'deg' | 'rad') => {
    if (nextAngle === angle) return;
    setAngle(nextAngle);
    const current = CALC_FORMULAS.find((f) => f.id === activeId) ?? CALC_FORMULAS[0];
    runFormula(current, nextAngle);
  };

  return (
    <div className="stage-split">
      <div className="stage-panel-controls" aria-label="Calculator formula deck">
        <div className="stage-panel-head">
          <span className="stage-panel-label">Expressions</span>
          <div className="stage-angle-toggle" role="group" aria-label="Angle mode">
            <button
              type="button"
              className="stage-chip stage-chip--compact"
              aria-pressed={angle === 'deg'}
              onClick={() => switchAngle('deg')}
            >
              DEG
            </button>
            <button
              type="button"
              className="stage-chip stage-chip--compact"
              aria-pressed={angle === 'rad'}
              onClick={() => switchAngle('rad')}
            >
              RAD
            </button>
          </div>
        </div>

        <p className="stage-calc-hint">Press any formula to evaluate and log a new line on the tape.</p>

        <div className="stage-calc-grid" role="group" aria-label="Scientific formulas">
          {CALC_FORMULAS.map((formula) => (
            <button
              key={formula.id}
              type="button"
              className="stage-calc-key"
              aria-pressed={activeId === formula.id}
              onClick={() => runFormula(formula)}
            >
              {formula.expr}
            </button>
          ))}
        </div>
      </div>

      <div className="stage-panel-proof" aria-label="Evaluation tape">
        <div className="proof-card">
          <div className="proof-head">
            <span className="proof-title">Evaluation Tape</span>
            <button
              type="button"
              className="stage-tape-clear"
              onClick={() => setTape([])}
              disabled={tape.length === 0}
            >
              Clear
            </button>
          </div>

          {tape.length === 0 ? (
            <p className="tape-empty">Press any expression on the left to print a live result.</p>
          ) : (
            <ol className="tape-list" aria-live="polite">
              {tape.map((item, idx) => (
                <li key={item.id} className="tape-row" data-latest={idx === 0}>
                  <span className="tape-expr">
                    <span className="tape-mode">{item.angle}</span>
                    <span>{item.expr}</span>
                  </span>
                  <strong className="tape-res">= {item.result}</strong>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============ Stage-First Showcase Container ============ */

export function InteractiveLab({ activeTool, reduced, onSelectTool }: Props) {
  const tabRefs = useRef<Partial<Record<ProjectId, HTMLButtonElement | null>>>({});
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
                <CalculatorStage />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
