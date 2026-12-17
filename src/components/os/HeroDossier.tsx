import { CURRENTLY_BUILDING } from '../../config/catalog';
import { DOSSIER_PROFILE } from '../../lib/dossier';
import { ProjectsLink } from './ProjectsLink';

interface Props {
  isDossierOpen: boolean;
  reduced: boolean;
  onOpenAbout: (trigger: HTMLButtonElement | null) => void;
  onExploreTools: () => void;
}

export function HeroDossier({ isDossierOpen, reduced, onOpenAbout, onExploreTools }: Props) {
  return (
    <div className="hero-book-wrap">
      <div className="hero-book-grid">
        <div className="suite-hero-copy">
          <p className="hero-byline">
            <span className="byline-name">{DOSSIER_PROFILE.name}</span>
            <span className="byline-dot" aria-hidden>
              ·
            </span>
            <button
              type="button"
              className="byline-role"
              aria-expanded={isDossierOpen}
              aria-controls="dossier-drawer"
              aria-haspopup="dialog"
              aria-label="About Cassandra Su Karpathy, applied science student"
              onClick={(event) => onOpenAbout(event.currentTarget)}
            >
              {DOSSIER_PROFILE.role}
            </button>
          </p>

          <h1 id="suite-title" className="suite-h1">
            Notes turned into small tools.
          </h1>

          <p className="suite-lead">
            I study applied science and turn the useful parts of my notes into small browser apps. Nothing leaves your
            device, and there is no account to make.
          </p>

          <div className="suite-actions">
            <button type="button" className="suite-btn suite-btn--primary" onClick={onExploreTools}>
              Explore Stage
            </button>
            <ProjectsLink className="suite-btn suite-btn--secondary" reduced={reduced} showArrow={false}>
              Open Lab <span aria-hidden>↗</span>
            </ProjectsLink>
            <button
              type="button"
              className="suite-text-link"
              aria-expanded={isDossierOpen}
              aria-controls="dossier-drawer"
              aria-haspopup="dialog"
              onClick={(event) => onOpenAbout(event.currentTarget)}
            >
              About Cassandra
            </button>
          </div>
        </div>

        <aside className="hero-marginalia" aria-label="Currently building">
          <p className="hero-marginalia-label">Currently Building</p>
          <ul className="hero-building-list">
            {CURRENTLY_BUILDING.slice(0, 2).map((item) => (
              <li key={item.id} className="hero-building-item">
                <ProjectsLink
                  className="hero-building-link"
                  reduced={reduced}
                  open={item.projectId}
                  preset={item.presetId}
                  showArrow={false}
                >
                  <strong className="hero-building-title">{item.title}</strong>
                  <span className="hero-building-status">{item.status}</span>
                </ProjectsLink>
              </li>
            ))}
          </ul>
        </aside>
      </div>

      {/* Maksimal satu garis aksen SVG tipis 1px di dasar band hero */}
      <svg className="hero-rule-svg" viewBox="0 0 960 2" preserveAspectRatio="none" aria-hidden focusable="false">
        <line x1="0" y1="1" x2="960" y2="1" stroke="var(--paper-border-strong)" strokeWidth="1" />
      </svg>
    </div>
  );
}
