import type { CSSProperties } from 'react';
import {
  IDEAVAULT_BRANCHES,
  IDEAVAULT_NODES,
  LOCALKEY_TICKS,
  normalizeMotif,
  PLATE_REGISTRATION_MARKS,
  plateTransitionMs,
  VERTEX_PATHS,
} from '../../lib/backgroundPlate';
import type { StageToolId } from '../../lib/homeCopy';

export interface BackgroundCanvasProps {
  activeTool: StageToolId;
  reduced: boolean;
}

const LINE = {
  stroke: 'var(--paper-border-strong)',
  fill: 'none',
  vectorEffect: 'non-scaling-stroke',
} as const;

/** Latar satu halaman: tekstur kertas halus + pelat cetak yang berganti motif mengikuti tool aktif. */
export function BackgroundCanvas({ activeTool, reduced }: BackgroundCanvasProps) {
  const motif = normalizeMotif(activeTool);
  const style = { '--bg-plate-ms': `${plateTransitionMs(reduced)}ms` } as CSSProperties;
  return (
    <div
      className="bg-canvas"
      aria-hidden
      data-motif={motif}
      data-reduced={reduced ? 'true' : undefined}
      style={style}
    >
      <div className="bg-paper-grain" />
      <svg
        className="bg-plate"
        viewBox="0 0 1440 1200"
        preserveAspectRatio="xMidYMin slice"
        focusable="false"
      >
        <g className="bg-plate-marks" {...LINE}>
          {PLATE_REGISTRATION_MARKS.map((m) => (
            <path
              key={m.id}
              d={`M ${m.x - 6} ${m.y} L ${m.x + 6} ${m.y} M ${m.x} ${m.y - 6} L ${m.x} ${m.y + 6}`}
            />
          ))}
        </g>
        <g className="bg-plate-layer bg-plate-vertex" data-active={motif === 'vertex' ? 'true' : 'false'} {...LINE}>
          {VERTEX_PATHS.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
        <g className="bg-plate-layer bg-plate-localkey" data-active={motif === 'localkey' ? 'true' : 'false'} {...LINE}>
          {LOCALKEY_TICKS.map((t) => (
            <line
              key={`${t.x1}-${t.y1}`}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              className={t.major ? 'bg-tick-major' : 'bg-tick-minor'}
            />
          ))}
        </g>
        <g className="bg-plate-layer bg-plate-ideavault" data-active={motif === 'ideavault' ? 'true' : 'false'} {...LINE}>
          {IDEAVAULT_BRANCHES.map((b) => (
            <path key={b.d} d={b.d} />
          ))}
          {IDEAVAULT_NODES.map((n) => (
            <circle key={`${n.cx}-${n.cy}`} cx={n.cx} cy={n.cy} r={n.r} />
          ))}
        </g>
      </svg>
    </div>
  );
}
