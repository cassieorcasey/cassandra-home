import { AnimatePresence, motion } from 'motion/react';
import { useRef, type CSSProperties, type KeyboardEvent } from 'react';
import { EASE_ARR } from '../../config/motion';
import { cyclePile, getSlotStyle } from '../../lib/windowPile';
import { heroProjects, projects, repoUrl, type ProjectId } from '../../tools/projects';
import { ProjectTile } from '../../tools/ProjectTile';
import { Icon } from '../ui/Icon';
import { FlutedBackdrop } from './BackgroundCanvas';
import { ProjectPreview } from './ProjectPreview';
import { ProjectsLink } from './ProjectsLink';

interface Props {
  pileOrder: readonly ProjectId[];
  activeTool: ProjectId;
  reduced: boolean;
  onSelectTool: (id: ProjectId) => void;
  onReplaceOrder: (next: ProjectId[]) => void;
}

export function InteractiveLab({ pileOrder, activeTool, reduced, onSelectTool, onReplaceOrder }: Props) {
  const windowRefs = useRef<Partial<Record<ProjectId, HTMLButtonElement | null>>>({});
  const tabRefs = useRef<Partial<Record<ProjectId, HTMLButtonElement | null>>>({});
  const activeProject = heroProjects.find((p) => p.id === activeTool) ?? heroProjects[0];

  const handlePileKeyDown = (event: KeyboardEvent<HTMLElement>, source: 'deck' | 'tabs') => {
    let dir: 1 | -1 | 0 = 0;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') dir = 1;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') dir = -1;
    if (!dir) return;

    event.preventDefault();
    const next = cyclePile(pileOrder, dir);
    onReplaceOrder(next);
    const nextActive = next[0];
    if (source === 'deck') windowRefs.current[nextActive]?.focus();
    else tabRefs.current[nextActive]?.focus();
  };

  return (
    <div className="pile-column" data-active-tool={activeTool}>
      <FlutedBackdrop activeTool={activeTool} />

      <div
        className="pile-tabs"
        role="tablist"
        aria-label="Featured projects"
        onKeyDown={(e) => handlePileKeyDown(e, 'tabs')}
      >
        {heroProjects.map((p) => {
          const selected = p.id === activeTool;
          return (
            <button
              key={p.id}
              ref={(el) => {
                tabRefs.current[p.id] = el;
              }}
              type="button"
              role="tab"
              aria-selected={selected}
              className="pile-tab"
              onClick={() => onSelectTool(p.id)}
            >
              {selected && (
                <motion.span
                  layoutId="lab-tab-pill"
                  className="pile-tab-pill"
                  aria-hidden
                  style={{ borderRadius: 999 }}
                  transition={{ duration: 0.22, ease: EASE_ARR }}
                />
              )}
              <ProjectTile id={p.id} size={18} />
              <span>{p.name}</span>
            </button>
          );
        })}
      </div>

      <div className="pile-deck" onKeyDown={(e) => handlePileKeyDown(e, 'deck')}>
        {heroProjects.map((project) => {
          const depth = pileOrder.indexOf(project.id);
          const slot = getSlotStyle(depth);
          const isActive = depth === 0;
          return (
            <button
              key={project.id}
              ref={(el) => {
                windowRefs.current[project.id] = el;
              }}
              type="button"
              className="pile-window"
              data-project={project.id}
              data-active={isActive}
              data-depth={depth}
              aria-pressed={isActive}
              aria-label={`Inspect ${project.name}: ${project.tagline}`}
              style={
                {
                  '--pile-x': slot.x,
                  '--pile-y': slot.y,
                  '--pile-rot': slot.rotate,
                  '--pile-scale': slot.scale,
                  zIndex: slot.zIndex,
                } as CSSProperties
              }
              onClick={() => onSelectTool(project.id)}
              onFocus={() => onSelectTool(project.id)}
            >
              <ProjectPreview project={project} />
            </button>
          );
        })}
      </div>

      <article className="pile-inspector" aria-live="polite" aria-labelledby={`inspector-${activeProject.id}`}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activeProject.id}
            className="pile-inspector-body"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: EASE_ARR }}
          >
            <div className="pile-inspector-head">
              <ProjectTile id={activeProject.id} size={32} />
              <div className="pile-inspector-titles">
                <p className="pile-inspector-meta">
                  {activeProject.year} · {activeProject.domain} · {activeProject.format}
                </p>
                <h2 id={`inspector-${activeProject.id}`}>{activeProject.name}</h2>
              </div>
            </div>
            <p className="pile-inspector-summary">{activeProject.summary}</p>
            <ul className="pile-inspector-chips" aria-label={`${activeProject.name} highlights`}>
              {activeProject.highlights.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
            <div className="pile-inspector-actions">
              <ProjectsLink
                className="suite-action suite-action--primary suite-action--sm"
                reduced={reduced}
                open={activeProject.id}
                showArrow={false}
              >
                <Icon name="play" size={14} />
                Run {activeProject.name}
              </ProjectsLink>
              {activeProject.demoUrl && (
                <a className="suite-action suite-action--sm" href={activeProject.demoUrl} target="_blank" rel="noopener">
                  Live demo
                  <Icon name="arrow-up-right" size={14} />
                </a>
              )}
              <a
                className="suite-action suite-action--sm suite-action--quiet"
                href={repoUrl(activeProject)}
                target="_blank"
                rel="noopener"
              >
                GitHub
                <Icon name="arrow-up-right" size={14} />
              </a>
            </div>
          </motion.div>
        </AnimatePresence>
      </article>

      <div className="pile-archive">
        <ProjectsLink className="pile-archive-link" reduced={reduced} open="projects" showArrow={false}>
          <span>Explore all projects ({projects.length})</span>
          <span className="pile-archive-arrow" aria-hidden>
            →
          </span>
        </ProjectsLink>
      </div>
    </div>
  );
}
