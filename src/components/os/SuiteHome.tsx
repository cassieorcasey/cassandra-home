import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { apps } from '../../config/apps.config';
import { usePerfLite } from '../../hooks/usePerfLite';
import { gardenOrigin } from '../../lib/gardenOrigin';
import { contourRingDelay, trayDirection, type SpaceTab } from '../../lib/homeMotion';
import { runnables, workspaceFolders, type WorkspaceFolder } from '../../tools/tools';
import { WorkspaceFolderFace } from '../../tools/WorkspaceFolderFace';
import type { AppId, RectSnapshot } from '../../types/os';
import { AppTile } from '../ui/AppTile';
import { Icon } from '../ui/Icon';
import { ProjectsLink } from './ProjectsLink';
import { SuiteGarden } from './SuiteGarden';

interface Props {
  reduced: boolean;
  running: ReadonlySet<AppId>;
  recentId: AppId | null;
  /** Sedang kembali dari Vault lewat Constellation FLIP: lewati bloom CSS pada node Garden agar tidak bentrok dengan FLIP. */
  fromVaultFlip?: boolean;
  onOpenVault: () => void;
  onSearch: () => void;
  onLaunchGarden: (id: AppId, origin: RectSnapshot | null) => void;
}

const CONTOUR_RINGS = [0, 1, 2, 3, 4] as const;

const FOLDER_PREVIEW: Record<WorkspaceFolder, { title: string; tag: string; desc: string }> = {
  projects: {
    title: workspaceFolders.projects,
    tag: 'Code & READMEs',
    desc: 'LocalKey, Calculator, and IdeaVault — repos, install commands, and live docs.',
  },
  tools: {
    title: workspaceFolders.tools,
    tag: 'Runs in browser',
    desc: 'Try LocalKey, Calculator, and IdeaVault right in a window. No setup.',
  },
};

