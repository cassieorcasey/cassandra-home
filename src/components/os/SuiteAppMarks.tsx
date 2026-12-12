import { apps } from '../../config/apps.config';
import { AppTile } from '../ui/AppTile';

export function SuiteAppMarks({ garden = false }: { garden?: boolean }) {
  return (
    <ul className={garden ? 'suite-app-marks garden-marks' : 'suite-app-marks'} aria-hidden={garden || undefined}>
      {apps.map((app) => (
        <li key={app.id} data-app={app.id}>
          <AppTile id={app.id} size={64} />
          <span>{app.name}</span>
        </li>
      ))}
    </ul>
  );
}
