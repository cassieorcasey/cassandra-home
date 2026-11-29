import { useEffect, useRef } from 'react';

/** Geser trackpad ke samping sejauh ini (akumulasi deltaX) untuk pindah layar. */
const WHEEL_SWITCH = 60;
const WHEEL_LOCK_MS = 500;

/**
 * Geser dua jari ke samping di trackpad (di atas header, celah, tepi; di dalam iframe milik app-nya)
 * memanggil `step(±1)`. `enabled` palsu saat hanya ada satu layar atau tidak ada jendela tampil.
 */
export function useWheelSwitch(enabled: boolean, step: (dir: 1 | -1) => void) {
  const acc = useRef({ sum: 0, lockUntil: 0 });
  const wheelRef = useRef<(e: WheelEvent) => void>(() => {});
  useEffect(() => {
    wheelRef.current = (e: WheelEvent) => {
      if (!enabled) return;
      if ((e.target as Element | null)?.closest?.('.taskbar, .spotlight')) return; // bar punya roda sendiri
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) * 1.2) return;
      const now = performance.now();
      if (now < acc.current.lockUntil) return;
      acc.current.sum += e.deltaX;
      if (Math.abs(acc.current.sum) >= WHEEL_SWITCH) {
        step(acc.current.sum > 0 ? 1 : -1);
        acc.current = { sum: 0, lockUntil: now + WHEEL_LOCK_MS };
      }
    };
  });
  useEffect(() => {
    const on = (e: WheelEvent) => wheelRef.current(e);
    window.addEventListener('wheel', on, { passive: true });
    return () => window.removeEventListener('wheel', on);
  }, []);
}
