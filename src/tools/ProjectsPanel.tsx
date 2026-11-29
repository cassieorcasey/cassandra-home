import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { ProjectDetail } from './ProjectDetail';
import { ProjectTile } from './ProjectTile';
import { projects, searchProjects, type Project } from './projects';

/** Panel folder Projects: katalog (cari, unggulan, daftar) dan detail, di halaman yang sama. */
export function ProjectsPanel({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState('');
  const [current, setCurrent] = useState<Project | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const found = searchProjects(projects, q);
  const featured = projects[0];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // kembali dari detail: fokus ke kolom cari lagi
  useEffect(() => {
    if (!current) searchRef.current?.focus();
  }, [current]);

  return (
    <div className="pp-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <motion.div
        className="pp"
        role="dialog"
        aria-modal="true"
        aria-label="Projects"
        lang="en"
        initial={{ opacity: 0, scale: 0.97 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
      >
        <header className="pp-head">
          <span className="pp-title">Projects</span>
          <button type="button" className="pp-close" onClick={onClose} aria-label="Tutup Projects" title="Tutup">
            ×
          </button>
        </header>

        <div className="pp-body">
          {current ? (
            <ProjectDetail project={current} onBack={() => setCurrent(null)} />
          ) : (
            <>
              <label className="pp-search">
                <span className="sr-only">Cari project</span>
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
                  <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
                  <path d="m16 16 4.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
                <input ref={searchRef} type="search" placeholder="Search projects…" value={q} onChange={(e) => setQ(e.target.value)} />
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
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}
