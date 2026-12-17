import { useSyncExternalStore } from 'react';

// data-perf="lite" dipasang ±1 dtk setelah render pertama, jadi harus diamati.
const read = () => document.documentElement.dataset.perf === 'lite';
function subscribe(onChange: () => void) {
  const mo = new MutationObserver(onChange);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-perf'] });
  return () => mo.disconnect();
}
export function usePerfLite() {
  return useSyncExternalStore(subscribe, read, () => false);
}
