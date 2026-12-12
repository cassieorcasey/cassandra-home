import { useEffect, useState } from 'react';
import { scheduleFrameRecovery } from '../../lib/frameRecovery';
import type { CassandraApp } from '../../types/os';
import { AppTile } from '../ui/AppTile';

export function FrameLoading({ app, onReload }: { app: CassandraApp; onReload: () => void }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => scheduleFrameRecovery(() => setSlow(true)), []);

  return (
    <div className="frame-placeholder">
      <AppTile id={app.id} size={44} />
      <p role="status">{slow ? `Pemuatan ${app.name} lebih lama dari biasanya.` : `Memuat ${app.name}…`}</p>
      {slow && (
        <div className="frame-recovery">
          <button type="button" onClick={onReload}>Muat ulang</button>
          <a href={app.url} target="_blank" rel="noopener">Buka di tab baru</a>
        </div>
      )}
    </div>
  );
}
