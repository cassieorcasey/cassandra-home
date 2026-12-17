let frameMs = 1000 / 60;
let busyDone = false;

const lite = () => {
  document.documentElement.dataset.perf = 'lite';
};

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

export function probeBusy() {
  if (busyDone || typeof window === 'undefined' || document.hidden) return;
  busyDone = true;
  sample(30, (t) => {
    if (t[15] > Math.max(20, frameMs * 2.5)) lite();
  });
}
