/**
 * Probe frame → `<html data-perf="lite">` (tanpa blur, grain, animasi dekoratif) di perangkat lambat.
 * 1. Saat load: median 60 frame > 24 ms.
 * 2. Saat app pertama dibuka (`probeBusy`): halaman sedang memuat iframe sambil beranimasi, momen
 *    terberat. Median 30 frame dibandingkan dengan interval layar (60/120 Hz) hasil probe load:
 *    lebih dari 2,5× interval (dan > 20 ms) berarti perangkat tidak sanggup.
 */
let frameMs = 1000 / 60;
let busyDone = false;

const lite = () => {
  document.documentElement.dataset.perf = 'lite';
};

/** Delta antarframe `n` frame berikutnya, diurutkan. */
function sample(n: number, done: (sorted: number[]) => void) {
  const t: number[] = [];
  let last = performance.now();
  const tick = (now: number) => {
    t.push(now - last);
    last = now;
    if (t.length < n) return requestAnimationFrame(tick);
    done(t.sort((a, b) => a - b));
  };
  requestAnimationFrame(tick);
}

export function startPerfProbe() {
  if (typeof window === 'undefined') return;
  window.addEventListener('load', () =>
    sample(60, (t) => {
      // persentil 10: interval layar (frame tercepat), median: beban sebenarnya
      frameMs = Math.max(4, t[6]);
      if (t[30] > 24) lite();
    }),
  );
}

/** Ukur sekali selama morph jendela pertama (dipanggil App saat membuka app). */
export function probeBusy() {
  if (busyDone || typeof window === 'undefined' || document.hidden) return;
  busyDone = true;
  sample(30, (t) => {
    if (t[15] > Math.max(20, frameMs * 2.5)) lite();
  });
}
