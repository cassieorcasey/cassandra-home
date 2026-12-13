import { MotionConfig } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ProjectId } from '../../tools/projects';
import { BackgroundCanvas } from './BackgroundCanvas';
import { DossierDrawer } from './DossierDrawer';
import { HeroDossier } from './HeroDossier';
import { InteractiveLab } from './InteractiveLab';
import { ProjectsLink } from './ProjectsLink';

interface Props {
  reduced: boolean;
}

const CONTACT_EMAIL = 'sheishirorakki@gmail.com';
const GITHUB_URL = 'https://github.com/cassieorcasey';

const BOOK_INDEX: readonly { num: string; title: string; summary: string; badge?: string }[] = [
  {
    num: '01',
    title: 'Security & Privacy',
    summary: 'Utilities that keep sensitive checks strictly on your machine.',
  },
  {
    num: '02',
    title: 'Notes & Clarity',
    summary: 'Lightweight spaces for capturing ideas without friction.',
  },
  {
    num: '03',
    title: 'Modeling & Logic',
    badge: 'Includes Vertex',
    summary: 'Calculators and applied science models for real decisions.',
  },
];

export function SuiteHome({ reduced }: Props) {
  const [activeTool, setActiveTool] = useState<ProjectId>('localkey');
  const [isDossierOpen, setIsDossierOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const dossierTriggerRef = useRef<HTMLButtonElement | null>(null);
  const showcaseRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(t);
  }, [copied]);

  const openDossier = useCallback((trigger: HTMLButtonElement | null) => {
    dossierTriggerRef.current = trigger;
    setIsDossierOpen(true);
  }, []);

  const closeDossier = useCallback(() => {
    setIsDossierOpen(false);
    dossierTriggerRef.current?.focus();
  }, []);

  const exploreTools = useCallback(() => {
    showcaseRef.current?.scrollIntoView({
      behavior: reduced ? 'auto' : 'smooth',
      block: 'start',
    });
  }, [reduced]);

  const selectFromDossier = useCallback(
    (id: ProjectId) => {
      setActiveTool(id);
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

  return (
    <MotionConfig reducedMotion={reduced ? 'always' : 'user'}>
      <div className="suite-home" data-active-tool={activeTool} lang="en">
        <section className="suite-hero-band" aria-labelledby="suite-title">
          <BackgroundCanvas />
          <div className="suite-wrap">
            <HeroDossier
              isDossierOpen={isDossierOpen}
              onOpenDossier={openDossier}
              onExploreTools={exploreTools}
            />
          </div>
        </section>

        <section
          ref={showcaseRef}
          id="showcase"
          className="suite-chapter suite-showcase-band"
          aria-label="Interactive tools showcase"
        >
          <div className="suite-wrap">
            <InteractiveLab activeTool={activeTool} reduced={reduced} onSelectTool={setActiveTool} />
          </div>
        </section>

        <section className="suite-chapter suite-index-band" aria-labelledby="book-index-heading">
          <div className="suite-wrap">
            <p id="book-index-heading" className="book-index-kicker">
              Index · Workspace Chapters
            </p>
            <ol className="book-index">
              {BOOK_INDEX.map((entry) => (
                <li key={entry.num} className="book-index-item">
                  <ProjectsLink className="book-index-row" reduced={reduced} showArrow={false}>
                    <span className="book-index-num" aria-hidden>
                      {entry.num}
                    </span>
                    <span className="book-index-copy">
                      <span className="book-index-head">
                        <strong className="book-index-title">{entry.title}</strong>
                        {entry.badge && <span className="book-index-badge">{entry.badge}</span>}
                      </span>
                      <span className="book-index-summary">{entry.summary}</span>
                    </span>
                    <span className="book-index-action">
                      <span>Open in Projects</span>
                      <span className="book-index-arrow" aria-hidden>
                        →
                      </span>
                    </span>
                  </ProjectsLink>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <div className="suite-wrap">
          <footer className="suite-footer">
            <div className="suite-footer-id">
              <strong>Cassandra Su Karpathy</strong>
              <span>Applied science &amp; local browser tools.</span>
            </div>
            <div className="suite-footer-links">
              <button type="button" className="suite-footer-btn" onClick={copyEmail}>
                {copied ? 'Copied email' : 'Copy email'}
              </button>
              <a href={GITHUB_URL} target="_blank" rel="noopener">
                GitHub
              </a>
              <ProjectsLink className="suite-footer-link" reduced={reduced} showArrow={false}>
                Projects Workspace
              </ProjectsLink>
            </div>
            <span className="sr-only" aria-live="polite">
              {copied ? `Email ${CONTACT_EMAIL} copied to clipboard.` : ''}
            </span>
          </footer>
        </div>

        <DossierDrawer
          open={isDossierOpen}
          activeTool={activeTool}
          reduced={reduced}
          onSelectTool={selectFromDossier}
          onClose={closeDossier}
        />
      </div>
    </MotionConfig>
  );
}
