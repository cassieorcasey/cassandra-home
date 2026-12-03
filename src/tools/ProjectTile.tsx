import { useId } from 'react';
import type { Project } from './projects';
import type { Runnable } from './tools';

/** Lingkaran sebagai path (untuk bentuk yang digabung dengan bagian lain). */
const circle = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0Z`;

/**
 * Glyph padat bervolume (gaya ikon Tools): `body` terisi currentColor, `holes` dilubangi lewat mask
 * (tembus ke latar tile, jadi detail tetap terbaca di 16 px). Kedalaman = salinan siluet yang sama
 * digeser 1,5 px ke kanan-bawah dengan opasitas rendah (.ic-depth): tebal datar, tanpa kilap/blur.
 * Lubangnya ikut bergeser, sehingga lewat lubang depan tampak sisi dalam yang miring.
 */
export function Glyph({ size = 32, body, holes, depth = true }: { size?: number; body: React.ReactNode; holes?: React.ReactNode; depth?: boolean }) {
  const id = `ic${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const masked = (cls?: string) => (
    <g className={cls} mask={holes ? `url(#${id})` : undefined}>
      {body}
    </g>
  );
  return (
    <svg viewBox={`0 0 ${size} ${size}`} aria-hidden>
      {holes && (
        <mask id={id} maskUnits="userSpaceOnUse" x={-size} y={-size} width={size * 3} height={size * 3}>
          <rect x={-size} y={-size} width={size * 3} height={size * 3} fill="#fff" />
          <g fill="#000" stroke="#000">
            {holes}
          </g>
        </mask>
      )}
      {depth && <g transform="translate(1.5 1.5)">{masked('ic-depth')}</g>}
      {masked()}
    </svg>
  );
}

/** Tile kaca seperti AppTile (gaya .app-tile + swatch per project di globals.css), berisi glyph padat bervolume. */
export function ProjectTile({ id, size = 56 }: { id: Project['id'] | Runnable['id']; size?: number }) {
  return (
    <span className="app-tile project-tile" data-app={id} style={{ '--tile': `${size}px` } as React.CSSProperties} aria-hidden>
      {id === 'ideavault' ? (
        // bohlam: bola + leher, dua cincin ulir dipisah alur; pantulan kecil dilubangi
        <Glyph
          body={
            <>
              <path d={circle(15, 12, 8.5)} fill="currentColor" />
              <rect x="10.5" y="16" width="9" height="5.5" rx="1.6" fill="currentColor" />
              <rect x="11" y="22.8" width="8" height="2.6" rx="1.3" fill="currentColor" />
              <rect x="12.5" y="26.6" width="5" height="2.6" rx="1.3" fill="currentColor" />
            </>
          }
          holes={<path d="M10.6 11.4a4.6 4.6 0 0 1 3.6-3.8" fill="none" strokeWidth="2" strokeLinecap="round" />}
        />
      ) : id === 'calculator' ? (
        // kalkulator: badan padat, layar dan enam tombol dilubangi
        <Glyph
          body={<rect x="6" y="3" width="19" height="25" rx="4.5" fill="currentColor" />}
          holes={
            <>
              <rect x="9.2" y="6.4" width="12.6" height="5.6" rx="1.8" stroke="none" />
              {[11, 15.5, 20].flatMap((x) => [17, 22.6].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.85" stroke="none" />))}
            </>
          }
        />
      ) : (
        // kunci: kepala bulat berlubang, batang dan dua gerigi dalam satu siluet
        <Glyph
          body={
            <>
              <path d={circle(9.5, 15, 6.8)} fill="currentColor" />
              <rect x="14" y="12.6" width="14" height="4.8" rx="2.4" fill="currentColor" />
              <rect x="19.6" y="15" width="3.8" height="7.6" rx="1.5" fill="currentColor" />
              <rect x="24.6" y="15" width="3.4" height="6" rx="1.4" fill="currentColor" />
            </>
          }
          holes={<circle cx="9.5" cy="15" r="2.5" stroke="none" />}
        />
      )}
    </span>
  );
}
