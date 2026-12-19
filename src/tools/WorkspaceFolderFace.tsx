import { Glyph, ProjectTile } from './ProjectTile';
import { entriesForFolder, type WorkspaceFolder } from './tools';
import '../styles/workspace-folder.css';

export function WorkspaceFolderFace({ kind }: { kind: WorkspaceFolder }) {
  return (
    <span className={kind === 'projects' ? 'tools-folder-card is-single' : 'tools-folder-card'} aria-hidden>
      <FolderIcon kind={kind} />
    </span>
  );
}

export function FolderIcon({ kind }: { kind: WorkspaceFolder }) {
  if (kind === 'projects') {
    // 3 stacked archival cards with crisp negative-space lines
    return (
      <Glyph
        kind="projects"
        size={48}
        body={
          <>
            <rect className="glyph-back glyph-bar-2" x="10.5" y="6" width="27" height="21" rx="5.2" />
            <rect className="glyph-mid glyph-bar-1" x="7.5" y="12" width="33" height="22.5" rx="6" />
            <rect x="5.2" y="18.8" width="37.6" height="23.2" rx="6.8" fill="currentColor" />
          </>
        }
        holes={
          <>
            <rect x="12.8" y="26.2" width="15" height="3.6" rx="1.8" stroke="none" />
            <rect x="12.8" y="32.6" width="9.8" height="3.6" rx="1.8" stroke="none" />
          </>
        }
      />
    );
  }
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
