import { useId, useLayoutEffect, useRef, useState } from 'react';
import { squigglePath } from '../../lib/wave';

/**
 * Garis bergelombang di bawah kata "cassandra".
 * Tergambar sekali dari kiri ke kanan saat halaman dibuka, lalu diam (cara cutefish): gelombang
 * dihitung dalam piksel asli kotaknya (tidak melar), panjangnya diukur, lalu animasi CSS
 * stroke-dashoffset menggambarnya. Setelah selesai, dash dilepas supaya ukuran baru tidak
 * memunculkan celah.
 */
export function Squiggle({ reduced }: { reduced: boolean }) {
  const id = useId().replace(/:/g, '');
  const svgRef = useRef<SVGSVGElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const [drawn, setDrawn] = useState(reduced);

  useLayoutEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const measure = () => {
      const { width, height } = svg.getBoundingClientRect();
      if (width > 0 && height > 0) setBox((b) => (b && b.w === width && b.h === height ? b : { w: width, h: height }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(svg);
    return () => ro.disconnect();
  }, []);

  // panjang garis untuk dash; diukur ulang tiap bentuknya berubah
  useLayoutEffect(() => {
    const p = pathRef.current;
    if (p && box) p.style.setProperty('--len', `${p.getTotalLength()}`);
  }, [box]);

  return (
    <svg ref={svgRef} className="squiggle" viewBox={box ? `0 0 ${box.w} ${box.h}` : undefined} aria-hidden>
      {box && (
        <>
          <defs>
            {/* gradasi yang sama dengan teks "cassandra" */}
            <linearGradient id={`${id}-g`} x1="0" x2={box.w} y1="0" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0" style={{ stopColor: 'var(--brand-a)' }} />
              <stop offset="0.55" style={{ stopColor: 'var(--brand-m)' }} />
              <stop offset="1" style={{ stopColor: 'var(--brand-b)' }} />
            </linearGradient>
          </defs>
          <path
            ref={pathRef}
            d={squigglePath(box.w, box.h)}
            stroke={`url(#${id}-g)`}
            className={drawn ? undefined : 'draw'}
            onAnimationEnd={() => setDrawn(true)}
          />
        </>
      )}
    </svg>
  );
}
