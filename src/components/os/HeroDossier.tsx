import { motion } from 'motion/react';
import { EASE_ARR } from '../../config/motion';
import { DOSSIER_PROFILE, DOSSIER_SPECS } from '../../lib/dossier';
import { heroProjects, type ProjectId } from '../../tools/projects';
import { Icon } from '../ui/Icon';

interface Props {
  activeTool: ProjectId;
  copied: boolean;
  contactEmail: string;
  githubUrl: string;
  isDossierOpen: boolean;
  onSelectTool: (id: ProjectId) => void;
  onCopyEmail: () => void;
  onOpenDossier: (trigger: HTMLButtonElement | null) => void;
}

const nameOf = (id: ProjectId) => heroProjects.find((p) => p.id === id)?.name ?? id;

export function HeroDossier({
  activeTool,
  copied,
  contactEmail,
  githubUrl,
  isDossierOpen,
  onSelectTool,
  onCopyEmail,
  onOpenDossier,
}: Props) {
  return (
    <div className="suite-hero-copy">
      <button
        type="button"
        className="hero-eyebrow"
        aria-expanded={isDossierOpen}
        aria-controls="dossier-drawer"
        aria-haspopup="dialog"
        aria-label="Buka Dossier Applied Science Cassandra Su Karpathy"
        onClick={(event) => onOpenDossier(event.currentTarget)}
      >
        <span className="eyebrow-name">{DOSSIER_PROFILE.eyebrowName}</span>
        <span className="eyebrow-slash" aria-hidden>
          /
        </span>
        <span className="eyebrow-note">{DOSSIER_PROFILE.eyebrowNote} ↗</span>
      </button>

      <h1 id="suite-title">
        <span className="suite-h1-mask">
          <span className="suite-h1-line">Applied math &amp; logic,</span>
        </span>
        <span className="suite-h1-mask">
          <span className="suite-h1-line suite-title-accent">built to run locally.</span>
        </span>
      </h1>

      <p className="suite-lead">{DOSSIER_PROFILE.lead}</p>

      <div className="dossier-strip" role="group" aria-label="Spesifikasi teknis dan fokus proyek">
        {DOSSIER_SPECS.map((spec) => {
          const active = activeTool === spec.toolId;
          const targetName = nameOf(spec.toolId);
          return (
            <button
              key={spec.id}
              type="button"
              className="dossier-row"
              data-tool={spec.toolId}
              aria-pressed={active}
              onClick={() => onSelectTool(spec.toolId)}
            >
              {active && (
                <motion.span
                  layoutId="dossier-pill"
                  className="dossier-active-pill"
                  aria-hidden
                  style={{ borderRadius: 14 }}
                  transition={{ duration: 0.22, ease: EASE_ARR }}
                />
              )}
              <span className="dossier-label">{spec.label}</span>
              <span className="dossier-sep" aria-hidden>
                |
              </span>
              <span className="dossier-value">{spec.value}</span>
              <span className="dossier-target">{targetName}</span>
            </button>
          );
        })}
      </div>

      <div className="suite-actions">
        <button type="button" className="suite-action suite-action--primary" onClick={onCopyEmail}>
          <Icon name={copied ? 'check' : 'copy'} size={15} />
          {copied ? 'Copied!' : 'Copy email'}
        </button>
        <a className="suite-action" href={githubUrl} target="_blank" rel="noopener">
          GitHub
          <Icon name="arrow-up-right" size={15} />
        </a>
        <button
          type="button"
          className="suite-action suite-action--quiet"
          aria-expanded={isDossierOpen}
          aria-controls="dossier-drawer"
          aria-haspopup="dialog"
          onClick={(event) => onOpenDossier(event.currentTarget)}
        >
          About / Dossier
        </button>
      </div>

      <span className="sr-only" aria-live="polite">
        {copied ? `Email ${contactEmail} copied to clipboard.` : ''}
      </span>
    </div>
  );
}
