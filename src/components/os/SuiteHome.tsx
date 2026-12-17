import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CATALOG_TAGS,
  filterCatalogByTag,
  type CatalogProjectId,
  type CatalogTag,
  type ProjectItem,
} from '../../config/catalog';
import { BackgroundCanvas } from './BackgroundCanvas';
import { DossierDrawer, type DossierState } from './DossierDrawer';
import { HeroDossier } from './HeroDossier';
import { InteractiveLab, type StageToolId } from './InteractiveLab';
import { ProjectsLink } from './ProjectsLink';

interface Props {
  reduced: boolean;
  dossierState: DossierState;
  onOpenAbout: (trigger: HTMLButtonElement | null) => void;
  onOpenProjectDossier: (project: ProjectItem, trigger: HTMLButtonElement | null) => void;
  onCloseDossier: () => void;
  onOpenNote: (slug: string) => void;
}

const CONTACT_EMAIL = 'sheishirorakki@gmail.com';
const GITHUB_URL = 'https://github.com/cassieorcasey';

export function SuiteHome({
  reduced,
  dossierState,
  onOpenAbout,
  onOpenProjectDossier,
  onCloseDossier,
  onOpenNote,
}: Props) {
  const [activeTool, setActiveTool] = useState<StageToolId>('vertex');
  const [activeTag, setActiveTag] = useState<CatalogTag>('All');
  const [copied, setCopied] = useState(false);
  const showcaseRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(t);
  }, [copied]);

  const exploreTools = useCallback(() => {
    showcaseRef.current?.scrollIntoView({
      behavior: reduced ? 'auto' : 'smooth',
      block: 'start',
    });
  }, [reduced]);

  const selectFromDossier = useCallback(
    (id: CatalogProjectId) => {
      if (id === 'vertex' || id === 'localkey' || id === 'ideavault') {
        setActiveTool(id);
      }
      showcaseRef.current?.scrollIntoView({
        behavior: reduced ? 'auto' : 'smooth',
        block: 'start',
      });
    },
    [reduced],
  );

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

  const visibleProjects = filterCatalogByTag(activeTag);
  const isDossierOpen = dossierState.kind !== 'closed';

  return (
    <div className="suite-home" data-active-tool={activeTool} lang="en">
      <section className="suite-hero-band" aria-labelledby="suite-title">
        <BackgroundCanvas />
        <div className="suite-wrap">
          <HeroDossier
            isDossierOpen={isDossierOpen}
            reduced={reduced}
            onOpenAbout={onOpenAbout}
            onExploreTools={exploreTools}
          />
        </div>
      </section>

      <section
        ref={showcaseRef}
        id="showcase"
        className="suite-chapter suite-showcase-band"
        aria-label="Interactive stage showcase"
      >
        <div className="suite-wrap">
          <InteractiveLab
            activeTool={activeTool}
            reduced={reduced}
            onSelectTool={setActiveTool}
            onOpenNote={onOpenNote}
          />
        </div>
      </section>

      <section className="suite-chapter suite-index-band" aria-labelledby="book-index-heading">
        <div className="suite-wrap">
          <div className="index-head-row">
            <h2 id="book-index-heading" className="book-index-heading">
              Contents
            </h2>
            <div className="index-tag-filters" role="group" aria-label="Filter projects by tag">
              {CATALOG_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className="index-tag-btn"
                  aria-pressed={activeTag === tag}
                  onClick={() => setActiveTag(tag)}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          <ol className="book-index">
            {visibleProjects.map((project) => (
              <li key={project.id} className="book-index-item">
                <button
                  type="button"
                  className="book-index-row"
                  aria-haspopup="dialog"
                  onClick={(event) => onOpenProjectDossier(project, event.currentTarget)}
                >
                  <span className="book-index-num" aria-hidden>
                    {project.indexNum}
                  </span>
                  <span className="book-index-copy">
                    <span className="book-index-title-row">
                      <strong className="book-index-title">{project.title}</strong>
                      <span className="book-index-tags">
                        {project.tags.map((t) => (
                          <span key={t} className="book-index-tag">
                            {t}
                          </span>
                        ))}
                      </span>
                    </span>
                    <span className="book-index-summary">{project.tagline}</span>
                  </span>
                  <span className="book-index-action">
                    <span>Dossier</span>
                    <span className="book-index-arrow" aria-hidden>
                      →
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <div className="suite-wrap">
        <footer className="suite-colophon">
          <p className="colophon-lead">
            Cassandra Su Karpathy. Notes and local browser tools from studying applied science.
          </p>
          <p className="colophon-note">
            Set in Literata, Public Sans, and IBM Plex Mono. Runs locally in your browser. Press ⌘K to jump anywhere.
          </p>
          <nav className="colophon-links" aria-label="Colophon links">
            <button type="button" className="colophon-link" onClick={copyEmail}>
              {copied ? 'Copied email' : 'Copy email'}
            </button>
            <span className="colophon-sep" aria-hidden>
              ·
            </span>
            <a className="colophon-link" href={GITHUB_URL} target="_blank" rel="noopener">
              GitHub
            </a>
            <span className="colophon-sep" aria-hidden>
              ·
            </span>
            <ProjectsLink className="colophon-link" reduced={reduced} showArrow={false}>
              Open Lab
            </ProjectsLink>
          </nav>
          <span className="sr-only" aria-live="polite">
            {copied ? `Email ${CONTACT_EMAIL} copied to clipboard.` : ''}
          </span>
        </footer>
      </div>

      <DossierDrawer
        state={dossierState}
        activeTool={activeTool}
        reduced={reduced}
        onSelectTool={selectFromDossier}
        onOpenNote={onOpenNote}
        onClose={onCloseDossier}
      />
    </div>
  );
}
