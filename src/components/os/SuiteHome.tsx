import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { usePerfLite } from '../../hooks/usePerfLite';
import { contourRingDelay } from '../../lib/homeMotion';
import { featuredProjects, otherProjects, projects, repoUrl } from '../../tools/projects';
import { ProjectTile } from '../../tools/ProjectTile';
import { Icon } from '../ui/Icon';
import { ProjectPreview } from './ProjectPreview';
import { ProjectsLink } from './ProjectsLink';

interface Props {
  reduced: boolean;
}

const CONTACT_EMAIL = 'sheishirorakki@gmail.com';
const GITHUB_URL = 'https://github.com/cassieorcasey';
const CONTOUR_RINGS = [0, 1, 2, 3, 4] as const;

const FOCUS_PILLARS = [
  { label: 'Core Focus', value: 'Local-first browser tools' },
  { label: 'Runtime', value: 'Python · Pyodide Web Workers' },
  { label: 'Interface', value: 'React · TypeScript · Accessible UI' },
] as const;

export function SuiteHome({ reduced }: Props) {
  const lite = usePerfLite();
  const [copied, setCopied] = useState(false);
  const selectedRef = useRef<HTMLElement>(null);
  const moreRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(t);
  }, [copied]);

  const staticReveal = reduced || lite || typeof IntersectionObserver === 'undefined';
  useEffect(() => {
    if (staticReveal) return;
    const targets = [selectedRef.current, moreRef.current].filter((el): el is HTMLElement => el !== null);
    if (targets.length === 0) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target as HTMLElement;
          el.dataset.reveal = 'shown';
          io.unobserve(el);
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -28px 0px' },
    );
    for (const el of targets) io.observe(el);
    return () => io.disconnect();
  }, [staticReveal]);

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

  const revealInit = staticReveal ? 'shown' : 'pending';

  return (
    <div className="suite-home" lang="en">
      <div className="suite-contours" aria-hidden>
        {CONTOUR_RINGS.map((ring) => (
          <i key={ring} style={{ '--ring-delay': `${contourRingDelay(ring, CONTOUR_RINGS.length)}ms` } as CSSProperties} />
        ))}
      </div>

      {/* 1. Hero: Shows Focus + immediate contact & workspace entry */}
      <section className="suite-wrap suite-hero" aria-labelledby="suite-title">
        <div className="suite-hero-copy">
          <p className="suite-eyebrow">Cassandra Su Karpathy</p>
          <h1 id="suite-title">
            <span className="suite-h1-mask">
              <span className="suite-h1-line">Browser-native tools,</span>
            </span>
            <span className="suite-h1-mask">
              <span className="suite-h1-line suite-title-accent">built to run locally.</span>
            </span>
          </h1>
          <p className="suite-lead">
            I design and build local-first Python &amp; TypeScript tools that run directly in the browser — fast, private, and calm to use.
          </p>
          <div className="suite-actions">
            <button type="button" className="suite-action suite-action--primary" onClick={copyEmail}>
              <Icon name={copied ? 'check' : 'copy'} size={15} />
              {copied ? 'Copied!' : 'Copy email'}
            </button>
            <a className="suite-action" href={GITHUB_URL} target="_blank" rel="noopener">
              GitHub
              <Icon name="arrow-up-right" size={15} />
            </a>
            <ProjectsLink className="suite-action suite-action--quiet" reduced={reduced}>
              Open Workspace
            </ProjectsLink>
          </div>
          <span className="sr-only" aria-live="polite">
            {copied ? `Email ${CONTACT_EMAIL} copied to clipboard.` : ''}
          </span>
        </div>

        {/* Visual accent card: Core Focus + direct tool launches */}
        <aside className="hero-focus-card" aria-label="Core focus and live tools">
          <div className="hero-focus-head">
            <span className="suite-eyebrow">Workspace</span>
            <span className="hero-focus-status">
              <i aria-hidden />
              3 live tools
            </span>
          </div>

          <dl className="hero-focus-list">
            {FOCUS_PILLARS.map((item) => (
              <div key={item.label} className="hero-focus-row">
                <dt>{item.label}</dt>
                <dd>{item.value}</dd>
              </div>
            ))}
          </dl>

          <div className="hero-tool-strip" aria-label="Launch a tool in the Projects workspace">
            {projects.map((p) => (
              <ProjectsLink key={p.id} className="hero-tool-tile" reduced={reduced} open={p.id} showArrow={false}>
                <ProjectTile id={p.id} size={42} />
                <span className="hero-tool-meta">
                  <strong>{p.name}</strong>
                  <span>{p.domain}</span>
                </span>
                <span className="hero-tool-go" aria-hidden>
                  <Icon name="arrow-up-right" size={14} />
                </span>
              </ProjectsLink>
            ))}
          </div>
        </aside>
      </section>

      {/* 2. Selected Projects: Strategic editorial curation (LocalKey & IdeaVault) */}
      <section ref={selectedRef} className="suite-wrap suite-selected" data-reveal={revealInit} aria-labelledby="selected-title">
        <div className="suite-section-head">
          <div>
            <p className="suite-eyebrow">Selected work</p>
            <h2 id="selected-title">Selected Projects</h2>
          </div>
          <p className="suite-section-note">Curated for problem clarity, local architecture, and real browser execution.</p>
        </div>

        <div className="case-list">
          {featuredProjects.map((project) => (
            <article key={project.id} className="case-card" aria-labelledby={`case-${project.id}`}>
              <div className="case-copy">
                <div className="case-top">
                  <ProjectTile id={project.id} size={36} />
                  <p className="case-meta">
                    <span>{project.year}</span>
                    <span aria-hidden>•</span>
                    <span>{project.domain}</span>
                    <span aria-hidden>•</span>
                    <span>{project.format}</span>
                  </p>
                </div>

                <h3 id={`case-${project.id}`}>{project.outcomeTitle}</h3>
                <p className="case-summary">{project.summary}</p>

                <ul className="case-highlights" aria-label={`${project.name} highlights`}>
                  {project.highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>

                <div className="case-actions">
                  <ProjectsLink className="suite-action suite-action--primary suite-action--sm" reduced={reduced} open={project.id} showArrow={false}>
                    <Icon name="play" size={14} />
                    Run {project.name}
                  </ProjectsLink>
                  {project.demoUrl && (
                    <a className="suite-action suite-action--sm" href={project.demoUrl} target="_blank" rel="noopener">
                      Open live demo
                      <Icon name="arrow-up-right" size={14} />
                    </a>
                  )}
                  <a className="suite-action suite-action--sm suite-action--quiet" href={repoUrl(project)} target="_blank" rel="noopener">
                    GitHub
                    <Icon name="arrow-up-right" size={14} />
                  </a>
                </div>
              </div>

              <div className="case-visual">
                <ProjectPreview project={project} />
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 3. More in the suite (Calculator) + compact portfolio footer */}
      <section ref={moreRef} className="suite-wrap suite-more" data-reveal={revealInit} aria-labelledby="more-title">
        <div className="suite-section-head">
          <div>
            <p className="suite-eyebrow">More in the suite</p>
            <h2 id="more-title">Also built to run here</h2>
          </div>
          <ProjectsLink className="suite-action suite-action--sm" reduced={reduced} open="projects">
            Browse full catalog
          </ProjectsLink>
        </div>

        <div className="more-grid">
          {otherProjects.map((project) => (
            <article key={project.id} className="more-card">
              <div className="more-card-main">
                <ProjectTile id={project.id} size={52} />
                <div className="more-card-copy">
                  <div className="more-card-head">
                    <h3>{project.name}</h3>
                    <span className="more-card-domain">{project.domain}</span>
                  </div>
                  <p>{project.summary}</p>
                  <ul className="case-highlights">
                    {project.highlights.map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className="more-card-actions">
                <ProjectsLink className="suite-action suite-action--primary suite-action--sm" reduced={reduced} open={project.id} showArrow={false}>
                  <Icon name="play" size={14} />
                  Run {project.name}
                </ProjectsLink>
                <a className="suite-action suite-action--sm" href={repoUrl(project)} target="_blank" rel="noopener">
                  GitHub
                  <Icon name="arrow-up-right" size={14} />
                </a>
              </div>
            </article>
          ))}
        </div>

        <footer className="suite-footer">
          <div className="suite-footer-id">
            <strong>Cassandra Su Karpathy</strong>
            <span>Made to grow, one tool at a time.</span>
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
      </section>
    </div>
  );
}
