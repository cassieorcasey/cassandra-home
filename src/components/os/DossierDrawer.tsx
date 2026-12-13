import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { EASE_ARR } from '../../config/motion';
import { DOSSIER_PROFILE } from '../../lib/dossier';
import { ProjectTile } from '../../tools/ProjectTile';
import { Icon } from '../ui/Icon';
import type { StageToolId } from './InteractiveLab';
import { ProjectsLink } from './ProjectsLink';

interface Props {
  open: boolean;
  activeTool: StageToolId;
  reduced: boolean;
  onSelectTool: (id: StageToolId) => void;
  onClose: () => void;
}

const FEATURED_TOOLS: readonly { id: StageToolId; name: string; subtitle: string }[] = [
  { id: 'localkey', name: 'LocalKey', subtitle: 'Security & Offline Crypto' },
  { id: 'ideavault', name: 'IdeaVault', subtitle: 'Local-First Knowledge & Notes' },
  { id: 'vertex', name: 'Vertex', subtitle: 'Pricing & Overbooking Risk Model' },
];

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

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div key="dossier-overlay" className="dossier-overlay" lang="en">
          <motion.div
            className="dossier-scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            onClick={onClose}
            aria-hidden
          />
          <motion.aside
            id="dossier-drawer"
            className="dossier-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dossier-drawer-title"
            initial={{ opacity: 0, scale: 0.98, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 10 }}
            transition={{ duration: 0.22, ease: EASE_ARR }}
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
                aria-label="Close About and Dossier panel"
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
              <h3 id="dossier-tools-title">Featured Tools</h3>
              <div className="dossier-tool-links">
                {FEATURED_TOOLS.map((tool) => (
                  <button
                    key={tool.id}
                    type="button"
                    className="dossier-tool-btn"
                    aria-pressed={activeTool === tool.id}
                    onClick={() => {
                      onSelectTool(tool.id);
                      onClose();
                    }}
                  >
                    <ProjectTile id={tool.id} size={28} />
                    <span className="dossier-tool-copy">
                      <strong>{tool.name}</strong>
                      <span>{tool.subtitle}</span>
                    </span>
                  </button>
                ))}
              </div>
            </section>

            <div className="dossier-drawer-foot">
              <ProjectsLink className="suite-btn suite-btn--primary suite-btn--sm" reduced={reduced} showArrow={false}>
                Open Full Workspace <span aria-hidden>→</span>
              </ProjectsLink>
              <button type="button" className="suite-btn suite-btn--secondary suite-btn--sm" onClick={onClose}>
                Close
              </button>
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
