import { tagSegments, type MindNode, type MindSection } from './ideavault';

/**
 * Mind map hanya-baca sebagai pohon vertikal: akar = ide, tiap cabang sebuah pil, isinya daftar
 * bersarang. Garis lengkungnya murni CSS (.iv-map), jadi teks panjang cukup turun baris.
 */
export function IdeaMap({ title, sections }: { title: string; sections: MindSection[] }) {
  return (
    <div className="iv-map" tabIndex={0} role="group" aria-label="Peta ide">
      <p className="iv-map-root">{title}</p>
      <ul>
        {sections.map((s, i) => (
          <li key={i}>
            <span className="iv-map-branch">{s.name}</span>
            {/* cabang kosong: pil saja, tanpa daftar (dan tanpa garis ke anak) */}
            {s.nodes.length > 0 && <Nodes nodes={s.nodes} />}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Nodes({ nodes }: { nodes: MindNode[] }) {
  return (
    <ul>
      {nodes.map((n, i) => (
        <li key={i}>
          <span className="iv-map-node">
            {tagSegments(n.text).map((s, j) =>
              s.tag ? (
                <span key={j} className="iv-tag is-inline">
                  {s.text}
                </span>
              ) : (
                s.text
              ),
            )}
          </span>
          {n.children.length > 0 && <Nodes nodes={n.children} />}
        </li>
      ))}
    </ul>
  );
}
