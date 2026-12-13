import { useEffect, useRef } from 'react';
import { gardenAxis } from '../lib/gardenAxis';

export function useGardenMotion(reduced: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const garden = ref.current;
    const hero = garden?.closest<HTMLElement>('.suite-home') ?? garden?.closest<HTMLElement>('.suite-hero');
    if (!garden || !hero || reduced) return;
    const media = matchMedia('(min-width: 768px) and (any-hover: hover) and (prefers-reduced-motion: no-preference)');
    let frame = 0;

    function reset() {
      cancelAnimationFrame(frame);
      hero?.style.removeProperty('--garden-x');
      hero?.style.removeProperty('--garden-y');
    }

    function move({ clientX, clientY, pointerType }: PointerEvent) {
      if (pointerType === 'touch' || !media.matches || document.documentElement.dataset.perf === 'lite') return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!garden || !hero) return;
        const rect = garden.getBoundingClientRect();
        hero.style.setProperty('--garden-x', String(gardenAxis(clientX, rect.left, rect.width)));
        hero.style.setProperty('--garden-y', String(gardenAxis(clientY, rect.top, rect.height)));
      });
    }

    garden.addEventListener('pointermove', move);
    garden.addEventListener('pointerleave', reset);
    garden.addEventListener('pointercancel', reset);
    media.addEventListener('change', reset);
    return () => {
      reset();
      garden.removeEventListener('pointermove', move);
      garden.removeEventListener('pointerleave', reset);
      garden.removeEventListener('pointercancel', reset);
      media.removeEventListener('change', reset);
    };
  }, [reduced]);
  return ref;
}
