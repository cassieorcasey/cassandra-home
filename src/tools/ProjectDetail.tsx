import { useEffect, useRef, useState } from 'react';
import { Icon } from '../components/ui/Icon';
import type { HomeLang } from '../lib/homeCopy';
import { getLabCopy } from './labCopy';
import { ProjectTile } from './ProjectTile';
import { Readme } from './Readme.tsx';
import { repoUrl, zipUrl, type Project } from './projects';
import { isRunnable, type Runnable } from './tools';
import type { Rect } from './windows';

type Platform = 'windows' | 'unix';
const PLATFORMS: { id: Platform; label: string }[] = [
  { id: 'windows', label: 'Windows' },
  { id: 'unix', label: 'macOS / Linux' },
];

function CopyBlock({ text, copyLabel, copiedLabel, ariaLabel }: { text: string; copyLabel: string; copiedLabel: string; ariaLabel: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(t);
  }, [copied]);
  return (
    <div className="pd-code">
      <pre>
        <code>{text}</code>
      </pre>
      <button
        type="button"
        className="pd-copy"
        onClick={() => navigator.clipboard?.writeText(text).then(() => setCopied(true), () => {})}
        aria-label={ariaLabel}
      >
        {copied ? copiedLabel : copyLabel}
      </button>
    </div>
  );
}

export function ProjectDetail({
  project,
  lang = 'en',
  onBack,
  onRun,
}: {
  project: Project;
  lang?: HomeLang;
  onBack: () => void;
  onRun: (id: Runnable['id'], from: Rect) => void;
}) {
  const lab = getLabCopy(lang);
  const copy = lab.projects;
  const item = lab.projectItems[project.id];
  const runId = isRunnable(project.id) ? project.id : null;
  const [platform, setPlatform] = useState<Platform>('unix');
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const backRef = useRef<HTMLButtonElement>(null);
  useEffect(() => backRef.current?.focus(), []);

  const onTabKey = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = (i + d + PLATFORMS.length) % PLATFORMS.length;
    setPlatform(PLATFORMS[n].id);
    tabRefs.current[n]?.focus();
  };

  return (
    <div className="pd">
      <button ref={backRef} type="button" className="pp-back" onClick={onBack} aria-label={copy.backAria}>
        <Icon name="arrow-left" size={15} />
        {copy.back}
      </button>

      <header className="pd-hero">
        <ProjectTile id={project.id} size={60} />
        <div>
          <p className="pd-meta">
            {item.domain} · {project.year}
          </p>
          <h2 className="pd-name">{project.name}</h2>
          <p className="pd-tagline">{item.tagline}</p>
        </div>
        <span className="pd-version" aria-hidden>
          {project.version}
        </span>
      </header>

      <p className="pd-summary">{item.summary}</p>

      <div className="pd-actions">
        {runId && (
          <button
            type="button"
            className="pd-btn is-primary pd-run"
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              onRun(runId, { x: r.left, y: r.top, w: r.width, h: r.height });
            }}
          >
            {copy.runHere}
          </button>
        )}
        {project.demoUrl && (
          <a className="pd-btn" href={project.demoUrl} target="_blank" rel="noopener">
            {copy.openNewTab}
            <Icon name="arrow-up-right" size={14} />
          </a>
        )}
        <a className="pd-btn" href={repoUrl(project)} target="_blank" rel="noopener">
          {copy.viewOnGithub}
          <Icon name="arrow-up-right" size={14} />
        </a>
        <a className="pd-btn" href={zipUrl(project)}>
          {copy.downloadZip}
        </a>
      </div>

      <dl className="pd-facts">
        <div>
          <dt>{copy.version}</dt>
          <dd>{project.version}</dd>
        </div>
        <div>
          <dt>{copy.language}</dt>
          <dd>{project.language}</dd>
        </div>
        <div>
          <dt>{copy.format}</dt>
          <dd>{item.format}</dd>
        </div>
      </dl>

      <details className="pd-disclosure">
        <summary>{copy.installTitle}</summary>
        <div className="pd-disclosure-body">
          <div className="pd-tabs" role="tablist" aria-label={copy.installTitle}>
            {PLATFORMS.map((p, i) => (
              <button
                key={p.id}
                ref={(el) => {
                  tabRefs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`pd-tab-${p.id}`}
                aria-selected={platform === p.id}
                aria-controls="pd-panel"
                tabIndex={platform === p.id ? 0 : -1}
                className={platform === p.id ? 'is-active' : undefined}
                onClick={() => setPlatform(p.id)}
                onKeyDown={(e) => onTabKey(e, i)}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="pd-panel" id="pd-panel" role="tabpanel" aria-labelledby={`pd-tab-${platform}`}>
            <CopyBlock
              text={platform === 'windows' ? project.install.windows : project.install.unix}
              copyLabel={copy.copy}
              copiedLabel={copy.copied}
              ariaLabel={copy.copyAria}
            />
          </div>
        </div>
      </details>

      <details className="pd-disclosure">
        <summary>{copy.readmeTitle}</summary>
        <div className="pd-disclosure-body">
          <Readme key={project.id} project={project} />
        </div>
      </details>
    </div>
  );
}
