import { useEffect, useRef } from 'react';
import type { AppId } from '../types/os';

/**
 * Klik di dalam iframe tidak sampai ke halaman ini; yang terlihat hanyalah window kehilangan fokus
 * ke iframe itu. Jendela pemilik iframe yang sekarang difokus dilaporkan lewat `onFocus`.
 *
 * Perpindahan iframe → iframe tidak memicu event apa pun di halaman ini (blur hanya sekali, saat
 * fokus pertama kali meninggalkan halaman), jadi selama fokus ada di dalam iframe,
 * document.activeElement diperiksa berkala. Aplikasi satu origin juga melapor seketika lewat bridge.
 */
export function useIframeFocus(onFocus: (id: AppId) => void) {
  const focusRef = useRef(onFocus);
  useEffect(() => {
    focusRef.current = onFocus;
  });
  useEffect(() => {
    let last: Element | null = null;
    let poll: number | undefined;
    const check = () => {
      const el = document.activeElement;
      if (el === last) return;
      last = el;
      if (!(el instanceof HTMLIFrameElement)) return;
      const id = el.closest<HTMLElement>('.stage-window.is-placed')?.dataset.app as AppId | undefined;
      if (id) focusRef.current(id);
    };
    const onBlur = () => {
      window.setTimeout(check, 0);
      window.clearInterval(poll);
      poll = window.setInterval(check, 200);
    };
    const onWinFocus = () => {
      window.clearInterval(poll);
      last = null;
    };
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onWinFocus);
    return () => {
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onWinFocus);
      window.clearInterval(poll);
    };
  }, []);
}
