import { useEffect, useLayoutEffect, useRef } from 'react';
import { Icon } from '../components/ui/Icon';
import { WorkerStatusPill, type WorkerState } from '../components/ui/WorkerStatusPill';
import type { PresetDef } from '../config/catalog';
import { ISLAND_RESERVED_DESKTOP } from '../hooks/useViewport';
import { clampDrag, resizeBounds, type Rect, type ResizeEdge } from './windows';

const EDGES: ResizeEdge[] = ['e', 'w', 's', 'se', 'sw'];
type Gesture = { kind: 'move' | ResizeEdge; id: number; x0: number; y0: number; px: number; py: number; start: Rect; last: Rect; raf: number };

/*
 * Buka/tutup jendela meniru window-manager.js di desktop cutefish, dengan Web Animations API
 * (transform + opacity berjalan di compositor, tetap mulus walau thread utama sibuk):
 * - buka: transform-origin 0 0, dari kotak ikon (translate + scale, opacity 0.2) ke ukuran penuh,
 *   280 ms cubic-bezier(0.16, 1, 0.3, 1);
 * - selama tumbuh, isi jendela belum tampil: permukaan polos dengan ikon tool di tengah (splash),
 *   yang memudar keluar menjelang akhir tumbuh sehingga isi terungkap (isi tidak tampak gepeng);
 * - tutup: transform-origin tengah, scale 0.85 + opacity 0, 220 ms kurva yang sama.
 */
export const WIN_OPEN_MS = 280;
const WIN_CLOSE_MS = 220;
const WIN_EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
const FADE_MS = 120;
/** splash memudar keluar menjelang akhir tumbuh */
const SPLASH_OUT = { delay: 220, duration: 180 };

interface Props {
  id: string;
  title: string;
  /** ikon tool, tampil di tengah jendela selama jendela tumbuh */
  icon: React.ReactNode;
  /** ikon kecil di titlebar */
  titleIcon?: React.ReactNode;
  /** status worker/runtime untuk WorkerStatusPill */
  workerStatus?: WorkerState;
  onRetryWorker?: () => void;
  /** preset pilihan di titlebar */
  presets?: readonly PresetDef[];
  activePresetId?: string;
  onSelectPreset?: (presetId: string) => void;
  onReset?: () => void;
  /** jendela diminimalkan ke dock tanpa unmount state internal */
  minimized?: boolean;
  onMinimize?: () => void;
  /** kotak akhir jendela (windowRect) */
  rect: Rect;
  /** kotak ikon asal (koordinat layar); jendela tumbuh dari sini */
  origin: Rect | null;
  /** pergeseran lapisan zona saat jendela dipasang: `rect` berada di koordinat lapisan, `origin` di layar */
  stageX: number;
  reduced: boolean;
  inert: boolean;
  /** induk sudah menutup jendela ini: jalankan animasi tutup lalu `onExited` */
  closing: boolean;
  onClose: () => void;
  onExited: () => void;
  /** fokus awal diurus isi jendela sendiri (mis. kolom cari Projects) */
  focusClose?: boolean;
  /** urutan tumpuk di dalam lapisan jendela (makin besar makin depan) */
  z: number;
  /** ukuran layar, untuk menjepit seretan */
  vp: { w: number; h: number };
  /** desktop: bisa diseret dari kepala dan diubah ukurannya dari tepi/sudut */
  movable: boolean;
  onFront: () => void;
  /** seretan/resize selesai: kotak baru disimpan induk (customBounds cutefish) */
  onBounds: (r: Rect) => void;
  children: React.ReactNode;
}

