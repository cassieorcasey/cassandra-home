import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { ProjectDetail } from './ProjectDetail';
import { ProjectTile } from './ProjectTile';
import { FADE } from './motion';
import { projects, searchProjects, type Project } from './projects';
import type { Runnable } from './tools';
import type { Rect } from './windows';

const SLIDE = { duration: 0.24, ease: [0.22, 1, 0.36, 1] } as const;

/** Isi jendela Projects: katalog (cari, unggulan, daftar) ↔ detail, bergeser seperti halaman. */
export function ProjectsContent({ reduced, onRun }: { reduced: boolean; onRun: (id: Runnable['id'], from: Rect) => void }) {
  const [q, setQ] = useState('');
  const [current, setCurrent] = useState<Project | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const found = searchProjects(projects, q);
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
                placeholder="Search projects…"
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

            {!q.trim() && (
              <button type="button" className="pp-featured" onClick={() => setCurrent(featured)}>
                <span className="pp-featured-name">{featured.name}</span>
                <ProjectTile id={featured.id} size={88} />
              </button>
            )}

            <h2 className="pp-section">Projects</h2>
            {found.length ? (
              <ul className="pp-list">
                {found.map((p) => (
                  <li key={p.id}>
                    <button type="button" className="pp-item" onClick={() => setCurrent(p)}>
                      <ProjectTile id={p.id} size={48} />
                      <span>
                        <span className="pp-item-name">{p.name}</span>
                        <span className="pp-item-tagline">{p.tagline}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="pp-empty">No project matches “{q.trim()}”.</p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
