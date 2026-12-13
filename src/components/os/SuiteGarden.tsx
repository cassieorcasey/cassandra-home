import type { CSSProperties } from 'react';
import { useGardenMotion } from '../../hooks/useGardenMotion';
import { apps } from '../../config/apps.config';
import { gardenOrigin } from '../../lib/gardenOrigin';
import { gardenBloomDelay } from '../../lib/homeMotion';
import type { AppId, RectSnapshot } from '../../types/os';
import { GardenNode } from './GardenNode';
import { AppTile } from '../ui/AppTile';

interface Props {
  reduced: boolean;
  running: ReadonlySet<AppId>;
  onLaunch: (id: AppId, origin: RectSnapshot | null) => void;
}

export function SuiteGarden({ reduced, running, onLaunch }: Props) {
  const ref = useGardenMotion(reduced);
  return (
    <div ref={ref} className="suite-garden">
      <ul className="garden-nodes" aria-label="Aplikasi Garden">
        {apps.map((app) => {
          const active = running.has(app.id);
          return (
            <li
              key={app.id}
              data-app={app.id}
              style={{ '--bloom-delay': `${gardenBloomDelay(app.id)}ms` } as CSSProperties}
            >
              <GardenNode
                app={app}
                running={active}
                onLaunch={(node) => {
                  const origin = active
                    ? null
                    : gardenOrigin(node.getBoundingClientRect(), {
                        w: window.innerWidth,
                        h: window.innerHeight,
                      });
                  onLaunch(app.id, origin);
                }}
              />
              <div className="garden-preview">
                <div className="garden-preview-heading">
                  <AppTile id={app.id} size={24} />
                  <strong>{app.name}</strong>
                  <span className={active ? 'is-live' : undefined}>{active ? 'Running' : app.category}</span>
                </div>
                <p>{app.tagline}</p>
                <button
                  type="button"
                  onClick={(event) => {
                    const node = event.currentTarget.closest('li')?.querySelector<HTMLButtonElement>('.garden-node');
                    const origin =
                      !active && node
                        ? gardenOrigin(node.getBoundingClientRect(), {
                            w: window.innerWidth,
                            h: window.innerHeight,
                          })
                        : null;
                    onLaunch(app.id, origin);
                  }}
                >
                  {active ? `Focus ${app.name}` : 'Launch in Vault'}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