export function ToolWindow({
  id,
  title,
  icon,
  titleIcon,
  workerStatus,
  onRetryWorker,
  presets,
  activePresetId,
  onSelectPreset,
  onReset,
  minimized = false,
  onMinimize,
  rect,
  origin,
  stageX,
  reduced,
  inert,
  closing,
  onClose,
  onExited,
  focusClose = true,
  z,
  vp,
  movable,
  onFront,
  onBounds,
  children,
}: Props) {
  const elRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const splashRef = useRef<HTMLDivElement>(null);
  const exitedRef = useRef(onExited);
  useEffect(() => {
    exitedRef.current = onExited;
  });

  // buka: sebelum paint, supaya frame pertama sudah di kotak ikon
  useLayoutEffect(() => {
    const el = elRef.current!;
    if (focusClose) closeRef.current?.focus({ preventScroll: true });
    const splash = splashRef.current!;
    if (reduced || !origin) {
      splash.hidden = true;
      el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS });
      return;
    }
    const sx = Math.max(0.04, origin.w / Math.max(1, rect.w));
    const sy = Math.max(0.04, origin.h / Math.max(1, rect.h));
    el.style.transformOrigin = '0 0';
    const a = el.animate(
      [
        { opacity: 0.2, transform: `translate(${origin.x + stageX - rect.x}px, ${origin.y - rect.y}px) scale(${sx}, ${sy})` },
        { opacity: 1, transform: 'translate(0px, 0px) scale(1, 1)' },
      ],
      { duration: WIN_OPEN_MS, easing: WIN_EASE },
    );
    a.onfinish = () => {
      el.style.transformOrigin = '';
    };
    const icon = splash.firstElementChild;
    // mode lite: tanpa skala dekoratif ikon, cukup pudar
    if (icon && document.documentElement.dataset.perf !== 'lite') {
      icon.animate([{ transform: 'scale(0.7)' }, { transform: 'scale(1)' }], { duration: WIN_OPEN_MS, easing: WIN_EASE });
    }
    const out = splash.animate([{ opacity: 1 }, { opacity: 0 }], { ...SPLASH_OUT, easing: 'ease-out', fill: 'forwards' });
    out.onfinish = () => {
      splash.hidden = true;
      out.cancel();
    };
    // dipasang sekali; ukuran berikutnya (resize) tidak memutar ulang animasi buka
    // oxlint-disable-next-line react-hooks/exhaustive-deps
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

  // seret & resize: langsung ke style (satu rAF per frame), React baru diberi tahu saat dilepas
  const gesture = useRef<Gesture | null>(null);
  const place = (r: Rect) => {
    const st = elRef.current!.style;
    st.left = `${r.x}px`;
    st.top = `${r.y}px`;
    st.width = `${r.w}px`;
    st.height = `${r.h}px`;
  };
  const step = (g: Gesture) => {
    const dx = g.px - g.x0;
    const dy = g.py - g.y0;
    g.last = g.kind === 'move' ? clampDrag({ ...g.start, x: g.start.x + dx, y: g.start.y + dy }, vp, ISLAND_RESERVED_DESKTOP) : resizeBounds(g.start, g.kind, dx, dy);
    place(g.last);
  };
  const begin = (kind: Gesture['kind']) => (e: React.PointerEvent<HTMLElement>) => {
    if (!movable || closing || e.button !== 0) return;
    if (kind === 'move' && (e.target as Element).closest('button, select')) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    gesture.current = { kind, id: e.pointerId, x0: e.clientX, y0: e.clientY, px: e.clientX, py: e.clientY, start: rect, last: rect, raf: 0 };
    elRef.current!.classList.add('is-dragging');
  };
  const move = (e: React.PointerEvent) => {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    g.px = e.clientX;
    g.py = e.clientY;
    if (!g.raf)
      g.raf = requestAnimationFrame(() => {
        g.raf = 0;
        step(g);
      });
  };
  const end = (e: React.PointerEvent) => {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    gesture.current = null;
    cancelAnimationFrame(g.raf);
    step(g);
    elRef.current!.classList.remove('is-dragging');
    if (g.last.x !== g.start.x || g.last.y !== g.start.y || g.last.w !== g.start.w || g.last.h !== g.start.h) onBounds(g.last);
  };
  const track = { onPointerMove: move, onPointerUp: end, onPointerCancel: end, onLostPointerCapture: end };

  const cls = ['tool-window', closing ? 'is-closing' : '', minimized ? 'is-minimized' : ''].filter(Boolean).join(' ');

  return (
    <section
      ref={elRef}
      className={cls}
      data-win={id}
      role="dialog"
      aria-label={title}
      aria-hidden={minimized || undefined}
      inert={inert || closing || minimized}
      style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h, zIndex: z }}
      onPointerDownCapture={onFront}
    >
      <header className={movable ? 'tw-head is-movable' : 'tw-head'} onPointerDown={begin('move')} {...track}>
        <div className="tw-head-left">
          {titleIcon && <span className="tw-head-icon" aria-hidden>{titleIcon}</span>}
          <span className="tw-title" lang="en">
            {title}
          </span>
          {workerStatus && <WorkerStatusPill status={workerStatus} onRetry={onRetryWorker} />}
        </div>

        <div className="tw-head-controls">
          {presets && presets.length > 0 && onSelectPreset && (
            <select
              className="tw-preset-select"
              aria-label={`${title} preset`}
              value={activePresetId ?? presets[0].id}
              onChange={(e) => onSelectPreset(e.target.value)}
            >
              {presets.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          )}
          {onReset && (
            <button type="button" className="tw-ctrl-btn" onClick={onReset} aria-label={`Reset ${title}`} title="Reset">
              Reset
            </button>
          )}
          {onMinimize && (
            <button
              type="button"
              className="tw-icon-btn"
              onClick={onMinimize}
              aria-label={`Minimize ${title}`}
              title="Minimize (Esc)"
            >
              <span aria-hidden>−</span>
            </button>
          )}
          <button ref={closeRef} type="button" className="tw-close" onClick={onClose} aria-label={`Tutup ${title}`} title="Tutup">
            <Icon name="close" size={16} />
          </button>
        </div>
      </header>
      <div className="tw-body">
        {children}
        {/* di atas isi (isolation lokal di .tw-body), dilepas setelah memudar */}
        <div ref={splashRef} className="tw-splash" aria-hidden>
          {icon}
        </div>
      </div>
      {movable && EDGES.map((edge) => <span key={edge} className="tw-rz" data-edge={edge} aria-hidden onPointerDown={begin(edge)} {...track} />)}
    </section>
  );
}
