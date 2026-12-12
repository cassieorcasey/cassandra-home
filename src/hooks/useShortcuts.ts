import { useEffect, useRef } from 'react';
import type { AppId } from '../types/os';
import { useStable } from './useStable';

interface Shortcuts {
  spotlight: boolean;
  openSpotlight: () => void;
  closeSpotlight: () => void;
  /** Ctrl+←/→: pindah ke layar sebelah. */
  step: (dir: 1 | -1) => void;
  /** Esc: perkecil jendela asal iframe (`from`) atau jendela yang difokus; Esc tidak pernah menutup sesi. */
  minimizeFrom: (from?: AppId) => void;
}

/**
 * Pintasan keyboard Home. Dibaca lewat ref agar listener (juga yang dipasang di dalam iframe lewat
 * bridge) selalu memakai state terbaru. Mengembalikan handler stabil untuk bridge iframe.
 */
export function useShortcuts(s: Shortcuts) {
  const keyRef = useRef<(e: KeyboardEvent, from?: AppId) => void>(() => {});
  useEffect(() => {
    /** `from`: jendela asal bila tombol ditekan di dalam iframe-nya (lewat bridge). */
    keyRef.current = (e: KeyboardEvent, from?: AppId) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (s.spotlight) s.closeSpotlight();
        else s.openSpotlight();
        return;
      }
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
      // di kolom teks Ctrl+←/→ berarti lompat per kata, bukan pindah layar
      if (e.ctrlKey && !typing && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        e.preventDefault();
        s.step(e.key === 'ArrowRight' ? 1 : -1);
        return;
      }
      if (e.key === 'Escape') {
        if (s.spotlight) s.closeSpotlight();
        else s.minimizeFrom(from);
      }
    };
  });
  useEffect(() => {
    const on = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);
  return useStable((e: KeyboardEvent, from?: AppId) => keyRef.current(e, from));
}
