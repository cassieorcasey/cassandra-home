import { useEffect, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { usePerfLite } from '../../hooks/usePerfLite';
import { cursorStep, magneticOffset, specularCoords } from '../../lib/cursor';

/** Hanya aktif pada perangkat pointer halus yang mendukung hover. */
const FINE_QUERY = '(hover: hover) and (pointer: fine)';
const subscribeFine = (cb: () => void) => {
  const m = window.matchMedia(FINE_QUERY);
  m.addEventListener('change', cb);
  return () => m.removeEventListener('change', cb);
};
const fineNow = () => window.matchMedia(FINE_QUERY).matches;

/**
 * Lapisan pendamping kursor interaktif (Gabungan A + B):
 * - Cincin halo lembut + pil konteks mikro (`data-cursor`) menyusul kursor tanpa menyembunyikan kursor OS.
 * - Kilau specular (`.specular-card`) mengikuti posisi pointer di permukaan kartu keramik.
 * - Tarikan magnetik tipis (`.mag-item`, ≤ 3 px) pada tombol & node non-morph.
 * Otomatis padam di ponsel/sentuh, reduced motion, mode hemat (`data-perf="lite"`), dan saat masuk iframe.
 */
export function StudioCursor({ reduced }: { reduced: boolean }) {
  const fine = useSyncExternalStore(subscribeFine, fineNow, () => false);
  const lite = usePerfLite();
  const active = fine && !reduced && !lite;

  const rootRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active) return;

    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    let visible = false;
    let raf = 0;
    let last = 0;
    let activeMag: HTMLElement | null = null;

    const clearMag = () => {
      if (!activeMag) return;
      activeMag.style.removeProperty('--mag-x');
      activeMag.style.removeProperty('--mag-y');
      activeMag = null;
    };

    const hide = () => {
      visible = false;
      clearMag();
      const root = rootRef.current;
      if (root) root.classList.remove('is-visible', 'is-hover', 'has-label', 'is-pressed');
      cancelAnimationFrame(raf);
      raf = 0;
    };

    const tick = (now: number) => {
      const root = rootRef.current;
      if (!root || !visible) {
        raf = 0;
        return;
      }
      const next = cursorStep({ x: cx, y: cy }, { x: tx, y: ty }, Math.min(64, now - last));
      last = now;
      cx = next.x;
      cy = next.y;
      root.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
      raf = cx === tx && cy === ty ? 0 : requestAnimationFrame(tick);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const target = e.target instanceof Element ? e.target : null;
      if (!target || target.closest('iframe')) {
        hide();
        return;
      }

      tx = e.clientX;
      ty = e.clientY;
      const root = rootRef.current;
      if (!root) return;

      if (!visible) {
        visible = true;
        cx = tx;
        cy = ty;
        root.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
        root.classList.add('is-visible');
      } else if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }

      // Halo hover & pil konteks mikro (`data-cursor`)
      const interactive = target.closest('button, a, [role="tab"], [data-cursor]');
      const labeled = target.closest<HTMLElement>('[data-cursor]');
      const label = labeled?.dataset.cursor ?? '';
      root.classList.toggle('is-hover', !!interactive);
      root.classList.toggle('has-label', !!label);
      if (label && pillRef.current && pillRef.current.textContent !== label) {
        pillRef.current.textContent = label;
      }

      // Bagian B: kilau specular pada permukaan kartu keramik
      const spec = target.closest<HTMLElement>('.specular-card');
      if (spec) {
        const r = spec.getBoundingClientRect();
        const pt = specularCoords(e.clientX, e.clientY, { left: r.left, top: r.top, width: r.width, height: r.height });
        spec.style.setProperty('--mx', `${pt.x}px`);
        spec.style.setProperty('--my', `${pt.y}px`);
      }

      // Tarikan magnetik tipis pada elemen `.mag-item`
      const mag = target.closest<HTMLElement>('.mag-item');
      if (mag !== activeMag) clearMag();
      if (mag) {
        activeMag = mag;
        const r = mag.getBoundingClientRect();
        const off = magneticOffset(e.clientX, e.clientY, { left: r.left, top: r.top, width: r.width, height: r.height });
        mag.style.setProperty('--mag-x', `${off.x}px`);
        mag.style.setProperty('--mag-y', `${off.y}px`);
      }
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      rootRef.current?.classList.add('is-pressed');
    };
    const onUp = () => {
      rootRef.current?.classList.remove('is-pressed');
    };

    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    document.documentElement.addEventListener('pointerleave', hide);
    window.addEventListener('blur', hide);

    return () => {
      hide();
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      document.documentElement.removeEventListener('pointerleave', hide);
      window.removeEventListener('blur', hide);
    };
  }, [active]);

  if (!active) return null;

  return createPortal(
    <div ref={rootRef} className="cursor-companion" aria-hidden="true">
      <div className="cursor-ring" />
      <div ref={pillRef} className="cursor-pill" />
    </div>,
    document.body,
  );
}
