import { useEffectEvent, useLayoutEffect, useRef } from 'react';
import { EASE } from '../config/motion';
import { ARRIVAL, arrivalSchedule, type ArrivalTarget } from './arrival';

/**
 * Wallpaper desktop Tools: matahari + tiga lapis bukit, bentuk meniru desktop cutefish,
 * warna dari palet Mist segar (variabel di tools.css).
 *
 * Saat dimuat ("Kabut terangkat", jadwal di arrival.ts): tirai `.tools-veil` lavender → mist
 * memudar, bukit naik bergiliran dari belakang ke depan, lalu matahari muncul. Hanya transform +
 * opacity (WAAPI). Reduced motion: tanpa tirai dan tanpa gerak. Lite: tirai saja, bukit diam.
 */
export function Wallpaper({ reduced, lite }: { reduced: boolean; lite: boolean }) {
  const veil = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);

  const playArrival = useEffectEvent(() => {
    if (reduced) return;
    const els: Partial<Record<ArrivalTarget, Element | null>> = {
      veil: veil.current,
      ...(lite
        ? {}
        : {
            hill3: svg.current?.querySelector('.tw-hill-3'),
            hill2: svg.current?.querySelector('.tw-hill-2'),
            hill1: svg.current?.querySelector('.tw-hill-1'),
            sun: svg.current?.querySelector('.tw-sun'),
          }),
    };
    const lift = ARRIVAL.hillLift;
    const anims = arrivalSchedule().flatMap(({ target, delay, duration }) => {
      const el = els[target];
      if (!el) return [];
      const frames: Keyframe[] =
        target === 'veil'
          ? [{ opacity: 1 }, { opacity: 0 }]
          : target === 'sun'
            ? [{ opacity: 0, transform: 'scale(0.85)' }, { opacity: 1, transform: 'none' }]
            : [{ opacity: 0, transform: `translateY(${lift}px)` }, { opacity: 1, transform: 'none' }];
      return [el.animate(frames, { duration, delay, easing: target === 'veil' ? 'ease-out' : EASE, fill: 'backwards' })];
    });
    return () => anims.forEach((a) => a.cancel());
  });

  // sekali saat halaman dimuat: nilai reduced/lite sesudahnya tidak memutar ulang kedatangan
  useLayoutEffect(() => playArrival(), []);

  return (
    <>
      <div className="tools-wallpaper" aria-hidden>
        <svg ref={svg} viewBox="0 0 1440 900" preserveAspectRatio="xMidYMax slice">
          <circle className="tw-sun" cx="1130" cy="250" r="112" />
          <path className="tw-hill-3" d="M0 560 C 220 470 420 470 640 540 S 1080 610 1440 470 V 900 H 0 Z" />
          <path className="tw-hill-2" d="M0 650 C 260 590 520 600 760 660 S 1180 720 1440 620 V 900 H 0 Z" />
          <path className="tw-hill-1" d="M0 760 C 300 700 560 720 820 770 S 1220 820 1440 740 V 900 H 0 Z" />
        </svg>
      </div>
      {/* tirai kedatangan: di atas wallpaper, di bawah jam & folder (z 5); diam = opacity 0 */}
      <div ref={veil} className="tools-veil" aria-hidden />
    </>
  );
}
