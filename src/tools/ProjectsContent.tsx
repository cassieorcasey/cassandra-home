import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { ProjectPreview } from '../components/os/ProjectPreview';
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

/** Isi jendela Projects: katalog (cari, filter pillar, unggulan, daftar) ↔ detail, bergeser seperti halaman. */
export function ProjectsContent({ reduced, onRun }: { reduced: boolean; onRun: (id: Runnable['id'], from: Rect) => void }) {
  const [q, setQ] = useState('');
  const [pillar, setPillar] = useState<PillarId | 'all'>('all');
  const [current, setCurrent] = useState<Project | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const found = filterProjectsByPillar(searchProjects(projects, q), pillar);
  const featured = projects[0];

  // katalog tampil (buka pertama / kembali dari detail): fokus ke kolom cari
  useEffect(() => {
    if (!current) searchRef.current?.focus({ preventScroll: true });
  }, [current]);

  // detail masuk dari kanan, katalog kembali dari kiri
  const dir = current ? 1 : -1;
  const page = {
    initial: reduced ? { opacity: 0 } : { opacity: 0, x: 28 * dir },
    animate: { opacity: 1, x: 0, transition: reduced ? FADE : SLIDE },
    exit: reduced ? { opacity: 0, transition: FADE } : { opacity: 0, x: -28 * dir, transition: { duration: 0.16 } },
  };

  return (
    <div className="pp-body" lang="en">
      <AnimatePresence mode="wait" initial={false}>
        {current ? (
          <motion.div key={`detail-${current.id}`} {...page}>
            <ProjectDetail project={current} onBack={() => setCurrent(null)} onRun={onRun} />
          </motion.div>
        ) : (
          <motion.div key="catalog" {...page}>
            <label className="pp-search">
              <span className="sr-only" lang="id">
                Cari project
              </span>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
                <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
                <path d="m16 16 4.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <input
                ref={searchRef}
                type="search"
                placeholder="Search projects, domains, or tech…"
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

            <div className="pp-filters" role="group" aria-label="Saring project berdasarkan pillar">
              <button
                type="button"
                className="pp-filter"
                aria-pressed={pillar === 'all'}
                onClick={() => setPillar('all')}
              >
                All ({projects.length})
              </button>
              {PILLARS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="pp-filter"
                  aria-pressed={pillar === item.id}
                  onClick={() => setPillar(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {!q.trim() && pillar === 'all' && (
              <button type="button" className="pp-featured" onClick={() => setCurrent(featured)}>
                <div className="pp-featured-copy">
                  <span className="pp-featured-meta">
                    {featured.year} · {featured.domain}
                  </span>
                  <span className="pp-featured-name">{featured.name}</span>
                  <span className="pp-featured-outcome">{featured.outcomeTitle}</span>
                  <span className="pp-pills" aria-hidden>
                    {featured.highlights.map((h) => (
                      <span key={h} className="pp-pill">
                        {h}
                      </span>
                    ))}
                  </span>
                </div>
                <div className="pp-featured-preview">
                  <ProjectPreview project={featured} compact />
                </div>
              </button>
            )}

            <h2 className="pp-section">{pillar === 'all' ? 'All Projects' : `${PILLARS.find((p) => p.id === pillar)?.label} Pillar`}</h2>
            {found.length ? (
              <ul className="pp-list">
                {found.map((p) => (
                  <li key={p.id}>
                    <button type="button" className="pp-item" onClick={() => setCurrent(p)}>
                      <ProjectTile id={p.id} size={48} />
                      <span className="pp-item-copy">
                        <span className="pp-item-head">
                          <span className="pp-item-name">{p.name}</span>
                          <span className="pp-item-domain">{p.domain}</span>
                        </span>
                        <span className="pp-item-tagline">{p.tagline}</span>
                        <span className="pp-pills" aria-hidden>
                          {p.highlights.map((h) => (
                            <span key={h} className="pp-pill">
                              {h}
                            </span>
                          ))}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="pp-empty">
                {q.trim() ? `No project matches “${q.trim()}”.` : 'No projects in this pillar yet.'}
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
