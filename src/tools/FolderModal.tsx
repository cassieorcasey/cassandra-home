import { motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { FADE, FOLDER_CLOSE, FOLDER_OPEN } from './motion';
import { ProjectTile } from './ProjectTile';
import type { Runnable } from './tools';
import { growFrom, type Rect } from './windows';

/** Sedikit lebih lama dari animasi buka (360 ms; reduced motion: fade 120 ms). */
const OPEN_GUARD_MS = 400;
const OPEN_GUARD_REDUCED_MS = 150;

const rectOf = (el: Element): Rect => {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
};

interface Props {
  title: string;
  items: readonly Runnable[];
  origin: Rect | null;
  rect: Rect;
  reduced: boolean;
  onPick: (id: Runnable['id'], from: Rect) => void;
  onClose: () => void;
}

/** Modal folder (seperti "Alight Motion Tools" di cutefish): tumbuh dari kartu folder, berisi daftar tool. */
export function FolderModal({ title, items, origin, rect, reduced, onPick, onClose }: Props) {
  const firstRef = useRef<HTMLButtonElement>(null);
  useEffect(() => firstRef.current?.focus({ preventScroll: true }), []);
  // klik ganda pada folder/dock: klik kedua jatuh ke scrim atau item yang baru muncul.
  // Abaikan pointer selama animasi buka supaya modal tidak langsung tertutup / tool tidak terbuka sendiri.
  const openedAt = useRef(0);
  useEffect(() => {
    openedAt.current = performance.now();
  }, []);
  const settling = () => performance.now() - openedAt.current < (reduced ? OPEN_GUARD_REDUCED_MS : OPEN_GUARD_MS);
  const g = origin && !reduced ? growFrom(origin, rect) : null;

  return (
    <motion.div
      className="fm-scrim"
      onPointerDown={(e) => e.target === e.currentTarget && !settling() && onClose()}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: reduced ? FADE : { duration: 0.24 } }}
      exit={{ opacity: 0, transition: reduced ? FADE : FOLDER_CLOSE }}
    >
      <motion.div
        className="folder-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="fm-title"
        lang="en"
        style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h, transformOrigin: '50% 50%' }}
        // skala seragam (scaleX untuk kedua sumbu) seperti morph folder cutefish: teks tidak gepeng
        initial={g ? { x: g.x, y: g.y, scaleX: g.scaleX, scaleY: g.scaleX, opacity: 0 } : { opacity: 0 }}
        animate={{ x: 0, y: 0, scaleX: 1, scaleY: 1, opacity: 1, transition: reduced ? FADE : FOLDER_OPEN }}
        exit={g ? { x: g.x, y: g.y, scaleX: g.scaleX, scaleY: g.scaleX, opacity: 0, transition: FOLDER_CLOSE } : { opacity: 0, transition: FADE }}
      >
        <header className="fm-head">
          <h2 id="fm-title" className="fm-title">
            {title}
          </h2>
          <button type="button" className="fm-close" onClick={onClose} aria-label={`Tutup folder ${title}`} title="Tutup">
            ×
          </button>
        </header>
        <ul className="fm-list">
          {items.map((t, i) => (
            <li key={t.id}>
              <button
                ref={i === 0 ? firstRef : undefined}
                type="button"
                className="fm-item"
                data-tool={t.id}
                onClick={(e) => {
                  // klik dari pointer saat modal masih tumbuh = sisa klik ganda; Enter/Spasi (detail 0) selalu lolos
                  if (e.detail > 0 && settling()) return;
                  onPick(t.id, rectOf(e.currentTarget.querySelector('.app-tile') ?? e.currentTarget));
                }}
              >
                <ProjectTile id={t.id} size={48} />
                <span className="fm-item-text">
                  <span className="fm-item-name">{t.name}</span>
                  <span className="fm-item-tagline">{t.tagline}</span>
                </span>
                <span className="fm-chev" aria-hidden>
                  ›
                </span>
              </button>
            </li>
          ))}
        </ul>
      </motion.div>
    </motion.div>
  );
}
