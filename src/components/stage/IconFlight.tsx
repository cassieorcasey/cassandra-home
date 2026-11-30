import { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { EASE, WINDOW_MORPH } from '../../config/motion';
import type { AppId, RectSnapshot } from '../../types/os';
import { AppTile } from '../ui/AppTile';

export interface IconFlightSpec {
  key: number;
  id: AppId;
  /** ikon di tile asal (ukuran penuh ikon tile) */
  from: RectSnapshot;
  /** posisi akhir ikon tab (tabSlotRect) */
  to: RectSnapshot;
}

/** Tinggi busur maksimum di atas garis lurus tile → tab. */
const ARC_MAX = 120;
const SAFETY_MS = 1200;
/** Titik sampel lintasan untuk keyframe (lintasan antartitik lurus; cukup halus untuk 280 ms). */
const STEPS = 12;
/** Ikon sedikit lebih lama dari jendela supaya mendarat setelah tab bergeser. */
const FLIGHT_MS = WINDOW_MORPH.openMs + 80;

/**
 * Salinan ikon aplikasi yang terbang dari tile Launchpad ke slot tab-nya di Multitask Bar,
 * berjalan bersamaan dengan morph jendela. Lintasan = kurva Bézier kuadrat dengan titik
 * kendali di atas kedua ujung, disampel menjadi keyframe Web Animations API (compositor)
 * dengan kurva jendela cutefish.
 */
export function IconFlight({ flight, onDone }: { flight: IconFlightSpec | null; onDone: (key: number) => void }) {
  const ref = useRef<HTMLSpanElement>(null);
  const f = flight;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!f || !el) return;
    const x0 = f.from.left;
    const y0 = f.from.top;
    const x1 = f.to.left;
    const y1 = f.to.top;
    const s0 = f.from.width / f.to.width;
    const arc = Math.min(ARC_MAX, Math.hypot(x1 - x0, y1 - y0) * 0.25);
    const cx = (x0 + x1) / 2;
    const cy = Math.min(y0, y1) - arc;
    // titik kiri-atas ikon berukuran akhir; skala dari pusat menjaga pusat tetap di lintasan
    const ox = (f.from.width - f.to.width) / 2;
    const oy = (f.from.height - f.to.height) / 2;
    const bez = (a: number, c: number, b: number, k: number) => (1 - k) * (1 - k) * a + 2 * (1 - k) * k * c + k * k * b;
    const frames: Keyframe[] = [];
    for (let i = 0; i <= STEPS; i++) {
      const k = i / STEPS;
      const x = bez(x0 + ox, cx + ox / 2, x1, k);
      const y = bez(y0 + oy, cy + oy / 2, y1, k);
      frames.push({ transform: `translate(${x}px, ${y}px) scale(${s0 + (1 - s0) * k})` });
    }
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      onDone(f.key);
    };
    const a = el.animate(frames, { duration: FLIGHT_MS, easing: EASE, fill: 'forwards' });
    a.onfinish = finish;
    const safety = window.setTimeout(finish, SAFETY_MS);
    return () => {
      done = true;
      a.cancel();
      clearTimeout(safety);
    };
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [f?.key]);

  if (!f) return null;
  return createPortal(
    <div className="icon-flight" aria-hidden>
      <span ref={ref} className="icon-flight-tile" style={{ transform: `translate(${f.from.left}px, ${f.from.top}px)` }}>
        <AppTile id={f.id} size={f.to.width} />
      </span>
    </div>,
    document.body,
  );
}
