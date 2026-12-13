import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { contourRingDelay } from '../../lib/homeMotion';
import { bringToFront, cyclePile, DEFAULT_PILE_ORDER, getSlotStyle } from '../../lib/windowPile';
import { projects, repoUrl, type ProjectId } from '../../tools/projects';
import { ProjectTile } from '../../tools/ProjectTile';
import { Icon } from '../ui/Icon';
import { ProjectPreview } from './ProjectPreview';
import { ProjectsLink } from './ProjectsLink';

interface Props {
  reduced: boolean;
}

const CONTACT_EMAIL = 'sheishirorakki@gmail.com';
const GITHUB_URL = 'https://github.com/cassieorcasey';
const CONTOUR_RINGS = [0, 1, 2, 3, 4] as const;

export function SuiteHome({ reduced }: Props) {
  const [pileOrder, setPileOrder] = useState<ProjectId[]>([...DEFAULT_PILE_ORDER]);
  const [copied, setCopied] = useState(false);
  const windowRefs = useRef<Partial<Record<ProjectId, HTMLButtonElement | null>>>({});
  const tabRefs = useRef<Partial<Record<ProjectId, HTMLButtonElement | null>>>({});

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(t);
  }, [copied]);

  const activeId = pileOrder[0];
  const activeProject = projects.find((p) => p.id === activeId) ?? projects[0];

  const promote = (id: ProjectId) => {
    setPileOrder((prev) => bringToFront(prev, id));
  };

  const handlePileKeyDown = (event: KeyboardEvent<HTMLElement>, source: 'deck' | 'tabs') => {
    let dir: 1 | -1 | 0 = 0;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') dir = 1;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') dir = -1;
    if (!dir) return;

    event.preventDefault();
    const next = cyclePile(pileOrder, dir);
    setPileOrder(next);
    const nextActive = next[0];
    if (source === 'deck') windowRefs.current[nextActive]?.focus();
    else tabRefs.current[nextActive]?.focus();
  };

  const copyEmail = () => {
    const clip = navigator.clipboard;
    if (clip?.writeText) {
      clip.writeText(CONTACT_EMAIL).then(
        () => setCopied(true),
        () => {
          window.location.href = `mailto:${CONTACT_EMAIL}`;
        },
      );
      return;
    }
    window.location.href = `mailto:${CONTACT_EMAIL}`;
  };

  return (
    <div className="suite-home" lang="en">
      <div className="suite-contours" aria-hidden>
        {CONTOUR_RINGS.map((ring) => (
          <i key={ring} style={{ '--ring-delay': `${contourRingDelay(ring, CONTOUR_RINGS.length)}ms` } as CSSProperties} />
        ))}
      </div>

      <section className="suite-wrap suite-stage" aria-labelledby="suite-title">
        <div className="suite-hero-copy">
          <p className="suite-eyebrow">Cassandra Su Karpathy</p>
          <h1 id="suite-title">
            <span className="suite-h1-mask">
              <span className="suite-h1-line">Browser-native tools,</span>
            </span>
            <span className="suite-h1-mask">
              <span className="suite-h1-line suite-title-accent">built to run locally.</span>
            </span>
          </h1>
          <p className="suite-lead">
            Local-first Python &amp; TypeScript utilities running directly in your browser — fast, private, and calm to use.
          </p>
          <div className="suite-actions">
            <button type="button" className="suite-action suite-action--primary" onClick={copyEmail}>
              <Icon name={copied ? 'check' : 'copy'} size={15} />
              {copied ? 'Copied!' : 'Copy email'}
            </button>
            <a className="suite-action" href={GITHUB_URL} target="_blank" rel="noopener">
              GitHub
              <Icon name="arrow-up-right" size={15} />
            </a>
            <ProjectsLink className="suite-action suite-action--quiet" reduced={reduced}>
              Open Workspace
            </ProjectsLink>
          </div>
          <span className="sr-only" aria-live="polite">
            {copied ? `Email ${CONTACT_EMAIL} copied to clipboard.` : ''}
          </span>
        </div>

        <div className="pile-column">
          <div
            className="pile-tabs"
            role="tablist"
            aria-label="Featured projects"
            onKeyDown={(e) => handlePileKeyDown(e, 'tabs')}
          >
            {projects.map((p) => (
              <button
                key={p.id}
                ref={(el) => {
                  tabRefs.current[p.id] = el;
                }}
                type="button"
                role="tab"
                aria-selected={p.id === activeId}
                className="pile-tab"
                onClick={() => promote(p.id)}
              >
                <ProjectTile id={p.id} size={18} />
                <span>{p.name}</span>
              </button>
            ))}
          </div>

          <div className="pile-deck" onKeyDown={(e) => handlePileKeyDown(e, 'deck')}>
            {projects.map((project) => {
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
                  onClick={() => promote(project.id)}
                  onFocus={() => promote(project.id)}
                >
                  <ProjectPreview project={project} />
                </button>
              );
            })}
          </div>

          <article className="pile-inspector" aria-live="polite" aria-labelledby={`inspector-${activeProject.id}`}>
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
              <a className="suite-action suite-action--sm suite-action--quiet" href={repoUrl(activeProject)} target="_blank" rel="noopener">
                GitHub
                <Icon name="arrow-up-right" size={14} />
              </a>
            </div>
          </article>
        </div>
      </section>

      <div className="suite-wrap">
        <footer className="suite-footer">
          <div className="suite-footer-id">
            <strong>Cassandra Su Karpathy</strong>
            <span>Made to grow, one tool at a time.</span>
          </div>
          <div className="suite-footer-links">
            <button type="button" className="suite-footer-btn" onClick={copyEmail}>
              {copied ? 'Copied email' : CONTACT_EMAIL}
            </button>
            <a href={GITHUB_URL} target="_blank" rel="noopener">
              GitHub
            </a>
            <ProjectsLink className="suite-footer-link" reduced={reduced} showArrow={false}>
              Projects Workspace
            </ProjectsLink>
          </div>
        </footer>
      </div>
    </div>
  );
}
