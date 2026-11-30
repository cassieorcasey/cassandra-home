import { Icon } from '../ui/Icon';
import { motion, usePresence } from 'motion/react';
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { appById } from '../../config/apps.config';
import type { Win, WindowActions } from '../../hooks/useWindowManager';
import type { AppId, Flight, Rect } from '../../types/os';
import { resizeRect, type ResizeEdge } from '../../lib/screens';
import { boxTransform, cancelAnimations, IDENTITY, sameBox, type Box } from '../../lib/flip';
import { AppTile } from '../ui/AppTile';
import { EASE, WINDOW_CLOSE, WINDOW_MORPH } from '../../config/motion';

/**
 * stage: tampil di sel grid layar aktif; offscreen: di sel layarnya sendiri tapi digeser ke
 * samping (layar lain, tetap terpasang agar perpindahan layar bisa bergeser); hidden: diperkecil.
 */
export type Placement = 'stage' | 'offscreen' | 'hidden';

interface Props {
  win: Win;
  placement: Placement;
  /** Jendela yang difokus di layar aktif: menerima Esc, header & tab-nya ditandai. */
  focused: boolean;
  /** Lebih dari satu jendela tampil di layar ini: jendela yang difokus diberi cincin penanda. */
  split: boolean;
  /** Kotak jendela dalam koordinat lapisan `.stage-track` (bukan viewport). */
  target: { x: number; y: number; w: number; h: number; scale: number; opacity: number };
  /** Morph buka (kartu/tab → jendela) atau minimize (jendela → tab) milik jendela ini; rect-nya di koordinat viewport. */
  flight: Flight | null;
  mobile: boolean;
  expanded: boolean;
  /** Ada layar lain: header bisa diseret ke samping untuk pindah layar (kursor grab). */
  canSwitch: boolean;
  /** Jendela layar tetangga yang mengintip di tepi: layarnya (klik = pindah ke sana), selain itu null. */
  peekTo: number | null;
  /** Desktop: header bisa diseret untuk mengatur posisi (ada jendela/layar lain). */
  arrange: boolean;
  /** Jendela lain sedang diseret di atas jendela ini: lepas = bertukar tempat. */
  dropTarget: boolean;
  /** Desktop, satu-satunya jendela di layarnya: tepi & sudut bisa ditarik untuk mengubah ukuran. */
  resizable: boolean;
  /** Bingkai layar jendela ini (batas ukuran bebas), koordinat viewport. */
  bounds: Rect;
  /** Selisih koordinat lapisan → viewport saat layar aktif tampil (translateX `.stage-track`). */
  trackX: number;
  /** Garis pembatas sedang diseret: ikuti target seketika, tanpa animasi. */
  instant: boolean;
  reduced: boolean;
  wm: WindowActions;
  /** Tombol dari dalam iframe jendela ini (id = jendela asal). */
  onFrameKey: (e: KeyboardEvent, from: AppId) => void;
}

const LOAD_TIMEOUT_MS = 15000;
/** Cadangan bila `finish` animasi tidak pernah datang (mis. dibatalkan animasi lain). */
const SAFETY_MS = 1400;
/** Jendela muncul/hilang tanpa morph (fokus ke jendela yang diperkecil, reduced motion). */
const FADE_MS = 140;

const EDGES: ResizeEdge[] = ['e', 'w', 's', 'se', 'sw'];
const CURSOR: Record<ResizeEdge, string> = { e: 'ew-resize', w: 'ew-resize', s: 'ns-resize', se: 'nwse-resize', sw: 'nesw-resize' };
/** Busur di sudut bawah (pegangan sudut yang terlihat). */
const ARC: Partial<Record<ResizeEdge, string>> = { se: 'M 6 30 A 24 24 0 0 0 30 6', sw: 'M 30 30 A 24 24 0 0 1 6 6' };

/** Target di header yang tetap berfungsi sebagai tombol, bukan pegangan swipe. */
const NO_DRAG = '.traffic, .hdr-actions, button, a';

