import { useEffect, useRef, useState } from 'react';
import { ProjectPreview } from '../components/os/ProjectPreview';
import { Icon } from '../components/ui/Icon';
import type { HomeLang } from '../lib/homeCopy';
import { getLabCopy } from './labCopy';
import { ProjectTile } from './ProjectTile';
import { Readme } from './Readme.tsx';
import { repoUrl, zipUrl, type Project } from './projects';
import { isRunnable, type Runnable } from './tools';
import type { Rect } from './windows';

type Platform = 'web' | 'windows' | 'unix';
const PLATFORMS: { id: Platform; label: string }[] = [
  { id: 'web', label: 'Web' },
  { id: 'windows', label: 'Windows' },
  { id: 'unix', label: 'macOS/Linux' },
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
  const copy = getLabCopy(lang).projects;
  const runId = isRunnable(project.id) ? project.id : null;
  const [platform, setPlatform] = useState<Platform>(runId || project.demoUrl ? 'web' : 'unix');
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
        <ProjectTile id={project.id} size={72} />
        <div>
          <p className="pd-meta">
            {project.year} · {project.domain}
          </p>
          <h2 className="pd-name">{project.name}</h2>
          <p className="pd-tagline">{project.outcomeTitle}</p>
        </div>
        <span className="pd-version" aria-hidden>
          {project.version}
        </span>
      </header>

      <section className="pd-context" aria-label="Problem and architecture">
        <p className="pd-summary">{project.summary}</p>
        <p className="pd-arch">
          <strong>{copy.architecture}</strong> {project.architectureNote}
        </p>
        <ul className="pp-pills" aria-label="Technical highlights">
          {project.highlights.map((h) => (
            <li key={h} className="pp-pill">
              {h}
            </li>
          ))}
        </ul>
        <div className="pd-preview">
          <ProjectPreview project={project} compact />
        </div>
      </section>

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
          <dd>{project.format}</dd>
        </div>
      </dl>

      <div className="pd-tabs" role="tablist" aria-label="Platform">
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
        {platform === 'web' ? (
          runId || project.demoUrl ? (
            <div className="pd-run-row">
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
                <a className="pd-newtab" href={project.demoUrl} target="_blank" rel="noopener">
                  {copy.openNewTab}
                  <Icon name="arrow-up-right" size={14} />
                </a>
              )}
            </div>
          ) : (
            <p className="pd-note">{copy.noWebDemo}</p>
          )
        ) : (
          <CopyBlock
            text={platform === 'windows' ? project.install.windows : project.install.unix}
            copyLabel={copy.copy}
            copiedLabel={copy.copied}
            ariaLabel={copy.copyAria}
          />
        )}
      </div>

      <div className="pd-actions">
        <a className="pd-btn" href={zipUrl(project)}>
          {copy.downloadZip}
        </a>
        <a className="pd-btn" href={repoUrl(project)} target="_blank" rel="noopener">
          {copy.viewOnGithub}
          <Icon name="arrow-up-right" size={15} />
        </a>
      </div>

      <Readme key={project.id} project={project} />
    </div>
  );
}
