import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { EASE_ARR } from '../../config/motion';
import type { ProjectId } from '../../tools/projects';
import { ProjectsLink } from './ProjectsLink';

interface Props {
  activeTool: ProjectId;
  reduced: boolean;
  onSelectTool: (id: ProjectId) => void;
}

interface ShowcaseMeta {
  id: ProjectId;
  label: string;
  kicker: string;
  title: string;
  description: string;
  tags: readonly [string, string];
}

const SHOWCASE_ORDER: readonly ProjectId[] = ['localkey', 'ideavault', 'calculator'];

const SHOWCASE_ITEMS: Record<ProjectId, ShowcaseMeta> = {
  localkey: {
    id: 'localkey',
    label: 'LocalKey',
    kicker: '01 · SECURITY',
    title: 'LocalKey',
    description:
      'Generate strong passwords right on your device without sending anything online. Weak patterns are filtered out automatically before you copy.',
    tags: ['Python Web Worker', 'Zero network calls'],
  },
  ideavault: {
    id: 'ideavault',
    label: 'IdeaVault',
    kicker: '02 · NOTES',
    title: 'IdeaVault',
    description:
      'Capture scattered thoughts quickly with zero setup or logins. When you are ready, turn rough lines into clean notes and visual branches.',
    tags: ['Local-first storage', 'Markdown + mind map'],
  },
  calculator: {
    id: 'calculator',
    label: 'Calculator',
    kicker: '03 · MATH',
    title: 'Calculator',
    description:
      'Write everyday math or scientific formulas naturally and see answers immediately. Powered by a dedicated safe parser instead of risky eval shortcuts.',
    tags: ['Zero-eval parser', 'Live Deg / Rad'],
  },
};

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

  // Pastikan setiap kelompok aktif muncul minimal sekali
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

function LocalKeyWidget() {
  const [length, setLength] = useState<number>(16);
  const [seed, setSeed] = useState<number>(42);
  const [rules, setRules] = useState<Record<CharRule, boolean>>({
    upper: true,
    lower: true,
    digits: true,
    symbols: true,
  });

  const activeCount = (Object.keys(rules) as CharRule[]).filter((k) => rules[k]).length;
  const password = useMemo(() => buildSamplePassword(length, rules, seed), [length, rules, seed]);
  const strength = length >= 16 && activeCount >= 3 ? 'Strong' : length >= 12 && activeCount >= 2 ? 'Good' : 'Fair';

  const toggleRule = (key: CharRule) => {
    setRules((prev) => {
      if (prev[key] && activeCount <= 1) return prev;
      return { ...prev, [key]: !prev[key] };
    });
  };

  return (
    <div className="pad-widget" aria-label="LocalKey interactive preview">
      <div className="pad-widget-head">
        <span className="pad-widget-title">LocalKey Preview</span>
        <span className="pad-widget-badge" data-strength={strength.toLowerCase()}>
          {strength}
        </span>
      </div>

      <div className="pad-lk-output">
        <code className="pad-lk-pass">{password}</code>
        <button
          type="button"
          className="pad-mini-btn"
          onClick={() => setSeed((s) => s + 17)}
          aria-label="Generate another sample password"
        >
          Refresh
        </button>
      </div>

      <div className="pad-lk-lengths" role="group" aria-label="Password length">
        <span className="pad-field-label">Length</span>
        <div className="pad-pill-row">
          {[12, 16, 24].map((len) => (
            <button
              key={len}
              type="button"
              className="pad-chip"
              aria-pressed={length === len}
              onClick={() => setLength(len)}
            >
              {len}
            </button>
          ))}
        </div>
      </div>

      <div className="pad-lk-rules" role="group" aria-label="Character sets">
        {RULE_LABELS.map((rule) => (
          <button
            key={rule.id}
            type="button"
            className="pad-chip"
            aria-pressed={rules[rule.id]}
            onClick={() => toggleRule(rule.id)}
          >
            {rule.label}
          </button>
        ))}
      </div>

      <p className="pad-widget-foot">Validated offline · 0 network requests</p>
    </div>
  );
}

const IDEA_PRESETS = [
  { title: 'Offline Reading Notes', branches: ['Local storage', 'Clean Markdown', 'Export anytime'] },
  { title: 'Study Outline', branches: ['Core concepts', 'Practice problems', 'Summary sheet'] },
  { title: 'Decision Checklist', branches: ['Assumptions', 'Trade-offs', 'Next steps'] },
] as const;

