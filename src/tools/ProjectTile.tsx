import { useId } from 'react';
import type { Project } from './projects';
import type { Runnable, SubfolderId } from './tools';

/** Lingkaran sebagai path (untuk bentuk yang digabung dengan bagian lain). */
const circle = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0Z`;

/**
 * Glyph datar duotone (palet Mist segar): `body` terisi currentColor (`--glyph-ink`), `accent`
 * memakai warna kedua (`.glyph-accent` → `--glyph-accent`), `holes` dilubangi lewat mask (tembus ke
 * latar tile, jadi detail tetap terbaca di 16 px). Tanpa bayangan, kilap, gradasi, atau kedalaman. `kind` dipakai CSS untuk gerak saat hover/sentuh (lihat poke.ts):
 * grup `.glyph-move` bergerak bersama mask-nya, jadi lubang tidak bergeser dari bentuknya.
 */
export function Glyph({ kind, size = 32, body, accent, holes }: { kind: string; size?: number; body: React.ReactNode; accent?: React.ReactNode; holes?: React.ReactNode }) {
  const id = `ic${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <svg className="glyph" data-glyph={kind} viewBox={`0 0 ${size} ${size}`} aria-hidden>
      {holes && (
        <mask id={id} maskUnits="userSpaceOnUse" x={-size} y={-size} width={size * 3} height={size * 3}>
          <rect x={-size} y={-size} width={size * 3} height={size * 3} fill="#fff" />
          <g fill="#000" stroke="#000">
            {holes}
          </g>
        </mask>
      )}
      <g className="glyph-move" mask={holes ? `url(#${id})` : undefined}>
        {body}
        {accent && <g className="glyph-accent">{accent}</g>}
      </g>
    </svg>
  );
}

/** Tile kaca seperti AppTile (gaya .app-tile + swatch per project di globals.css), berisi glyph datar padat. */
export function ProjectTile({ id, size = 56 }: { id: Project['id'] | Runnable['id'] | SubfolderId; size?: number }) {
  return (
    <span className="app-tile project-tile" data-app={id} style={{ '--tile': `${size}px` } as React.CSSProperties} aria-hidden>
      {id === 'ideavault' ? (
        // bohlam: bola + leher (ink), dua cincin ulir (aksen); kilau kecil dilubangi
        <Glyph
          kind="ideavault"
          body={
            <>
              <path d={circle(16, 12.5, 9)} fill="currentColor" />
              <rect x="11.5" y="16" width="9" height="5.8" rx="2" fill="currentColor" />
            </>
          }
          accent={
            <>
              <rect x="11.5" y="23.2" width="9" height="2.8" rx="1.4" />
              <rect x="13.2" y="27" width="5.6" height="2.8" rx="1.4" />
            </>
          }
          holes={<path d="M11.4 12a4.8 4.8 0 0 1 3.8-4.2" fill="none" strokeWidth="2.2" strokeLinecap="round" />}
        />
      ) : id === 'calculator' ? (
        // kalkulator: badan (ink), layar (aksen), enam tombol dilubangi
        <Glyph
          kind="calculator"
          body={<rect x="6" y="3" width="20" height="26" rx="5.5" fill="currentColor" />}
          accent={<rect x="9.5" y="6.5" width="13" height="6" rx="2" />}
          holes={
            <>
              {[11.2, 16, 20.8].flatMap((x) => [18, 23.6].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.9" stroke="none" />))}
            </>
          }
        />
      ) : id === 'media' ? (
        // folder Media Tools: tab folder belakang (aksen) + bingkai gambar depan (ink), siluet gunung & matahari dilubangi
        <Glyph
          kind="media"
          body={<rect x="4" y="10.5" width="24" height="17.5" rx="4.5" fill="currentColor" />}
          accent={<path d="M6.5 9.5V7.5a2.5 2.5 0 0 1 2.5-2.5h5.2a2.5 2.5 0 0 1 2 1l1.2 1.6h5.6a2.5 2.5 0 0 1 2.5 2.5v.4H6.5Z" />}
          holes={
            <>
              <circle cx="11.2" cy="16.2" r="2.1" stroke="none" />
              <path d="M8.2 24.5 13.6 18.8l3.5 3.6 2.8-2.8 3.9 4.9Z" stroke="none" />
            </>
          }
        />
      ) : id === 'chop' ? (
        // stempel segel (artist's chop): pegangan atas (aksen) + blok segel persegi (ink), tanda potong dilubangi
        <Glyph
          kind="chop"
          body={<rect x="6" y="13" width="20" height="15.5" rx="4.2" fill="currentColor" />}
          accent={
            <>
              <rect x="13" y="4.2" width="6" height="6.8" rx="3" />
              <rect x="9.5" y="9.2" width="13" height="3.2" rx="1.6" />
            </>
          }
          holes={
            <>
              <path d="M11.5 17.5h4.2v4.2M20.5 24h-4.2v-4.2" fill="none" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M12.2 23.8 19.8 17.6" fill="none" strokeWidth="2" strokeLinecap="round" />
            </>
          }
        />
      ) : id === 'vertex' ? (
        // parabola cekung ke bawah: titik puncak berlubang + penanda sumbu (ink), dua lengan lengkung simetris (aksen)
        <Glyph
          kind="vertex"
          body={
            <>
              <path d={circle(16, 8.2, 4.1)} fill="currentColor" />
              <rect x="14.5" y="16.2" width="3" height="9.4" rx="1.5" fill="currentColor" />
            </>
          }
          accent={
            <>
              <path d="M3.7 25.1Q6.2 16.5 8.9 12.1A1.95 1.95 0 0 1 12.1 14.3Q9.7 18.2 7.5 26.1A1.95 1.95 0 0 1 3.7 25.1Z" />
              <path d="M28.3 25.1Q25.8 16.5 23.1 12.1A1.95 1.95 0 0 0 19.9 14.3Q22.3 18.2 24.5 26.1A1.95 1.95 0 0 0 28.3 25.1Z" />
            </>
          }
          holes={<circle cx="16" cy="8.2" r="1.45" stroke="none" />}
        />
      ) : (
        // kunci: kepala bulat berlubang (ink), batang dan dua gerigi (aksen)
        <Glyph
          kind="localkey"
          body={<path d={circle(10, 16, 7)} fill="currentColor" />}
          accent={
            <>
              <rect x="15" y="13.6" width="14" height="4.8" rx="2.4" />
              <rect x="20.4" y="16" width="3.8" height="7.4" rx="1.6" />
              <rect x="25.2" y="16" width="3.6" height="5.8" rx="1.5" />
            </>
          }
          holes={<circle cx="10" cy="16" r="2.6" stroke="none" />}
        />
      )}
    </span>
  );
}
