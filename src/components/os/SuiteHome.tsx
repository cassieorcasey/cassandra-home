import { MotionConfig } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { bringToFront, DEFAULT_PILE_ORDER } from '../../lib/windowPile';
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

export function SuiteHome({ reduced }: Props) {
  const [pileOrder, setPileOrder] = useState<ProjectId[]>([...DEFAULT_PILE_ORDER]);
  const [isDossierOpen, setIsDossierOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const dossierTriggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(t);
  }, [copied]);

  const activeTool = pileOrder[0];

  const selectTool = useCallback((id: ProjectId) => {
    setPileOrder((prev) => bringToFront(prev, id));
  }, []);

  const openDossier = useCallback((trigger: HTMLButtonElement | null) => {
    dossierTriggerRef.current = trigger;
    setIsDossierOpen(true);
  }, []);

  const closeDossier = useCallback(() => {
    setIsDossierOpen(false);
    dossierTriggerRef.current?.focus();
  }, []);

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
        <BackgroundCanvas />

        <section className="suite-wrap suite-stage" aria-labelledby="suite-title">
          <HeroDossier
            activeTool={activeTool}
            copied={copied}
            contactEmail={CONTACT_EMAIL}
            githubUrl={GITHUB_URL}
            isDossierOpen={isDossierOpen}
            onSelectTool={selectTool}
            onCopyEmail={copyEmail}
            onOpenDossier={openDossier}
          />

          <InteractiveLab
            pileOrder={pileOrder}
            activeTool={activeTool}
            reduced={reduced}
            onSelectTool={selectTool}
            onReplaceOrder={setPileOrder}
          />
        </section>

        <div className="suite-wrap">
          <footer className="suite-footer">
            <div className="suite-footer-id">
              <strong>Cassandra Su Karpathy</strong>
              <span>Applied science &amp; local browser tools.</span>
            </div>
            <div className="suite-footer-links">
              <button type="button" className="suite-footer-btn" onClick={copyEmail}>
                {copied ? 'Copied email' : CONTACT_EMAIL}
              </button>
              <a href={GITHUB_URL} target="_blank" rel="noopener">
                GitHub
              </a>
              <ProjectsLink className="suite-footer-link" reduced={reduced} showArrow={false}>
                Projects Workspace
              </ProjectsLink>
            </div>
          </footer>
        </div>

        <DossierDrawer
          open={isDossierOpen}
          activeTool={activeTool}
          reduced={reduced}
          onSelectTool={selectTool}
          onClose={closeDossier}
        />
      </div>
    </MotionConfig>
  );
}