export function SuiteHome({ reduced, running, recentId, fromVaultFlip = false, onOpenVault, onSearch, onLaunchGarden }: Props) {
  const lite = usePerfLite();
  const [space, setSpace] = useState<SpaceTab>('vault');
  const [trayDir, setTrayDir] = useState<-1 | 0 | 1>(0);
  const [pickedAppId, setPickedAppId] = useState<AppId>(apps[0].id);
  const [pickedFolder, setPickedFolder] = useState<WorkspaceFolder>('projects');
  const exploreRef = useRef<HTMLElement>(null);
  const creatorRef = useRef<HTMLElement>(null);

  const staticReveal = reduced || lite || typeof IntersectionObserver === 'undefined';
  useEffect(() => {
    if (staticReveal) return;
    const targets = [exploreRef.current, creatorRef.current].filter((el): el is HTMLElement => el !== null);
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
      { threshold: 0.14, rootMargin: '0px 0px -36px 0px' },
    );
    for (const el of targets) io.observe(el);
    return () => io.disconnect();
  }, [staticReveal]);

  const switchSpace = (next: SpaceTab) => {
    if (next === space) return;
    setTrayDir(trayDirection(space, next));
    setSpace(next);
  };

  const pickedApp = apps.find((a) => a.id === pickedAppId) ?? apps[0];
  const pickedAppRunning = running.has(pickedApp.id);
  const folderInfo = FOLDER_PREVIEW[pickedFolder];
  const activeName = recentId ? (apps.find((a) => a.id === recentId)?.name ?? null) : null;
  const openCount = running.size;

  const launchFromTray = (el: HTMLElement | null) => {
    const origin =
      !pickedAppRunning && el
        ? gardenOrigin(el.getBoundingClientRect(), {
            w: window.innerWidth,
            h: window.innerHeight,
          })
        : null;
    onLaunchGarden(pickedApp.id, origin);
  };

  const revealInit = staticReveal ? 'shown' : 'pending';

  return (
    <div className="suite-home" data-arrival={fromVaultFlip ? 'flip' : 'fresh'}>
      {/* Kontur mengalir penuh dari Garden turun melewati Inside the suite hingga Creator (Kerangka A + C) */}
      <div className="suite-contours" aria-hidden>
        {CONTOUR_RINGS.map((ring) => (
          <i key={ring} style={{ '--ring-delay': `${contourRingDelay(ring, CONTOUR_RINGS.length)}ms` } as CSSProperties} />
        ))}
      </div>

      <section className="suite-wrap suite-hero" aria-labelledby="suite-title">
        <div className="suite-hero-copy">
          <h1 id="suite-title">
            <span className="suite-h1-mask">
              <span className="suite-h1-line">Your space</span>
            </span>
            <span className="suite-h1-mask">
              <span className="suite-h1-line suite-title-accent">to explore.</span>
            </span>
          </h1>
          <p className="suite-lead">Apps, ideas, and projects, all within reach.</p>
          <div className="suite-actions">
            <button type="button" className="suite-action suite-action--primary" onClick={onOpenVault}>
              Open Vault
              <Icon name="arrow-right" size={16} />
            </button>
            <ProjectsLink className="suite-action" reduced={reduced}>
              Explore Projects
            </ProjectsLink>
          </div>
        </div>
        <SuiteGarden reduced={reduced} running={running} onLaunch={onLaunchGarden} />
      </section>

      {/* Inside the suite — Unified Space Switcher + Live Tray */}
      <section ref={exploreRef} className="suite-wrap suite-explore" data-reveal={revealInit} aria-labelledby="explore-title">
        <div className="suite-explore-intro">
          <div>
            <p className="suite-eyebrow">Two spaces</p>
            <h2 id="explore-title">Inside the suite</h2>
          </div>
          <span className="suite-explore-hint">Pick one to peek inside</span>
        </div>

        <div className="switcher-shell">
          <div className="switcher-doors" role="tablist" aria-label="Pilih ruang suite">
            <button
              type="button"
              role="tab"
              aria-selected={space === 'vault'}
              className={space === 'vault' ? 'space-door is-active' : 'space-door'}
              onClick={() => switchSpace('vault')}
            >
              <span className="space-door-top">
                <span className="space-door-title">Vault</span>
                <span className="space-door-badge">
                  {openCount > 0 && <span className="space-door-dot" aria-hidden />}
                  {openCount > 0 ? `${apps.length} apps · ${openCount} open` : `${apps.length} apps`}
                </span>
              </span>
              <span className="space-door-desc">The apps I use, ready to open in their own windows.</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={space === 'projects'}
              className={space === 'projects' ? 'space-door is-active' : 'space-door'}
              onClick={() => switchSpace('projects')}
            >
              <span className="space-door-top">
                <span className="space-door-title">Projects</span>
                <span className="space-door-badge">{`2 folders · ${runnables.length} tools`}</span>
              </span>
              <span className="space-door-desc">Browse what I’ve built and try the tools in the workspace.</span>
            </button>
          </div>

          <div className="live-tray">
            {space === 'vault' ? (
              <div key="vault" className="tray-stage" data-dir={trayDir}>
                <div className="tray-apps" role="listbox" aria-label="Aplikasi di Vault">
                  {apps.map((app) => {
                    const selected = app.id === pickedApp.id;
                    const active = running.has(app.id);
                    return (
                      <button
                        key={app.id}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        data-tray-app={app.id}
                        className={selected ? 'tray-chip-btn is-selected' : 'tray-chip-btn'}
                        onClick={() => setPickedAppId(app.id)}
                      >
                        <span className="tray-chip-icon">
                          <AppTile id={app.id} size={44} />
                          {active && <span className="tray-chip-dot" aria-hidden />}
                        </span>
                        <span className="tray-chip-name">{app.name}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="tray-detail-card">
                  <div key={pickedApp.id} className="tray-detail-copy tray-detail-swap">
                    <div className="tray-detail-head">
                      <strong>{pickedApp.name}</strong>
                      <span className={pickedAppRunning ? 'tray-detail-badge is-live' : 'tray-detail-badge'}>
                        {pickedAppRunning ? 'Running' : pickedApp.category}
                      </span>
                    </div>
                    <p>{pickedApp.tagline}</p>
                  </div>
                  <div className="tray-detail-actions">
                    <button
                      type="button"
                      className="suite-action suite-action--primary suite-action--sm"
                      onClick={(event) => {
                        const tile = event.currentTarget
                          .closest('.live-tray')
                          ?.querySelector<HTMLElement>(`[data-tray-app="${pickedApp.id}"] .app-tile`);
                        launchFromTray(tile ?? event.currentTarget);
                      }}
                    >
                      {pickedAppRunning ? `Focus ${pickedApp.name}` : `Launch ${pickedApp.name}`}
                    </button>
                    <button
                      type="button"
                      className="suite-action suite-action--sm"
                      onClick={onOpenVault}
                    >
                      Explore Vault
                      <Icon name="arrow-right" size={15} />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div key="projects" className="tray-stage" data-dir={trayDir}>
                <div className="tray-folders" role="listbox" aria-label="Folder di Projects">
                  {(['projects', 'tools'] as const).map((kind) => {
                    const selected = kind === pickedFolder;
                    return (
                      <button
                        key={kind}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        className={selected ? 'tray-folder-btn is-selected' : 'tray-folder-btn'}
                        onClick={() => setPickedFolder(kind)}
                      >
                        <WorkspaceFolderFace kind={kind} />
                        <span className="tray-folder-name">{workspaceFolders[kind]}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="tray-detail-card">
                  <div key={pickedFolder} className="tray-detail-copy tray-detail-swap">
                    <div className="tray-detail-head">
                      <strong>{folderInfo.title}</strong>
                      <span className="tray-detail-badge">{folderInfo.tag}</span>
                    </div>
                    <p>{folderInfo.desc}</p>
                  </div>
                  <div className="tray-detail-actions">
                    <ProjectsLink className="suite-action suite-action--primary suite-action--sm" reduced={reduced}>
                      Explore Projects
                    </ProjectsLink>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Creator — 7 : 5 Balanced Rhythm (Stacked Paper Card + Right Now Card) */}
      <section ref={creatorRef} className="suite-wrap suite-creator" data-reveal={revealInit} aria-labelledby="creator-title">
        <div className="suite-creator-grid">
          <div className="paper-stack">
            <div className="paper-stack-face">
              <div className="paper-stack-body">
                <p className="suite-eyebrow">The person behind the suite</p>
                <h2 id="creator-title">
                  Hey, I’m <span className="suite-title-accent">Cassandra.</span>
                </h2>
                <p>
                  My full name is Cassandra Su Karpathy, but you can call me Cassandra. I’m building Cassandra.Suite as a personal space for the apps I use, the projects I create, and the ideas I want to bring to life.
                </p>
              </div>
              <p className="suite-signoff">Made to grow, one idea at a time.</p>
            </div>
          </div>

          <aside className="right-now-card" aria-label="Status suite saat ini">
            <div className="right-now-top">
              <div className="right-now-head">
                <span className="suite-eyebrow">Right now</span>
                <span className="right-now-chip">{openCount > 0 ? `${openCount} active` : 'Idle'}</span>
              </div>

              <dl className="right-now-list">
                <div className="right-now-row">
                  <dt>Open app</dt>
                  <dd className={activeName ? 'is-live' : undefined}>
                    {activeName && <span className="space-door-dot" aria-hidden />}
                    {activeName ?? 'None yet'}
                  </dd>
                </div>
                <div className="right-now-row">
                  <dt>In the suite</dt>
                  <dd>{`${apps.length} apps · ${runnables.length} tools`}</dd>
                </div>
                <div className="right-now-row">
                  <dt>Jump to any app</dt>
                  <dd>
                    <button type="button" className="kbd-keycap" onClick={onSearch} aria-label="Buka pencarian Spotlight">
                      ⌘ K
                    </button>
                  </dd>
                </div>
              </dl>
            </div>

            <p className="right-now-note">Hit ⌘K anytime to open Spotlight.</p>
          </aside>
        </div>
      </section>
    </div>
  );
}