function IdeaVaultWidget() {
  const [selectedPreset, setSelectedPreset] = useState<number>(0);
  const [draft, setDraft] = useState<string>('');
  const [customBranches, setCustomBranches] = useState<string[]>([]);

  const preset = IDEA_PRESETS[selectedPreset];
  const branches = [...preset.branches, ...customBranches].slice(-4);

  const handleAdd = (event: FormEvent) => {
    event.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned) return;
    setCustomBranches((prev) => [...prev.slice(-1), cleaned]);
    setDraft('');
  };

  return (
    <div className="pad-widget" aria-label="IdeaVault interactive preview">
      <div className="pad-widget-head">
        <span className="pad-widget-title">IdeaVault Preview</span>
        <span className="pad-widget-meta">Local notes</span>
      </div>

      <form className="pad-iv-form" onSubmit={handleAdd}>
        <label htmlFor="iv-preview-input" className="sr-only">
          Add a quick branch note
        </label>
        <input
          id="iv-preview-input"
          type="text"
          className="pad-iv-input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Type a quick thought and press Enter…"
          maxLength={42}
        />
        <button type="submit" className="pad-mini-btn">
          Add
        </button>
      </form>

      <div className="pad-pill-row" role="group" aria-label="Sample note topics">
        {IDEA_PRESETS.map((item, idx) => (
          <button
            key={item.title}
            type="button"
            className="pad-chip"
            aria-pressed={selectedPreset === idx}
            onClick={() => {
              setSelectedPreset(idx);
              setCustomBranches([]);
            }}
          >
            {item.title.split(' ')[0]}
          </button>
        ))}
      </div>

      <div className="pad-iv-tree">
        <span className="pad-iv-root">{preset.title}</span>
        <ul className="pad-iv-branches">
          {branches.map((branch) => (
            <li key={branch}>{branch}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

interface CalcSample {
  expr: string;
  deg: string;
  rad: string;
}

const CALC_SAMPLES: readonly CalcSample[] = [
  { expr: '2sin(30) + √16', deg: '5', rad: '2.0239' },
  { expr: 'cos(60) + 1/2', deg: '1', rad: '−0.4524' },
  { expr: 'log(100) × 4', deg: '8', rad: '8' },
  { expr: 'π × 3²', deg: '28.2743', rad: '28.2743' },
];

function CalculatorWidget() {
  const [angle, setAngle] = useState<'deg' | 'rad'>('deg');
  const [sampleIndex, setSampleIndex] = useState<number>(0);
  const current = CALC_SAMPLES[sampleIndex];

  return (
    <div className="pad-widget" aria-label="Calculator interactive preview">
      <div className="pad-widget-head">
        <span className="pad-widget-title">Calculator Preview</span>
        <button
          type="button"
          className="pad-chip"
          aria-pressed={angle === 'rad'}
          onClick={() => setAngle((prev) => (prev === 'deg' ? 'rad' : 'deg'))}
          aria-label={`Switch angle mode, currently ${angle.toUpperCase()}`}
        >
          {angle.toUpperCase()}
        </button>
      </div>

      <div className="pad-calc-screen" aria-live="polite">
        <span className="pad-calc-expr">{current.expr}</span>
        <strong className="pad-calc-res">{angle === 'deg' ? current.deg : current.rad}</strong>
      </div>

      <div className="pad-calc-grid" role="group" aria-label="Sample expressions">
        {CALC_SAMPLES.map((sample, idx) => (
          <button
            key={sample.expr}
            type="button"
            className="pad-calc-key"
            aria-pressed={sampleIndex === idx}
            onClick={() => setSampleIndex(idx)}
          >
            {sample.expr}
          </button>
        ))}
      </div>

      <p className="pad-widget-foot">Custom AST parser · Instant updates</p>
    </div>
  );
}

export function InteractiveLab({ activeTool, reduced, onSelectTool }: Props) {
  const tabRefs = useRef<Partial<Record<ProjectId, HTMLButtonElement | null>>>({});
  const activeMeta = SHOWCASE_ITEMS[activeTool];

  const handleTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const currentIndex = SHOWCASE_ORDER.indexOf(activeTool);
    let nextIndex = -1;

    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % SHOWCASE_ORDER.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + SHOWCASE_ORDER.length) % SHOWCASE_ORDER.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = SHOWCASE_ORDER.length - 1;
    }

    if (nextIndex === -1) return;
    event.preventDefault();
    const nextId = SHOWCASE_ORDER[nextIndex];
    onSelectTool(nextId);
    tabRefs.current[nextId]?.focus();
  };

  return (
    <div className="showcase" data-active-tool={activeTool}>
      <div className="showcase-tabs-wrap">
        <div
          className="showcase-tabs"
          role="tablist"
          aria-label="Choose a tool to preview"
          onKeyDown={handleTabKeyDown}
        >
          {SHOWCASE_ORDER.map((id) => {
            const item = SHOWCASE_ITEMS[id];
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
                <span className="showcase-tab-label">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="showcase-frame">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activeTool}
            id={`panel-${activeTool}`}
            role="tabpanel"
            aria-labelledby={`tab-${activeTool}`}
            className="showcase-split"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 0 }}
            transition={{ duration: 0.16, ease: EASE_ARR }}
          >
            <div className="showcase-copy">
              <p className="showcase-kicker">{activeMeta.kicker}</p>
              <h2 className="showcase-title">{activeMeta.title}</h2>
              <p className="showcase-desc">{activeMeta.description}</p>
              <ul className="showcase-tags" aria-label={`${activeMeta.title} technical highlights`}>
                {activeMeta.tags.map((tag) => (
                  <li key={tag}>{tag}</li>
                ))}
              </ul>
              <div className="showcase-cta">
                <ProjectsLink
                  className="suite-btn suite-btn--primary"
                  reduced={reduced}
                  open={activeTool}
                  showArrow={false}
                >
                  Run in Workspace <span aria-hidden>→</span>
                </ProjectsLink>
              </div>
            </div>

            <div className="showcase-pad">
              {activeTool === 'localkey' ? (
                <LocalKeyWidget />
              ) : activeTool === 'ideavault' ? (
                <IdeaVaultWidget />
              ) : (
                <CalculatorWidget />
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
