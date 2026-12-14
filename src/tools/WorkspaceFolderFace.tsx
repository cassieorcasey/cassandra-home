import { Glyph, ProjectTile } from './ProjectTile';
import { entriesForFolder, type WorkspaceFolder } from './tools';
import '../styles/workspace-folder.css';

export function WorkspaceFolderFace({ kind }: { kind: WorkspaceFolder }) {
  return <span className="tools-folder-card" aria-hidden><FolderIcon kind={kind} /></span>;
}

// Kompleksitas: Waktu O(1), Ruang O(1)
export function FolderIcon({ kind }: { kind: WorkspaceFolder }) {
  if (kind === 'projects') {
    // duotone: dua bilah bertumpuk (aksen, makin sempit) di atas jendela padat (ink); titik dan </> dilubangi
    return (
      <Glyph
        kind="projects"
        size={48}
        body={<rect x="4" y="17.5" width="40" height="25" rx="6" fill="currentColor" />}
        accent={
          <>
            <rect className="glyph-bar-2" x="12" y="6.5" width="24" height="4" rx="2" />
            <rect className="glyph-bar-1" x="8" y="12" width="32" height="4.2" rx="2.1" />
          </>
        }
        holes={
          <>
            {[10, 14.5, 19].map((x) => (
              <circle key={x} cx={x} cy="23" r="1.7" stroke="none" />
            ))}
            <path d="M18 29.5 13.5 34l4.5 4.5M30 29.5l4.5 4.5-4.5 4.5M26.2 28.6l-4.4 10.8" fill="none" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          </>
        }
      />
    );
  }
  // folder Tools / Model Tools: grid 2×2 ikon mini isinya (termasuk subfolder), sisanya slot kosong (seperti folder cutefish)
  const entries = entriesForFolder(kind);
  return (
    <span className="folder-grid" aria-hidden>
      {[0, 1, 2, 3].map((i) => {
        const entry = entries[i];
        if (!entry) return <span key={i} className="folder-slot" />;
        const id = entry.kind === 'app' ? entry.item.id : entry.folder.id;
        return <ProjectTile key={id} id={id} size={44} />;
      })}
    </span>
  );
}
