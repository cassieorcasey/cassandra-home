import { useEffect, useRef, useState } from 'react';
import { ProjectTile } from './ProjectTile';
import type { Runnable } from './tools';

/** Lebih dari ini tanpa `load` (Pyodide besar di kunjungan pertama): tampilkan jalan keluar. */
const SLOW_MS = 20000;

/** Tool yang berjalan di dalam jendela (iframe satu origin), dengan placeholder selama memuat. */
export function AppFrame({ tool, onEscape, mountAfterMs = 0 }: { tool: Runnable; onEscape: () => void; mountAfterMs?: number }) {
  const [loaded, setLoaded] = useState(false);
  const [armed, setArmed] = useState(mountAfterMs === 0);
  useEffect(() => {
    if (armed) return;
    const t = window.setTimeout(() => setArmed(true), mountAfterMs);
    return () => window.clearTimeout(t);
  }, [armed, mountAfterMs]);
  const onEscapeRef = useRef(onEscape);
  useEffect(() => {
    onEscapeRef.current = onEscape;
  });
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (loaded) return;
    const t = window.setTimeout(() => setSlow(true), SLOW_MS);
    return () => window.clearTimeout(t);
  }, [loaded]);

  return (
    <div className="app-frame" aria-busy={!loaded}>
      {armed && (
      <iframe
        src={tool.url}
        title={tool.name}
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals"
        onLoad={(e) => {
          setLoaded(true);
          // satu origin: Esc di dalam tool juga menutup jendela, kecuali tool sudah memakainya sendiri
          try {
            e.currentTarget.contentWindow?.addEventListener('keydown', (k) => {
              if (k.key === 'Escape' && !k.defaultPrevented) onEscapeRef.current();
            });
          } catch {
            /* lintas origin: Esc hanya bekerja di luar iframe */
          }
        }}
        className={loaded ? undefined : 'is-loading'}
      />
      )}
      {!loaded && (
        <div className="frame-wait" lang="en">
          <ProjectTile id={tool.id} size={72} />
          <p>{slow ? 'Taking longer than usual…' : `Starting ${tool.name}…`}</p>
          {slow && (
            <a href={tool.url} target="_blank" rel="noopener">
              Open in a new tab ↗
            </a>
          )}
          <span className="sr-only" lang="id">
            Memuat {tool.name}
          </span>
        </div>
      )}
    </div>
  );
}
