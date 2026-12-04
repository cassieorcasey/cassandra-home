import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { EASE } from '../../config/motion';
import { menuPosition, type MenuItem, type MenuItemId } from '../../lib/contextMenu';

/** Animasi masuk menu (opacity + skala kecil dari titik klik). */
const MENU_IN_MS = 120;

interface Props {
  /** Titik buka (koordinat viewport). */
  x: number;
  y: number;
  items: MenuItem[];
  /** Label menu untuk pembaca layar (mis. nama app). */
  label: string;
  reduced: boolean;
  onPick: (id: MenuItemId) => void;
  /** Ditutup tanpa memilih (Esc, klik di luar, gulir, Tab). */
  onDismiss: () => void;
}

/**
 * Menu klik kanan desktop Vault. Di-portal ke body (Launchpad punya transform, jadi fixed di
 * dalamnya meleset), z 50. Keyboard: ↑/↓/Home/End, Enter/Spasi memilih, Esc/Tab menutup. Esc
 * didengar di fase capture dan dihentikan, supaya tidak ikut memperkecil jendela.
 */
export function ContextMenu({ x, y, items, label, reduced, onPick, onDismiss }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number; origin: string } | null>(null);

  // ukur sekali lalu letakkan: dibalik / dijepit supaya seluruh menu terlihat
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const p = menuPosition(x, y, { w: el.offsetWidth, h: el.offsetHeight }, { w: window.innerWidth, h: window.innerHeight });
    setPos({ left: p.x, top: p.y, origin: `${p.flipX ? 'right' : 'left'} ${p.flipY ? 'bottom' : 'top'}` });
  }, [x, y]);

  useEffect(() => {
    const el = ref.current;
    if (!el || !pos) return;
    el.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    el.animate(
      reduced ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'scale(0.96)' }, { opacity: 1, transform: 'scale(1)' }],
      { duration: MENU_IN_MS, easing: EASE },
    );
  }, [pos, reduced]);

  // handler dipasang sekali; selalu memanggil onDismiss terbaru
  const dismissRef = useRef(onDismiss);
  useEffect(() => {
    dismissRef.current = onDismiss;
  });
  useEffect(() => {
    const dismiss = () => dismissRef.current();
    const onKey = (e: KeyboardEvent) => {
      const el = ref.current;
      if (!el) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        dismiss();
        return;
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        dismiss();
        return;
      }
      const list = [...el.querySelectorAll<HTMLElement>('[role="menuitem"]')];
      const i = list.indexOf(document.activeElement as HTMLElement);
      const to =
        e.key === 'ArrowDown' ? (i + 1) % list.length
        : e.key === 'ArrowUp' ? (i <= 0 ? list.length - 1 : i - 1)
        : e.key === 'Home' ? 0
        : e.key === 'End' ? list.length - 1
        : -1;
      if (to === -1) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      list[to].focus();
    };
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) dismiss();
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('scroll', dismiss, true);
    window.addEventListener('resize', dismiss);
    window.addEventListener('blur', dismiss);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('scroll', dismiss, true);
      window.removeEventListener('resize', dismiss);
      window.removeEventListener('blur', dismiss);
    };
  }, []);

  return createPortal(
    <div
      ref={ref}
      className="ctx-menu"
      role="menu"
      aria-label={label}
      lang="id"
      style={pos ? { left: pos.left, top: pos.top, transformOrigin: pos.origin } : { left: x, top: y, visibility: 'hidden' }}
      onContextMenu={(e) => {
        // jangan sampai sampai ke handler wallpaper Launchpad (event React melewati portal)
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      {items.map((it) => (
        <button key={it.id} type="button" role="menuitem" tabIndex={-1} className="ctx-item" onClick={() => onPick(it.id)}>
          {it.label}
        </button>
      ))}
    </div>,
    document.body,
  );
}
