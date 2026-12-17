import { DOSSIER_PROFILE } from '../../lib/dossier';

interface Props {
  isDossierOpen: boolean;
  onOpenDossier: (trigger: HTMLButtonElement | null) => void;
  onExploreTools: () => void;
}

export function HeroDossier({ isDossierOpen, onOpenDossier, onExploreTools }: Props) {
  return (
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
            onClick={(event) => onOpenDossier(event.currentTarget)}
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
            Try a tool
          </button>
          <button
            type="button"
            className="suite-text-link"
            aria-expanded={isDossierOpen}
            aria-controls="dossier-drawer"
            aria-haspopup="dialog"
            onClick={(event) => onOpenDossier(event.currentTarget)}
          >
            About Cassandra
          </button>
        </div>
      </div>

      <aside className="hero-marginalia" aria-label="Notebook margin note">
        <p>Working notebook of small local utilities. Everything computes directly inside this browser tab.</p>
      </aside>
    </div>
  );
}
