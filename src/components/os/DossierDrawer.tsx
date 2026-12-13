import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { DOSSIER_PROFILE, DOSSIER_SPECS } from '../../lib/dossier';
import { projects, type ProjectId } from '../../tools/projects';
import { ProjectTile } from '../../tools/ProjectTile';
import { Icon } from '../ui/Icon';
import { ProjectsLink } from './ProjectsLink';

interface Props {
  open: boolean;
  activeTool: ProjectId;
  reduced: boolean;
  onSelectTool: (id: ProjectId) => void;
  onClose: () => void;
}

export function DossierDrawer({ open, activeTool, reduced, onSelectTool, onClose }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="dossier-overlay" lang="en">
      <div className="dossier-scrim" onClick={onClose} aria-hidden />
      <aside
        id="dossier-drawer"
        className="dossier-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dossier-drawer-title"
      >
        <header className="dossier-drawer-head">
          <div>
            <p className="hero-eyebrow hero-eyebrow--static">
              <span className="eyebrow-name">{DOSSIER_PROFILE.eyebrowName}</span>
              <span className="eyebrow-slash" aria-hidden>
                /
              </span>
              <span className="eyebrow-note">{DOSSIER_PROFILE.eyebrowNote}</span>
            </p>
            <h2 id="dossier-drawer-title">{DOSSIER_PROFILE.name}</h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            className="dossier-close"
            onClick={onClose}
            aria-label="Tutup panel About dan Dossier"
          >
            <Icon name="close" size={16} />
          </button>
        </header>

        <p className="dossier-drawer-bio">{DOSSIER_PROFILE.bio}</p>

        <section className="dossier-drawer-section" aria-labelledby="dossier-areas-title">
          <h3 id="dossier-areas-title">Focus Areas</h3>
          <ul className="dossier-areas">
            {DOSSIER_PROFILE.focusAreas.map((area) => (
              <li key={area}>{area}</li>
            ))}
          </ul>
        </section>

        <section className="dossier-drawer-section" aria-labelledby="dossier-stack-title">
          <h3 id="dossier-stack-title">Technical Notes</h3>
          <dl className="dossier-stack">
            {DOSSIER_PROFILE.stackNotes.map((row) => (
              <div key={row.label} className="dossier-stack-row">
                <dt>{row.label}</dt>
                <dd>{row.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="dossier-drawer-section" aria-labelledby="dossier-tools-title">
          <h3 id="dossier-tools-title">Live Lab Tools</h3>
          <div className="dossier-tool-links">
            {DOSSIER_SPECS.map((spec) => {
              const p = projects.find((item) => item.id === spec.toolId);
              if (!p) return null;
              return (
                <button
                  key={spec.id}
                  type="button"
                  className="dossier-tool-btn"
                  aria-pressed={activeTool === spec.toolId}
                  onClick={() => {
                    onSelectTool(spec.toolId);
                    onClose();
                  }}
                >
                  <ProjectTile id={p.id} size={28} />
                  <span className="dossier-tool-copy">
                    <strong>{p.name}</strong>
                    <span>{spec.value}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <div className="dossier-drawer-foot">
          <ProjectsLink className="suite-action suite-action--primary suite-action--sm" reduced={reduced}>
            Open Full Workspace
          </ProjectsLink>
          <button type="button" className="suite-action suite-action--sm suite-action--quiet" onClick={onClose}>
            Close
          </button>
        </div>
      </aside>
    </div>,
    document.body,
  );
}
