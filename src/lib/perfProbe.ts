/** Probe frame: median 60 frame pertama setelah load > 24 ms → `<html data-perf="lite">` (tanpa blur, grain, animasi dekoratif). */
export function startPerfProbe() {
  if (typeof window === 'undefined') return;
  window.addEventListener('load', () => {
    const t: number[] = [];
    let last = performance.now();
    const tick = (now: number) => {
      t.push(now - last);
      last = now;
      if (t.length < 60) return requestAnimationFrame(tick);
      t.sort((a, b) => a - b);
      if (t[30] > 24) document.documentElement.dataset.perf = 'lite';
    };
    requestAnimationFrame(tick);
  });
}
