import type { RefObject } from 'react';
import { DOSSIER_PROFILE, DOSSIER_SPECS } from '../../lib/dossier';
import { projects, type ProjectId } from '../../tools/projects';
import { Icon } from '../ui/Icon';

interface Props {
  activeTool: ProjectId;
  copied: boolean;
  contactEmail: string;
  githubUrl: string;
  isDossierOpen: boolean;
  dossierTriggerRef: RefObject<HTMLButtonElement | null>;
  onSelectTool: (id: ProjectId) => void;
  onCopyEmail: () => void;
  onOpenDossier: () => void;
}

const nameOf = (id: ProjectId) => projects.find((p) => p.id === id)?.name ?? id;

export function HeroDossier({
  activeTool,
  copied,
  contactEmail,
  githubUrl,
  isDossierOpen,
  dossierTriggerRef,
  onSelectTool,
  onCopyEmail,
  onOpenDossier,
}: Props) {
  return (
    <div className="suite-hero-copy">
      <p className="suite-eyebrow">
        <span className="eyebrow-dot" aria-hidden />
        <span>{DOSSIER_PROFILE.eyebrow}</span>
      </p>

      <h1 id="suite-title">
        <span className="suite-h1-mask">
          <span className="suite-h1-line">Applied math &amp; logic,</span>
        </span>
        <span className="suite-h1-mask">
          <span className="suite-h1-line suite-title-accent">built to run locally.</span>
        </span>
      </h1>

      <p className="suite-lead">
        Translating mathematical foundations, decision intelligence, and Python/TypeScript utilities into fast, offline browser tools.
      </p>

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
          ref={dossierTriggerRef}
          type="button"
          className="suite-action suite-action--quiet"
          aria-expanded={isDossierOpen}
          aria-controls="dossier-drawer"
          aria-haspopup="dialog"
          onClick={onOpenDossier}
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
