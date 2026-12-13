import { DOSSIER_PROFILE } from '../../lib/dossier';

interface Props {
  isDossierOpen: boolean;
  onOpenDossier: (trigger: HTMLButtonElement | null) => void;
  onExploreTools: () => void;
}

export function HeroDossier({ isDossierOpen, onOpenDossier, onExploreTools }: Props) {
  return (
    <div className="suite-hero-copy">
      <button
        type="button"
        className="hero-eyebrow"
        aria-expanded={isDossierOpen}
        aria-controls="dossier-drawer"
        aria-haspopup="dialog"
        aria-label="Open Cassandra Su Karpathy Applied Science Dossier"
        onClick={(event) => onOpenDossier(event.currentTarget)}
      >
        <span className="eyebrow-name">{DOSSIER_PROFILE.eyebrowName}</span>
        <span className="eyebrow-slash" aria-hidden>
          /
        </span>
        <span className="eyebrow-note">{DOSSIER_PROFILE.eyebrowNote} ↗</span>
      </button>

      <h1 id="suite-title" className="suite-h1">
        Applied math &amp; logic, built to run locally.
      </h1>

      <p className="suite-lead">
        A quiet suite of browser tools born from math and applied science notes. Everything runs fast and privately on
        your device, with no accounts or servers.
      </p>

      <div className="suite-actions">
        <button type="button" className="suite-btn suite-btn--primary" onClick={onExploreTools}>
          Explore Tools <span aria-hidden>↓</span>
        </button>
        <button
          type="button"
          className="suite-btn suite-btn--secondary"
          aria-expanded={isDossierOpen}
          aria-controls="dossier-drawer"
          aria-haspopup="dialog"
          onClick={(event) => onOpenDossier(event.currentTarget)}
        >
          About / Dossier
        </button>
      </div>
    </div>
  );
}
