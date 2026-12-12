import { apps } from '../../config/apps.config';
import { gardenOrigin } from '../../lib/gardenOrigin';
import type { AppId, RectSnapshot } from '../../types/os';
import { GardenNode } from './GardenNode';

interface Props {
  running: ReadonlySet<AppId>;
  onLaunch: (id: AppId, origin: RectSnapshot | null) => void;
}

export function SuiteGarden({ running, onLaunch }: Props) {
  return (
    <div className="suite-garden">
      <ul className="garden-nodes" aria-label="Aplikasi Garden">
        {apps.map((app) => {
          const active = running.has(app.id);
          return (
            <li key={app.id} data-app={app.id}>
              <GardenNode app={app} running={active} onLaunch={(node) => {
                const origin = active ? null : gardenOrigin(node.getBoundingClientRect(), {
                  w: window.innerWidth,
                  h: window.innerHeight,
                });
                onLaunch(app.id, origin);
              }} />
            </li>
          );
        })}
      </ul>
      <p id="garden-hint" className="garden-hint">Launch in Vault</p>
    </div>
  );
}