/** Gesture header di ponsel: jarak minimal sebelum arah dikunci, dan ambang aksinya. */
const SWIPE_LOCK = 10;
const SWIPE_DOWN_MIN = 96; // tarik ke bawah sejauh ini → perkecil ke tab
const FLICK_SPEED = 0.6; // px/ms: sentakan cepat cukup separuh ambang

interface Gesture {
  pointerId: number;
  /** posisi kursor terakhir */
  cx: number;
  cy: number;
  sx: number;
  sy: number;
  /** arah yang dikunci setelah SWIPE_LOCK px, null bila belum. */
  axis: 'x' | 'y' | null;
  dx: number;
  dy: number;
  t: number;
  /** kecepatan terakhir (px/ms) pada sumbu terkunci */
  v: number;
  /** pergeseran jendela yang sedang tampil (seret desktop / tarik ke bawah ponsel) */
  ox: number;
  oy: number;
  raf: number;
}

/** Render ulang hanya bila sesuatu yang memengaruhi jendela ini berubah (bukan setiap render App). */
const sameRect = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) =>
  a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;
function propsEqual(a: Props, b: Props) {
  return (
    a.win === b.win &&
    a.placement === b.placement &&
    a.focused === b.focused &&
    a.split === b.split &&
    sameRect(a.target, b.target) &&
    a.target.scale === b.target.scale &&
    a.target.opacity === b.target.opacity &&
    a.flight === b.flight &&
    a.mobile === b.mobile &&
    a.expanded === b.expanded &&
    a.canSwitch === b.canSwitch &&
    a.peekTo === b.peekTo &&
    a.arrange === b.arrange &&
    a.dropTarget === b.dropTarget &&
    a.resizable === b.resizable &&
    sameRect(a.bounds, b.bounds) &&
    a.trackX === b.trackX &&
    a.instant === b.instant &&
    a.reduced === b.reduced &&
    a.wm === b.wm &&
    a.onFrameKey === b.onFrameKey
  );
}

export const StageWindow = memo(StageWindowView, propsEqual);

const boxOf = (r: { x: number; y: number; w: number; h: number }): Box => ({ left: r.x, top: r.y, width: r.w, height: r.h });

/** Translasi X lapisan induk saat ini (termasuk animasi geser layar yang sedang berjalan). */
function parentX(el: HTMLElement) {
  const p = el.parentElement;
  if (!p) return 0;
  const t = getComputedStyle(p).transform;
  return t && t !== 'none' ? new DOMMatrixReadOnly(t).m41 : 0;
}

/**
 * Kotak yang terlihat sekarang (koordinat lapisan) dan opasitasnya: kotak tata letak `laid` ditambah
 * transform animasi yang sedang berjalan (origin 0 0, hanya translate + scale).
 */
function visualOf(el: HTMLElement, laid: Box): { box: Box; opacity: number } {
  const cs = getComputedStyle(el);
  const opacity = parseFloat(cs.opacity);
  if (!cs.transform || cs.transform === 'none') return { box: laid, opacity: Number.isFinite(opacity) ? opacity : 1 };
  const m = new DOMMatrixReadOnly(cs.transform);
  return {
    box: { left: laid.left + m.m41, top: laid.top + m.m42, width: laid.width * m.m11, height: laid.height * m.m22 },
    opacity: Number.isFinite(opacity) ? opacity : 1,
  };
}

