import { useEffect, useEffectEvent, useLayoutEffect, useRef } from 'react';
import { Icon } from '../components/ui/Icon';
import type { HomeLang } from '../lib/homeCopy';
import { getLabCopy } from './labCopy';
import { ProjectTile } from './ProjectTile';
import type { FolderEntry, Runnable, SubfolderId } from './tools';
import type { Rect } from './windows';

const OPEN_MS = 360;
const CLOSE_MS = 270;
const SPRING = 'cubic-bezier(0.22, 1, 0.36, 1)';
const CLOSE_EASE = 'cubic-bezier(0.32, 0.08, 0.24, 1)';
const FADE_MS = 120;
const FADE_OUT_MS = 200;
const OPEN_GUARD_MS = 400;
const OPEN_GUARD_REDUCED_MS = 150;

type Box = { left: number; top: number; width: number; height: number };

function surfaceMorph(from: Box, fromRadius: number, to: Box, toRadius: number) {
  const sx = Math.max(0.01, from.width / to.width);
  const sy = Math.max(0.01, from.height / to.height);
  return {
    start: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${sx}, ${sy})`,
    startRadius: `${fromRadius / sx}px / ${fromRadius / sy}px`,
    endRadius: `${toRadius}px`,
  };
}
const centerShift = (from: Box, to: Box, sx: number, sy = sx, k = 1) =>
  `translate(${(from.left + from.width / 2 - (to.left + to.width / 2)) * k}px, ${(from.top + from.height / 2 - (to.top + to.height / 2)) * k}px) scale(${sx}, ${sy})`;

const visible = (el: Element | null) => !!el && el.getBoundingClientRect().width > 2;
const radiusOf = (el: Element, fallback: number) => parseFloat(getComputedStyle(el).borderTopLeftRadius) || fallback;

interface Props {
  title: string;
  lang?: HomeLang;
  entries: readonly FolderEntry[];
  originEl: HTMLElement | null;
  rect: Rect;
  reduced: boolean;
  closing: false | 'card' | 'fade';
  belowWindows?: boolean;
  canBack?: boolean;
  activeSubfolder?: SubfolderId | null;
  onBack?: () => void;
  onEnterSubfolder?: (id: SubfolderId) => void;
  onPick: (id: Runnable['id'], from: Rect) => void;
  onRequestClose: () => void;
  onExited: () => void;
}

export function FolderModal({
  title,
  lang = 'en',
  entries,
  originEl,
  rect,
  reduced,
  closing,
  belowWindows = false,
  canBack = false,
  activeSubfolder = null,
  onBack,
  onEnterSubfolder,
  onPick,
  onRequestClose,
  onExited,
}: Props) {
  const copy = getLabCopy(lang);
  const scrimRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const firstRef = useRef<HTMLButtonElement>(null);
  const anims = useRef<Animation[]>([]);
  const openedAt = useRef(0);
  const prevSub = useRef<SubfolderId | null>(activeSubfolder);

  const parts = () => {
    const box = boxRef.current!;
    const card = originEl?.querySelector<HTMLElement>('.tools-folder-card') ?? null;
    const label = originEl?.querySelector<HTMLElement>('.tools-folder-label') ?? null;
    return {
      box,
      card,
      label: visible(label) ? label : null,
      minis: card ? [...card.querySelectorAll<HTMLElement>('.folder-grid .app-tile')] : [],
      subMini: activeSubfolder && card ? card.querySelector<HTMLElement>(`.folder-grid .app-tile[data-app="${activeSubfolder}"]`) : null,
      bg: box.querySelector<HTMLElement>('.fm-bg')!,
      titleEl: box.querySelector<HTMLElement>('.fm-title')!,
      backBtn: box.querySelector<HTMLElement>('.fm-back'),
      closeBtn: box.querySelector<HTMLElement>('.fm-close')!,
      rows: [...box.querySelectorAll<HTMLElement>('.fm-item')],
    };
  };
  const run = (el: Element, frames: Keyframe[], opts: KeyframeAnimationOptions) => {
    const a = el.animate(frames, opts);
    anims.current.push(a);
    return a;
  };
  const cancelAll = () => {
    anims.current.forEach((a) => a.cancel());
    anims.current = [];
  };
  const showOrigin = (show: boolean) => {
    for (const sel of ['.tools-folder-card', '.tools-folder-label']) {
      const el = originEl?.querySelector<HTMLElement>(sel);
      if (el) el.style.visibility = show ? '' : 'hidden';
    }
  };

  const animateRows = (p: ReturnType<typeof parts>, isOpen: boolean, duration: number, easing: string) => {
    const cardBox = p.card?.getBoundingClientRect();
    const fill: FillMode = isOpen ? 'both' : 'forwards';
    p.rows.forEach((row, i) => {
      // saat menutup dari subfolder, arahkan baris ke ikon mini subfolder (bukan indeks 0 kartu induk)
      const miniEl = !isOpen && activeSubfolder ? p.subMini : p.minis[i];
      const dest: Box = miniEl
        ? miniEl.getBoundingClientRect()
        : cardBox
          ? { left: cardBox.left + cardBox.width / 2 - 16, top: cardBox.top + cardBox.height / 2 - 16, width: 32, height: 32 }
          : row.getBoundingClientRect();
      const destRadius = miniEl ? radiusOf(miniEl, dest.width * 0.28) : 9;
      const rowBg = row.querySelector('.fm-item-bg');
      const tile = row.querySelector('.app-tile');
      if (rowBg) {
        const m = surfaceMorph(dest, destRadius, row.getBoundingClientRect(), radiusOf(rowBg, 18));
        const frames: Keyframe[] = isOpen
          ? [{ opacity: 0, transform: m.start, borderRadius: m.startRadius }, { opacity: 1, offset: 0.28 }, { opacity: 1, transform: 'none', borderRadius: m.endRadius }]
          : [{ opacity: 1, transform: 'none', borderRadius: m.endRadius }, { opacity: 1, offset: 0.72 }, { opacity: 0, transform: m.start, borderRadius: m.startRadius }];
        run(rowBg, frames, { duration, easing, fill });
      }
      if (tile) {
        const t = tile.getBoundingClientRect();
        const shift = centerShift(dest, t, dest.width / t.width, dest.height / t.height);
        run(tile, isOpen ? [{ transform: shift }, { transform: 'none' }] : [{ transform: 'none' }, { transform: shift }], { duration, easing, fill });
      }
      const extras: [Element | null, number, number, number, number, number, number][] = [
        [row.querySelector('.fm-item-text'), 0.72, 0.42, 0.38, 1, 0.14, 0.56],
        [row.querySelector('.fm-chev'), 0.68, 0.45, 0.45, 0.65, 0.25, 0.5],
      ];
      for (const [el, k, sOpen, sClose, peak, offOpen, offClose] of extras) {
        if (!el) continue;
        const s = isOpen ? sOpen : sClose;
        const collapsed = centerShift(dest, el.getBoundingClientRect(), s, s, k);
        const frames: Keyframe[] = isOpen
          ? [{ opacity: 0, transform: collapsed }, { opacity: 0, offset: offOpen }, { opacity: peak, transform: 'none' }]
          : [{ opacity: peak, transform: 'none' }, { opacity: 0, offset: offClose, transform: collapsed }, { opacity: 0, transform: collapsed }];
        run(el, frames, { duration, easing, fill });
      }
    });
  };

  useEffect(() => {
    if (prevSub.current === activeSubfolder) return;
    prevSub.current = activeSubfolder;
    if (!closing) firstRef.current?.focus({ preventScroll: true });
  }, [activeSubfolder, closing]);

  const playOpen = useEffectEvent(() => {
    openedAt.current = performance.now();
    firstRef.current?.focus({ preventScroll: true });
    const p = parts();
    if (reduced || !p.card) {
      run(p.box, [{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS });
      run(scrimRef.current!, [{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS });
      return () => cancelAll();
    }
    const cardBox = p.card.getBoundingClientRect();
    const labelBox = p.label?.getBoundingClientRect();
    p.box.classList.add('is-animating');
    showOrigin(false);
    run(scrimRef.current!, [{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease-out', fill: 'both' });
    const m = surfaceMorph(cardBox, radiusOf(p.card, 28), p.bg.getBoundingClientRect(), radiusOf(p.bg, 28));
    const bgAnim = run(p.bg, [{ transform: m.start, borderRadius: m.startRadius }, { transform: 'none', borderRadius: m.endRadius }], {
      duration: OPEN_MS,
      easing: SPRING,
      fill: 'both',
    });
    if (labelBox) {
      const t = p.titleEl.getBoundingClientRect();
      run(p.titleEl, [{ transform: centerShift(labelBox, t, labelBox.height / t.height) }, { transform: 'none' }], { duration: OPEN_MS, easing: SPRING, fill: 'both' });
    } else {
      run(p.titleEl, [{ opacity: 0, transform: 'translateY(14px) scale(0.94)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 40, easing: SPRING, fill: 'both' });
    }
    run(p.closeBtn, [{ opacity: 0, transform: 'scale(0.65)' }, { opacity: 1, transform: 'none' }], { duration: 240, delay: 80, easing: SPRING, fill: 'both' });
    animateRows(p, true, OPEN_MS, SPRING);
    // selesai: lepas semua animasi supaya hover/fokus dan gulir kembali normal
    bgAnim.onfinish = () => {
      p.box.classList.remove('is-animating');
      cancelAll();
    };
    return () => {
      p.box.classList.remove('is-animating');
      cancelAll();
      showOrigin(true);
    };
  });

  useLayoutEffect(() => playOpen(), []);

  const playClose = useEffectEvent((mode: 'card' | 'fade') => {
    cancelAll();
    const p = parts();
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      showOrigin(true);
      onExited();
    };
    // Fallback bila main thread sibuk dan onfinish WAAPI tertunda.
    const fallback = window.setTimeout(finish, (mode === 'fade' ? FADE_OUT_MS : CLOSE_MS) + 250);
    if (mode === 'fade' && !reduced) {
      run(p.box, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.96)' }], { duration: FADE_OUT_MS, easing: CLOSE_EASE, fill: 'forwards' }).onfinish = finish;
      run(scrimRef.current!, [{ opacity: 1 }, { opacity: 0 }], { duration: FADE_OUT_MS, easing: 'ease-out', fill: 'forwards' });
      return () => window.clearTimeout(fallback);
    }
    if (reduced || !p.card) {
      run(p.box, [{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS, fill: 'forwards' });
      run(scrimRef.current!, [{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS, fill: 'forwards' }).onfinish = finish;
      return () => window.clearTimeout(fallback);
    }
    const cardBox = p.card.getBoundingClientRect();
    animateRows(p, false, CLOSE_MS, CLOSE_EASE);
    if (p.label && !activeSubfolder) {
      const lb = p.label.getBoundingClientRect();
      const t = p.titleEl.getBoundingClientRect();
      run(p.titleEl, [{ transform: 'none' }, { transform: centerShift(lb, t, lb.height / t.height) }], { duration: CLOSE_MS, easing: CLOSE_EASE, fill: 'forwards' });
    } else {
      run(p.titleEl, [{ opacity: 1 }, { opacity: 0, transform: 'translateY(10px) scale(0.95)' }], { duration: 150, easing: 'ease-out', fill: 'forwards' });
    }
    if (p.backBtn) {
      run(p.backBtn, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.65)' }], { duration: 130, easing: 'ease-out', fill: 'forwards' });
    }
    run(p.closeBtn, [{ opacity: 1 }, { opacity: 0, transform: 'scale(0.65)' }], { duration: 130, easing: 'ease-out', fill: 'forwards' });
    run(scrimRef.current!, [{ opacity: 1 }, { opacity: 0 }], { duration: CLOSE_MS, easing: 'ease-out', fill: 'forwards' });
    const m = surfaceMorph(cardBox, radiusOf(p.card, 28), p.bg.getBoundingClientRect(), radiusOf(p.bg, 28));
    run(p.bg, [{ transform: 'none', borderRadius: m.endRadius }, { transform: m.start, borderRadius: m.startRadius }], {
      duration: CLOSE_MS,
      easing: CLOSE_EASE,
      fill: 'forwards',
    }).onfinish = finish;
    return () => window.clearTimeout(fallback);
  });

  useEffect(() => {
    if (!closing) return;
    return playClose(closing);
  }, [closing]);

  // Abaikan pointer selama animasi buka untuk mencegah klik ganda langsung menutup modal.
  const settling = () => performance.now() - openedAt.current < (reduced ? OPEN_GUARD_REDUCED_MS : OPEN_GUARD_MS);

  return (
    <>
      <div ref={scrimRef} className={belowWindows ? 'fm-scrim is-below-windows' : 'fm-scrim'} onPointerDown={(e) => e.target === e.currentTarget && !settling() && !closing && onRequestClose()} />
      <div
        ref={boxRef}
        className={`folder-modal${closing ? ' is-closing' : ''}${belowWindows ? ' is-below-windows' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="fm-title"
        lang={lang}
        style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
      >
        <div className="fm-bg" aria-hidden />
        <header className="fm-head">
          {canBack && (
            <button type="button" className="fm-back" onClick={onBack} aria-label={copy.folderModal.backAria} title={copy.folderModal.backTitle}>
              <Icon name="chevron-left" size={16} />
            </button>
          )}
          <h2 id="fm-title" className="fm-title">
            {title}
          </h2>
          <button type="button" className="fm-close" onClick={onRequestClose} aria-label={copy.folderModal.closeAria(title)} title={copy.folderModal.closeTitle}>
            <Icon name="close" size={16} />
          </button>
        </header>
        <ul className="fm-list">
          {entries.map((entry, i) => {
            const id = entry.kind === 'app' ? entry.item.id : entry.folder.id;
            const name = entry.kind === 'app' ? entry.item.name : copy.subfolders[entry.folder.id].name;
            const tagline = entry.kind === 'app' ? copy.runnableTaglines[entry.item.id] : copy.subfolders[entry.folder.id].tagline;
            return (
              <li key={id}>
                <button
                  ref={i === 0 ? firstRef : undefined}
                  type="button"
                  className="fm-item"
                  data-tool={entry.kind === 'app' ? entry.item.id : undefined}
                  data-subfolder={entry.kind === 'subfolder' ? entry.folder.id : undefined}
                  onClick={(e) => {
                    // klik dari pointer saat modal masih tumbuh = sisa klik ganda; Enter/Spasi (detail 0) selalu lolos
                    if (closing || (e.detail > 0 && settling())) return;
                    if (entry.kind === 'subfolder') {
                      onEnterSubfolder?.(entry.folder.id);
                      return;
                    }
                    const r = (e.currentTarget.querySelector('.app-tile') ?? e.currentTarget).getBoundingClientRect();
                    onPick(entry.item.id, { x: r.left, y: r.top, w: r.width, h: r.height });
                  }}
                >
                  <span className="fm-item-bg" aria-hidden />
                  <ProjectTile id={id} size={48} />
                  <span className="fm-item-text">
                    <span className="fm-item-name">{name}</span>
                    <span className="fm-item-tagline">{tagline}</span>
                  </span>
                  <span className="fm-chev" aria-hidden>
                    <Icon name="chevron-right" size={18} />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}
