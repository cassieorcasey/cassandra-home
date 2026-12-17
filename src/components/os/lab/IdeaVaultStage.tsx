import { useState, type FormEvent } from 'react';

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

export function IdeaVaultStage({ presetId }: { presetId?: string }) {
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
