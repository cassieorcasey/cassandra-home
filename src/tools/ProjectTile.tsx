import type { Project } from './projects';
import type { Runnable } from './tools';

/** Tile kaca seperti AppTile (gaya .app-tile + swatch per project di globals.css), berisi ikon garis. */
export function ProjectTile({ id, size = 56 }: { id: Project['id'] | Runnable['id']; size?: number }) {
  return (
    <span className="app-tile project-tile" data-app={id} style={{ '--tile': `${size}px` } as React.CSSProperties} aria-hidden>
      <svg viewBox="0 0 32 32">
        {id === 'ideavault' ? (
          <>
            {/* bohlam: bola lampu, leher, dua garis ulir */}
            <path
              d="M11.5 19.5a7.5 7.5 0 1 1 9 0c-.9.7-1.5 1.7-1.5 2.8v.2h-6v-.2c0-1.1-.6-2.1-1.5-2.8Z"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path d="M13 26h6M14 29h4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          </>
        ) : id === 'calculator' ? (
          <>
            {/* kalkulator: badan membulat, layar, keypad 3×2 */}
            <rect x="7" y="4" width="18" height="24" rx="4" fill="none" stroke="currentColor" strokeWidth="2.2" />
            <path d="M11 10h10" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            {[12, 16, 20].flatMap((x) => [16.5, 21.5].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.5" fill="currentColor" />))}
          </>
        ) : (
          <>
            {/* kunci: kepala bulat + batang bergerigi */}
            <circle cx="11" cy="16" r="5.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
            <circle cx="11" cy="16" r="1.6" fill="currentColor" />
            <path d="M16.5 16H27m-3 0v4m-4-4v3" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          </>
        )}
      </svg>
    </span>
  );
}
