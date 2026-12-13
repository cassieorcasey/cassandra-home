import type { CSSProperties } from 'react';
import { flutedShiftFor } from '../../lib/dossier';
import type { ProjectId } from '../../tools/projects';

/** Layer latar global di luar document flow: gradasi dasar + overlay static SVG grain. */
export function BackgroundCanvas() {
  return (
    <div className="bg-canvas" aria-hidden>
      <div className="bg-grain" />
    </div>
  );
}

/**
 * Panel fluted glass di belakang Interactive Lab kanan.
 * Pergeseran cahaya halus (2px–4px) dikendalikan lewat transform berdasarkan activeTool.
 */
export function FlutedBackdrop({ activeTool }: { activeTool: ProjectId }) {
  const shift = flutedShiftFor(activeTool);
  return (
    <div
      className="fluted-backdrop"
      data-active-tool={activeTool}
      style={
        {
          '--fluted-x': shift.x,
          '--fluted-y': shift.y,
        } as CSSProperties
      }
      aria-hidden
    >
      <div className="fluted-sheen" />
      <div className="fluted-ribs" />
    </div>
  );
}
