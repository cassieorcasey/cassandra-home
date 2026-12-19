import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import type { HomeLang } from '../lib/homeCopy';
import { getLabCopy } from './labCopy';
import { ProjectDetail } from './ProjectDetail';
import { ProjectTile } from './ProjectTile';
import { FADE } from './motion';
import {
  filterProjectsByPillar,
  PILLARS,
  projects,
  searchProjects,
  type PillarId,
  type Project,
} from './projects';
import type { Runnable } from './tools';
import type { Rect } from './windows';

const SLIDE = { duration: 0.24, ease: [0.22, 1, 0.36, 1] } as const;

export function ProjectsContent({
  lang = 'en',
  reduced,
  onRun,
}: {
  lang?: HomeLang;
  reduced: boolean;
  onRun: (id: Runnable['id'], from: Rect) => void;
}) {
  const [q, setQ] = useState('');
  const [pillar, setPillar] = useState<PillarId | 'all'>('all');
  const [current, setCurrent] = useState<Project | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const lab = getLabCopy(lang);
  const copy = lab.projects;

  const trimmed = q.trim().toLowerCase();
  const matched = trimmed
    ? projects.filter((p) => {
        if (searchProjects([p], trimmed).length > 0) return true;
        const item = lab.projectItems[p.id];
        return `${item.tagline} ${item.domain} ${lab.pillars[p.pillar]}`.toLowerCase().includes(trimmed);
      })
    : projects;
  const found = filterProjectsByPillar(matched, pillar);

  useEffect(() => {
    if (!current) searchRef.current?.focus({ preventScroll: true });
  }, [current]);

  const dir = current ? 1 : -1;
  const page = {
    initial: reduced ? { opacity: 0 } : { opacity: 0, x: 28 * dir },
    animate: { opacity: 1, x: 0, transition: reduced ? FADE : SLIDE },
    exit: reduced ? { opacity: 0, transition: FADE } : { opacity: 0, x: -28 * dir, transition: { duration: 0.16 } },
  };

  return (
    <div className="pp-body" lang={lang}>
      <AnimatePresence mode="wait" initial={false}>
        {current ? (
          <motion.div key={`detail-${current.id}`} {...page}>
            <ProjectDetail project={current} lang={lang} onBack={() => setCurrent(null)} onRun={onRun} />
          </motion.div>
        ) : (
          <motion.div key="catalog" {...page}>
            <label className="pp-search">
              <span className="sr-only">{copy.searchLabel}</span>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
                <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
                <path d="m16 16 4.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <input
                ref={searchRef}
                type="search"
                placeholder={copy.searchPlaceholder}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  // Esc pertama hanya mengosongkan pencarian; jendela tetap terbuka
                  if (e.key === 'Escape' && q) {
                    e.preventDefault();
                    setQ('');
                  }
                }}
              />
            </label>

            <div className="pp-filters" role="group" aria-label={copy.filterLabel}>
              <button
                type="button"
                className="pp-filter"
                aria-pressed={pillar === 'all'}
                onClick={() => setPillar('all')}
              >
                {copy.allCount(projects.length)}
              </button>
              {PILLARS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="pp-filter"
                  aria-pressed={pillar === item.id}
                  onClick={() => setPillar(item.id)}
                >
                  {lab.pillars[item.id]}
                </button>
              ))}
            </div>

            {found.length ? (
              <ul className="pp-list">
                {found.map((p) => {
                  const item = lab.projectItems[p.id];
                  return (
                    <li key={p.id}>
                      <button type="button" className="pp-item" onClick={() => setCurrent(p)}>
                        <ProjectTile id={p.id} size={44} />
                        <span className="pp-item-copy">
                          <span className="pp-item-head">
                            <span className="pp-item-name">{p.name}</span>
                            <span className="pp-item-domain">{item.domain}</span>
                          </span>
                          <span className="pp-item-tagline">{item.tagline}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="pp-empty">
                {q.trim() ? copy.emptyQuery(q.trim()) : copy.emptyPillar}
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
