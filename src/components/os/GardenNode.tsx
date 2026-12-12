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
      className="garden-node"
      aria-describedby={`garden-hint ${details}`}
      title={app.tagline}
      onClick={(event) => onLaunch(event.currentTarget)}
    >
      <span className="garden-node-mark"><AppTile id={app.id} size={52} /></span>
      <span className="garden-node-label">{app.name}</span>
      {running && <span className="garden-node-running" aria-hidden>Running</span>}
      <span id={details} hidden>{running ? `Sedang berjalan. ${app.tagline}` : app.tagline}</span>
    </button>
  );
}
