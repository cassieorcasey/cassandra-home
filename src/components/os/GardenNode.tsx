import { useId } from 'react';
import type { CassandraApp } from '../../types/os';
import { AppTile } from '../ui/AppTile';

interface Props {
  app: CassandraApp;
  running: boolean;
  onLaunch: (node: HTMLButtonElement) => void;
}

export function GardenNode({ app, running, onLaunch }: Props) {
  const details = useId();
  return (
    <button
      type="button"
      className="garden-node mag-item"
      data-cursor={running ? 'Focus' : 'Open'}
      aria-describedby={details}
      onClick={(event) => onLaunch(event.currentTarget)}
    >
      <span className="garden-node-mark">
        <AppTile id={app.id} size={52} />
        {running && <span className="garden-node-dot" aria-hidden />}
      </span>
      <span className="garden-node-label">
        {running && <span className="garden-node-live" aria-hidden />}
        <span>{app.name}</span>
        {!running && <span className="garden-node-meta">{app.category}</span>}
      </span>
      <span id={details} hidden>{running ? `Sedang berjalan. ${app.tagline}` : app.tagline}</span>
    </button>
  );
}
