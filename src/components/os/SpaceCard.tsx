import type { AppId, CassandraApp } from '../../types/os';
import { AppTile } from '../ui/AppTile';

/**
 * Kartu Vault: ikon kaca aplikasi tanpa kotak luar, nama di bawahnya (seperti layar utama
 * ponsel). Tagline tetap tersedia untuk pembaca layar dan tooltip.
 * `.app-card-face` adalah jangkar morph: titik asal saat dibuka dan titik pulang saat
 * jendela ditutup atau di-collapse (radiusnya dibaca langsung dari elemen ini); ukuran dan
 * sudutnya sama dengan ikon, jadi morph berangkat dari ikon.
 */
interface Props {
  app: CassandraApp;
  index: number;
  running: boolean;
  onLaunch: (id: AppId) => void;
  registerTile: (id: AppId, el: HTMLElement | null) => void;
}

export function SpaceCard({ app, index, running, onLaunch, registerTile }: Props) {
  const id = app.id;

  return (
    <button
      type="button"
      className="app-card enter"
      data-app={id}
      data-running={running || undefined}
      style={{ '--d': `${460 + index * 60}ms` } as React.CSSProperties}
      aria-label={running ? `Open ${app.name} (running): ${app.tagline}` : `Open ${app.name}: ${app.tagline}`}
      title={app.tagline}
      onClick={() => onLaunch(id)}
    >
      <span className="app-card-face" ref={(el) => registerTile(id, el)}>
        <span className="app-card-icon">
          <AppTile id={id} size={72} />
        </span>
        {running && <span className="app-card-dot" aria-hidden />}
      </span>
      <span className="app-card-title">{app.name}</span>
    </button>
  );
}