function StageWindowView({ win, placement, focused, split, target, flight, mobile, expanded, canSwitch, peekTo, arrange, dropTarget, resizable, bounds, trackX, instant, reduced, wm, onFrameKey }: Props) {
  const app = appById(win.id);
  const elRef = useRef<HTMLElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const placed = placement === 'stage';
  const hidden = placement === 'hidden';
  const loading = win.load === 'loading';
  /** Header setiap jendela yang tampil bisa diseret: samping = geser seluruh layar (semua perangkat),
   *  bawah = perkecil (ponsel). */
  const swipeable = placed && !flight;

  // ================= animasi (Web Animations API, transform + opacity saja, seperti cutefish)
  /** Kotak yang sekarang terpasang di style (left/top/width/height), koordinat lapisan. */
  const laid = useRef<Box | null>(null);
  const wasHidden = useRef(hidden);
  const flightKey = useRef<number | null>(null);
  const box = boxOf(target);

  useLayoutEffect(() => {
    const el = elRef.current!;
    const prev = laid.current;
    laid.current = box;
    const prevHidden = wasHidden.current;
    wasHidden.current = hidden;
    const running = el.getAnimations().length > 0;
    // kotak & opasitas yang terlihat di frame ini, dihitung sebelum animasi lama dibatalkan
    const seen = prev ? (running ? visualOf(el, prev) : { box: prev, opacity: prevHidden ? 0 : 1 }) : null;

    // ---- morph buka / minimize (flight baru untuk jendela ini)
    if (flight && flight.key !== flightKey.current) {
      flightKey.current = flight.key;
      const key = flight.key;
      // rect flight di viewport → koordinat lapisan (lapisan bisa sedang bergeser)
      const dx = parentX(el);
      const toLayer = (r: Flight['from']): Box => ({ left: r.left - dx, top: r.top, width: r.width, height: r.height });
      const opening = flight.phase === 'opening';
      // interupsi (mis. minimize saat masih membuka): berangkat dari yang terlihat, tanpa lompatan
      const continuing = running && seen && !prevHidden;
      const start = continuing ? seen.box : opening ? toLayer(flight.from) : (seen?.box ?? box);
      const end = opening ? box : toLayer(flight.to);
      const o0 = continuing ? seen.opacity : opening ? 0.2 : 1;
      cancelAnimations(el);
      el.style.transformOrigin = '0 0';
      const a = el.animate(
        [
          { opacity: o0, transform: boxTransform(box, start), visibility: 'visible' },
          { opacity: opening ? 1 : 0, transform: opening ? IDENTITY : boxTransform(box, end), visibility: 'visible' },
        ],
        { duration: opening ? WINDOW_MORPH.openMs : WINDOW_MORPH.closeMs, easing: EASE },
      );
      let done = false;
      const land = () => {
        if (done) return;
        done = true;
        wm.landed(key); // kunci basi diabaikan reducer
      };
      a.onfinish = land;
      window.setTimeout(land, SAFETY_MS);
      return;
    }
    if (!flight) flightKey.current = null;
    if (flight) return; // flight yang sama masih berjalan: biarkan

    if (!prev || reduced || instant) {
      // pertama dipasang / reduced motion: cukup crossfade
      if (!prev && !hidden) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: WINDOW_MORPH.reducedFadeMs });
      else if (reduced && prevHidden !== hidden) fade(el, hidden, WINDOW_MORPH.reducedFadeMs);
      else if (instant && running) cancelAnimations(el);
      return;
    }
    // ---- muncul/hilang tanpa morph (fokus ke jendela yang diperkecil, dsb.)
    if (prevHidden !== hidden) {
      fade(el, hidden, FADE_MS);
      return;
    }
    if (hidden) return;
    // ---- FLIP: tata letak berubah (app lain dibuka/ditutup, perbesar, tukar tempat): ukuran dipasang
    //      sekali, lalu transform membawa jendela dari kotak yang terlihat ke kotak barunya
    const from = seen!.box;
    if (sameBox(from, box)) {
      if (running && sameBox(prev, box)) return; // animasi menuju kotak ini sudah berjalan
      cancelAnimations(el);
      return;
    }
    cancelAnimations(el);
    el.style.transformOrigin = '0 0';
    el.animate([{ transform: boxTransform(box, from), opacity: seen!.opacity }, { transform: IDENTITY, opacity: 1 }], {
      duration: WINDOW_MORPH.layoutMs,
      easing: EASE,
    });
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [flight?.key, box.left, box.top, box.width, box.height, hidden]);

  // ---- ditutup: pudar + mengecil ke 0.85 di tempatnya (cutefish), lalu DOM dilepas
  const [isPresent, safeToRemove] = usePresence();
  useEffect(() => {
    if (isPresent) return;
    const el = elRef.current;
    const laidBox = laid.current;
    if (!el || !laidBox || hidden) {
      safeToRemove?.();
      return;
    }
    const { box: v, opacity } = visualOf(el, laidBox);
    cancelAnimations(el);
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      safeToRemove?.();
    };
    const k = WINDOW_CLOSE.scale;
    const shrunk: Box = { left: v.left + (v.width * (1 - k)) / 2, top: v.top + (v.height * (1 - k)) / 2, width: v.width * k, height: v.height * k };
    el.style.transformOrigin = '0 0';
    const a = reduced
      ? el.animate([{ opacity }, { opacity: 0 }], { duration: WINDOW_MORPH.reducedFadeMs, fill: 'forwards' })
      : el.animate(
          [
            { opacity, transform: boxTransform(laidBox, v) },
            { opacity: 0, transform: boxTransform(laidBox, shrunk) },
          ],
          { duration: WINDOW_CLOSE.ms, easing: EASE, fill: 'forwards' },
        );
    a.onfinish = finish;
    const t = window.setTimeout(finish, WINDOW_CLOSE.ms + 300);
    return () => window.clearTimeout(t);
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [isPresent]);

  // ================= ubah ukuran jendela tunggal lewat tepi/sudut: langsung ke style per frame,
  // disimpan (setCustomSize) saat dilepas
  const [held, setHeld] = useState<ResizeEdge | null>(null);
  const resize = useRef<{ id: number; edge: ResizeEdge; sx: number; sy: number; px: number; py: number; start: Rect; last: Rect; raf: number } | null>(null);
  /** kotak viewport → koordinat lapisan, lalu langsung ke style */
  const place = (r: Rect) => {
    const el = elRef.current!;
    const b: Box = { left: r.x - trackX, top: r.y, width: r.w, height: r.h };
    el.style.left = `${b.left}px`;
    el.style.top = `${b.top}px`;
    el.style.width = `${b.width}px`;
    el.style.height = `${b.height}px`;
    laid.current = b;
  };
  const onResizeDown = (e: ReactPointerEvent<HTMLElement>, edge: ResizeEdge) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    cancelAnimations(elRef.current!);
    const start = { x: target.x + trackX, y: target.y, w: target.w, h: target.h };
    resize.current = { id: e.pointerId, edge, sx: e.clientX, sy: e.clientY, px: e.clientX, py: e.clientY, start, last: start, raf: 0 };
    setHeld(edge);
    if (!focused) wm.focus(win.id);
  };
  const resizeStep = (r: NonNullable<typeof resize.current>) => {
    r.last = resizeRect(r.start, r.edge, r.px - r.sx, r.py - r.sy, bounds);
    place(r.last);
  };
  const onResizeMove = (e: ReactPointerEvent<HTMLElement>) => {
    const r = resize.current;
    if (!r || r.id !== e.pointerId) return;
    r.px = e.clientX;
    r.py = e.clientY;
    if (!r.raf)
      r.raf = requestAnimationFrame(() => {
        r.raf = 0;
        resizeStep(r);
      });
  };
  const onResizeUp = (e: ReactPointerEvent<HTMLElement>) => {
    const r = resize.current;
    if (!r || r.id !== e.pointerId) return;
    resize.current = null;
    cancelAnimationFrame(r.raf);
    resizeStep(r);
    setHeld(null);
    if (!sameRect(r.last, r.start)) wm.setCustomSize(win.id, r.last);
  };

  // ================= seret header: desktop = atur posisi (bebas dua sumbu); ponsel = samping pindah layar,
  // bawah perkecil. Gerak jendela ditulis langsung ke transform satu kali per frame.
  /** Desktop: jendela sedang diseret (di atas jendela lain). */
  const [free, setFree] = useState(false);
  /** Header sedang diseret: iframe tidak boleh mencuri pointer. */
  const [dragging, setDragging] = useState(false);
  const gesture = useRef<Gesture | null>(null);
  /** Seretan baru saja selesai (arah sempat terkunci): telan klik yang menyusul pointerup. */
  const draggedRef = useRef(false);

  const shift = (g: Gesture) => {
    const el = elRef.current!;
    el.style.transform = g.ox || g.oy ? `translate(${g.ox}px, ${g.oy}px)` : '';
  };
  /** Lepas pergeseran seret: jendela meluncur dari posisinya sekarang kembali ke kotaknya (atau ke kotak baru). */
  const release = (g: Gesture) => {
    const el = elRef.current!;
    el.style.transform = '';
    const b = laid.current;
    if (!b || (!g.ox && !g.oy) || reduced) return;
    el.style.transformOrigin = '0 0';
    el.animate([{ transform: `translate(${g.ox}px, ${g.oy}px) scale(1, 1)` }, { transform: IDENTITY }], { duration: WINDOW_MORPH.layoutMs, easing: EASE });
  };

  const onHeaderDown = (e: ReactPointerEvent<HTMLElement>) => {
    if (!swipeable || e.button !== 0 || (e.target as Element).closest(NO_DRAG)) return;
    // desktop tanpa jendela/layar lain: tidak ada yang bisa diatur
    if (!mobile && !arrange) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    cancelAnimations(elRef.current!);
    gesture.current = { pointerId: e.pointerId, cx: e.clientX, cy: e.clientY, sx: e.clientX, sy: e.clientY, axis: null, dx: 0, dy: 0, t: e.timeStamp, v: 0, ox: 0, oy: 0, raf: 0 };
    setDragging(true);
  };

  const onMove = (e: ReactPointerEvent<HTMLElement>) => {
    const g = gesture.current;
    if (!g || e.pointerId !== g.pointerId) return;
    const dx = e.clientX - g.sx;
    const dy = e.clientY - g.sy;
    g.cx = e.clientX;
    g.cy = e.clientY;
    // desktop: atur posisi — jendela mengikuti kursor bebas (dua sumbu)
    if (!mobile) {
      if (!g.axis) {
        if (Math.hypot(dx, dy) < SWIPE_LOCK) return;
        g.axis = 'x'; // tanda "sudah diseret" (untuk menelan klik susulan)
        setFree(true);
      }
      g.ox = dx;
      g.oy = dy;
      if (!g.raf)
        g.raf = requestAnimationFrame(() => {
          g.raf = 0;
          shift(g);
          wm.dragHover(win.id, g.cx, g.cy);
        });
      return;
    }
    if (!g.axis) {
      if (Math.hypot(dx, dy) < SWIPE_LOCK) return;
      g.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    }
    const dt = Math.max(1, e.timeStamp - g.t);
    g.v = g.axis === 'y' ? (dy - g.dy) / dt : (dx - g.dx) / dt;
    g.t = e.timeStamp;
    g.dx = dx;
    g.dy = dy;
    if (g.axis === 'x') wm.dragScreen(dx);
    else {
      // tarik ke bawah (ponsel) memindahkan jendela ini saja; ke atas diberi tahanan karet
      g.oy = dy > 0 ? dy : dy * 0.15;
      if (!g.raf)
        g.raf = requestAnimationFrame(() => {
          g.raf = 0;
          shift(g);
        });
    }
  };

  const end = (commit: boolean) => {
    const g = gesture.current;
    if (!g) return;
    gesture.current = null;
    cancelAnimationFrame(g.raf);
    setDragging(false);
    if (g.axis) {
      draggedRef.current = true;
      // tidak ada klik yang menyusul (mis. pointercancel): jangan telan klik berikutnya yang sungguhan
      window.setTimeout(() => (draggedRef.current = false), 0);
    }
    if (!mobile) {
      setFree(false);
      release(g);
      if (g.axis) wm.dragDrop(win.id, g.cx, g.cy, !commit);
      return;
    }
    if (g.axis === 'x') {
      // ponsel: geser ke kiri = layar berikutnya, ke kanan = sebelumnya (App memutuskan dari jarak & kecepatan)
      wm.endScreenDrag(g.dx, g.v * 1000, !commit);
      return;
    }
    release(g);
    if (commit && g.axis === 'y' && (g.dy > SWIPE_DOWN_MIN || (g.dy > SWIPE_DOWN_MIN / 2 && g.v > FLICK_SPEED))) {
      wm.minimize(win.id);
    }
  };

  const onUp = (e: ReactPointerEvent<HTMLElement>) => {
    if (gesture.current?.pointerId === e.pointerId) end(true);
  };

  // jendela berhenti bisa di-swipe di tengah gesture (Esc, pindah layar): akhiri tanpa aksi
  const endRef = useRef(end);
  useEffect(() => {
    endRef.current = end;
  });
  useEffect(() => {
    if (!swipeable && gesture.current) endRef.current(false);
  }, [swipeable]);

  // Placeholder tidak boleh menggantung selamanya bila koneksi iframe tak pernah selesai
  // (Chrome & Safari tetap memicu load untuk halaman galat/X-Frame-Options; ini untuk yang hang).
  useEffect(() => {
    if (!loading) return;
    const t = window.setTimeout(() => wm.markReady(win.id), LOAD_TIMEOUT_MS);
    return () => clearTimeout(t);
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, win.nonce]);

  // Bridge pintasan: aplikasi Cassandra satu origin, jadi keydown di dalam iframe bisa didengar langsung.
  const keyRef = useRef(onFrameKey);
  const focusSelf = useRef(() => {});
  useEffect(() => {
    keyRef.current = onFrameKey;
    focusSelf.current = () => wm.focus(win.id);
  });
  const attachBridge = () => {
    try {
      const w = frameRef.current?.contentWindow;
      w?.addEventListener('keydown', (e) => {
        // aplikasi sudah memakai tombol ini (mis. Esc menutup dialognya sendiri): jangan ikut menciutkan jendela
        if (e.defaultPrevented) return;
        keyRef.current(e, win.id);
      });
      // aplikasi satu origin: ketukan di dalamnya langsung memfokus jendela ini (tanpa menunggu polling)
      w?.addEventListener('pointerdown', () => focusSelf.current());
    } catch {
      /* lintas-origin: pintasan tidak diteruskan, Tab tetap bisa keluar */
    }
  };

  const interacting = !!held || dragging;

  return (
    <section
      ref={elRef}
      className={`stage-window ${placed ? 'is-placed' : ''} ${focused ? 'is-focused is-active' : ''} ${split ? 'is-split' : ''} ${placement !== 'stage' ? 'is-hidden' : ''} ${swipeable && (mobile ? canSwitch : arrange) ? 'is-swipeable' : ''} ${free ? 'is-dragging' : ''} ${dropTarget ? 'is-drop-target' : ''} ${resizable ? 'is-resizable' : ''} ${interacting ? 'is-interacting' : ''} ${peekTo !== null ? 'is-peek' : ''}`}
      data-app={win.id}
      aria-label={app.name}
      aria-hidden={!placed || undefined}
      inert={!placed}
      // klik/ketuk di mana pun di jendela (header, tepi) memfokusnya; klik di dalam iframe
      // ditangani App lewat window blur
      onPointerDownCapture={() => placed && !focused && wm.focus(win.id)}
      // klik yang dibuat browser saat seretan header dilepas bukan ketukan pada jendela yang mengintip
      onClickCapture={(e) => {
        if (!draggedRef.current) return;
        draggedRef.current = false;
        e.stopPropagation();
      }}
      onClick={peekTo !== null ? () => wm.goToScreen(peekTo) : undefined}
      // posisi & ukuran dipasang langsung (sekali per perubahan); gerakannya animasi transform di atas
      style={{
        left: box.left,
        top: box.top,
        width: box.width,
        height: box.height,
        borderRadius: mobile && placed && expanded && focused ? 0 : mobile ? 14 : 18,
        opacity: hidden ? 0 : 1,
        visibility: hidden ? 'hidden' : undefined,
        zIndex: free ? 33 : flight || (focused && expanded) ? 31 : placed ? 30 : 20,
      }}
    >
      <div className="window-inner" inert={!placed}>
        <header
          className="window-header"
          onPointerDown={onHeaderDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onLostPointerCapture={onUp}
        >
          {swipeable && (mobile ? canSwitch : arrange) && <span className="swipe-grabber" aria-hidden />}
          {/* kontrol jendela sama di desktop & ponsel; di ponsel jendela selalu penuh, jadi tanpa tombol perbesar */}
          <div className="traffic" role="group" aria-label="Kontrol jendela">
            <button type="button" className="tl tl-close" aria-label="Tutup" title="Tutup" onClick={() => wm.close(win.id)}>
              <Icon name="close" size={16} />
            </button>
            <button type="button" className="tl tl-min" aria-label="Perkecil ke bar" title="Perkecil ke bar (Esc)" onClick={() => wm.minimize(win.id)}>
              <Icon name="minus" size={16} />
            </button>
            <button
              type="button"
              className="tl tl-max"
              aria-label={expanded && focused ? 'Kembali ke grid' : 'Penuhi layar'}
              title={expanded && focused ? 'Kembali ke grid' : 'Penuhi layar'}
              onClick={() => wm.toggleExpand(win.id)}
            >
              <Icon name={expanded && focused ? 'shrink' : 'expand'} size={16} />
            </button>
          </div>

          <div className="window-title">
            <AppTile id={app.id} size={20} />
            <span>{app.name}</span>
          </div>

          <div className="hdr-actions">
            <button type="button" className="hdr-btn" aria-label="Muat ulang" title="Muat ulang" onClick={() => wm.refresh(win.id)}>
              <Icon name="refresh" />
            </button>
            <a className="hdr-btn" href={app.url} target="_blank" rel="noopener" aria-label="Buka di tab baru" title="Buka di tab baru">
              <Icon name="external" />
            </a>
          </div>

          <motion.div
            className="loading-bar"
            aria-hidden
            // mulai dari 0 (dulu initial={false} langsung menampilkan 90 %, animasinya tak pernah jalan)
            initial={{ scaleX: 0, opacity: 1 }}
            // scaleX (komposit) bukan width (layout tiap frame selama 2,4 s)
            style={{ originX: 0 }}
            animate={loading ? { scaleX: 0.9, opacity: 1 } : { scaleX: 1, opacity: 0 }}
            transition={loading ? { duration: 2.4, ease: [0.2, 0, 0, 1] } : { duration: 0.35 }}
            key={win.nonce}
          />
        </header>

        <div className="window-body" aria-busy={loading}>
          {app.embedMode === 'iframe' ? (
            <>
              <iframe
                key={win.nonce}
                ref={frameRef}
                src={app.url}
                title={app.name}
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals"
                onLoad={() => {
                  attachBridge();
                  wm.markReady(win.id);
                }}
                className={loading ? 'is-loading' : ''}
              />
              {loading && (
                <div className="frame-placeholder">
                  <AppTile id={app.id} size={72} />
                  <span className="sr-only">Memuat {app.name}…</span>
                </div>
              )}
            </>
          ) : (
            <div className="preview-card">
              <AppTile id={app.id} size={88} />
              <h2>{app.name}</h2>
              <p>{app.tagline}</p>
              <a className="btn-primary" href={app.url} target="_blank" rel="noopener">
                Buka di tab baru
              </a>
            </div>
          )}
        </div>
      </div>

      {resizable &&
        placed &&
        !flight &&
        EDGES.map((edge) => (
          <span
            key={edge}
            className={`rz rz-${edge} ${held === edge ? 'is-held' : ''}`}
            aria-hidden
            style={{ cursor: CURSOR[edge] }}
            onPointerDown={(e) => onResizeDown(e, edge)}
            onPointerMove={onResizeMove}
            onPointerUp={onResizeUp}
            onPointerCancel={onResizeUp}
          >
            {ARC[edge] && (
              <svg className="rz-arc" viewBox="0 0 36 36">
                <path d={ARC[edge]} stroke="currentColor" strokeWidth={5} strokeLinecap="round" fill="none" />
              </svg>
            )}
          </span>
        ))}
    </section>
  );
}

/** Jendela muncul/hilang di tempat dengan crossfade; `visibility` ditahan terlihat selama memudar keluar. */
function fade(el: HTMLElement, out: boolean, ms: number) {
  cancelAnimations(el);
  el.animate(
    out
      ? [
          { opacity: 1, visibility: 'visible' },
          { opacity: 0, visibility: 'visible' },
        ]
      : [{ opacity: 0 }, { opacity: 1 }],
    { duration: ms },
  );
}
