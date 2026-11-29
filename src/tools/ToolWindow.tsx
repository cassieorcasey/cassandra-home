import { useEffect, useLayoutEffect, useRef } from 'react';
import type { Rect } from './windows';

/*
 * Buka/tutup jendela meniru window-manager.js di desktop cutefish, dengan Web Animations API
 * (transform + opacity berjalan di compositor, tetap mulus walau thread utama sibuk):
 * - buka: transform-origin 0 0, dari kotak ikon (translate + scale, opacity 0.2) ke ukuran penuh,
 *   280 ms cubic-bezier(0.16, 1, 0.3, 1);
 * - tutup: transform-origin tengah, scale 0.85 + opacity 0, 220 ms kurva yang sama.
 */
export const WIN_OPEN_MS = 280;
const WIN_CLOSE_MS = 220;
const WIN_EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
const FADE_MS = 120;

interface Props {
  id: string;
  title: string;
  /** kotak akhir jendela (windowRect) */
  rect: Rect;
  /** kotak ikon asal; jendela tumbuh dari sini */
  origin: Rect | null;
  reduced: boolean;
  inert: boolean;
  /** induk sudah menutup jendela ini: jalankan animasi tutup lalu `onExited` */
  closing: boolean;
  onClose: () => void;
  onExited: () => void;
  /** fokus awal diurus isi jendela sendiri (mis. kolom cari Projects) */
  focusClose?: boolean;
  children: React.ReactNode;
}

export function ToolWindow({ id, title, rect, origin, reduced, inert, closing, onClose, onExited, focusClose = true, children }: Props) {
  const elRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const exitedRef = useRef(onExited);
  useEffect(() => {
    exitedRef.current = onExited;
  });

  // buka: sebelum paint, supaya frame pertama sudah di kotak ikon
  useLayoutEffect(() => {
    const el = elRef.current!;
    if (focusClose) closeRef.current?.focus({ preventScroll: true });
    if (reduced || !origin) {
      el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS });
      return;
    }
    const sx = Math.max(0.04, origin.w / Math.max(1, rect.w));
    const sy = Math.max(0.04, origin.h / Math.max(1, rect.h));
    el.style.transformOrigin = '0 0';
    const a = el.animate(
      [
        { opacity: 0.2, transform: `translate(${origin.x - rect.x}px, ${origin.y - rect.y}px) scale(${sx}, ${sy})` },
        { opacity: 1, transform: 'translate(0px, 0px) scale(1, 1)' },
      ],
      { duration: WIN_OPEN_MS, easing: WIN_EASE },
    );
    a.onfinish = () => {
      el.style.transformOrigin = '';
    };
    // dipasang sekali; ukuran berikutnya (resize) tidak memutar ulang animasi buka
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // tutup: mengecil di tempat lalu dilepas; cadangan waktu bila onfinish telat (thread sibuk)
  useEffect(() => {
    if (!closing) return;
    const el = elRef.current!;
    el.getAnimations().forEach((a) => a.cancel());
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      exitedRef.current();
    };
    el.style.transformOrigin = '50% 50%';
    const a = reduced
      ? el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS, fill: 'forwards' })
      : el.animate(
          [
            { opacity: 1, transform: 'scale(1)' },
            { opacity: 0, transform: 'scale(0.85)' },
          ],
          { duration: WIN_CLOSE_MS, easing: WIN_EASE, fill: 'forwards' },
        );
    a.onfinish = finish;
    const t = window.setTimeout(finish, (reduced ? FADE_MS : WIN_CLOSE_MS) + 250);
    return () => window.clearTimeout(t);
  }, [closing, reduced]);

  return (
    <section
      ref={elRef}
      className={closing ? 'tool-window is-closing' : 'tool-window'}
      data-win={id}
      role="dialog"
      aria-label={title}
      inert={inert || closing}
      style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
    >
      <header className="tw-head">
        <span className="tw-title" lang="en">
          {title}
        </span>
        <button ref={closeRef} type="button" className="tw-close" onClick={onClose} aria-label={`Tutup ${title}`} title="Tutup">
          ×
        </button>
      </header>
      <div className="tw-body">{children}</div>
    </section>
  );
}
