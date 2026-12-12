import { apps } from '../../config/apps.config';
import { AppTile } from '../ui/AppTile';

export function SuiteAppMarks() {
  return (
    <ul className="suite-app-marks">
      {apps.map((app) => (
        <li key={app.id} data-app={app.id}>
          <AppTile id={app.id} size={64} />
          <span>{app.name}</span>
        </li>
      ))}
    </ul>
  );
}
