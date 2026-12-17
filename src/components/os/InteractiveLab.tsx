import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { getProjectById } from '../../config/catalog';
import { EASE_ARR } from '../../config/motion';
import { ProjectTile } from '../../tools/ProjectTile';
import { TabIndicator } from '../ui/TabIndicator';
import { ProjectsLink } from './ProjectsLink';
import { IdeaVaultStage } from './lab/IdeaVaultStage';
import { LocalKeyStage } from './lab/LocalKeyStage';
import { VertexStage } from './lab/VertexStage';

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
