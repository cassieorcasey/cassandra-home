import { MotionConfig } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackgroundCanvas } from './BackgroundCanvas';
import { DossierDrawer } from './DossierDrawer';
import { HeroDossier } from './HeroDossier';
import { InteractiveLab, type StageToolId } from './InteractiveLab';
import { ProjectsLink } from './ProjectsLink';

interface Props {
  reduced: boolean;
}

const CONTACT_EMAIL = 'sheishirorakki@gmail.com';
const GITHUB_URL = 'https://github.com/cassieorcasey';

const BOOK_INDEX: readonly { num: string; title: string; summary: string; open: StageToolId }[] = [
  {
    num: '01',
    title: 'Security',
    summary: 'LocalKey generates and checks passwords inside your browser.',
    open: 'localkey',
  },
  {
    num: '02',
    title: 'Notes',
    summary: 'IdeaVault saves quick notes and maps how they connect.',
    open: 'ideavault',
  },
  {
    num: '03',
    title: 'Modeling & Math',
    summary: 'Vertex simulates ticket pricing and overbooking risk. Calculator evaluates expressions step by step.',
    open: 'vertex',
  },
];

export function SuiteHome({ reduced }: Props) {
  const [activeTool, setActiveTool] = useState<StageToolId>('localkey');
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
    (id: StageToolId) => {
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
            <h2 id="book-index-heading" className="book-index-heading">
              Contents
            </h2>
            <ol className="book-index">
              {BOOK_INDEX.map((entry) => (
                <li key={entry.num} className="book-index-item">
                  <ProjectsLink className="book-index-row" reduced={reduced} open={entry.open} showArrow={false}>
                    <span className="book-index-num" aria-hidden>
                      {entry.num}
                    </span>
                    <span className="book-index-copy">
                      <strong className="book-index-title">{entry.title}</strong>
                      <span className="book-index-summary">{entry.summary}</span>
                    </span>
                    <span className="book-index-action">
                      <span>Open</span>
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
          <footer className="suite-colophon">
            <p className="colophon-lead">
              Cassandra Su Karpathy. Notes and local browser tools from studying applied science.
            </p>
            <p className="colophon-note">Set in Literata and Public Sans. Runs locally in your browser.</p>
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
                Open Projects
              </ProjectsLink>
            </nav>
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
