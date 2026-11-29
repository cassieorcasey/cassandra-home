import type { Project } from './projects';

/** Tile kaca seperti AppTile (gaya .app-tile + swatch per project di globals.css), berisi ikon garis. */
export function ProjectTile({ id, size = 56 }: { id: Project['id']; size?: number }) {
  return (
    <span className="app-tile project-tile" data-app={id} style={{ '--tile': `${size}px` } as React.CSSProperties} aria-hidden>
      <svg viewBox="0 0 32 32">
        {/* kunci: kepala bulat + batang bergerigi */}
        <circle cx="11" cy="16" r="5.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
        <circle cx="11" cy="16" r="1.6" fill="currentColor" />
        <path d="M16.5 16H27m-3 0v4m-4-4v3" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    </span>
  );
}
