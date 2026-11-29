import { motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { FADE, WIN_CLOSE, WIN_OPEN } from './motion';
import { growFrom, type Rect } from './windows';

interface Props {
  id: string;
  title: string;
  /** kotak akhir jendela (windowRect) */
  rect: Rect;
  /** kotak ikon asal; jendela tumbuh dari sini seperti di cutefish */
  origin: Rect | null;
  reduced: boolean;
  inert: boolean;
  onClose: () => void;
  /** fokus awal diurus isi jendela sendiri (mis. kolom cari Projects) */
  focusClose?: boolean;
  children: React.ReactNode;
}

/** Jendela desktop Tools: tumbuh dari ikon (translate + scale, opacity 0.2), tutup mengecil 0.85 + pudar. */
export function ToolWindow({ id, title, rect, origin, reduced, inert, onClose, focusClose = true, children }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (focusClose) closeRef.current?.focus({ preventScroll: true });
  }, [focusClose]);

  const g = origin && !reduced ? growFrom(origin, rect) : null;
  return (
    <motion.section
      className="tool-window"
      data-win={id}
      role="dialog"
      aria-label={title}
      inert={inert}
      style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h, transformOrigin: '50% 50%' }}
      initial={g ? { x: g.x, y: g.y, scaleX: g.scaleX, scaleY: g.scaleY, opacity: 0.2 } : { opacity: 0 }}
      animate={{ x: 0, y: 0, scaleX: 1, scaleY: 1, opacity: 1, transition: reduced ? FADE : WIN_OPEN }}
      exit={reduced ? { opacity: 0, transition: FADE } : { opacity: 0, scale: 0.85, transition: WIN_CLOSE }}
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
    </motion.section>
  );
}
