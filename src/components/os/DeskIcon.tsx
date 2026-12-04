import { memo, useRef } from 'react';
import { clampPos, isDrag, type DeskPos } from '../../lib/desk';
import type { AppId, CassandraApp } from '../../types/os';
import { SpaceCard } from './SpaceCard';

/** Kotak yang dijaga tetap di dalam area desk: lebar kartu (ikon 72 + 20). */
export const DESK_ICON_BOX = 92;
/** Setengah lebar kartu dan setengah tinggi wajah ikon: titik posisi = pusat wajah. */
const HALF_W = 46;
const HALF_FACE = 36;

interface Props {
  app: CassandraApp;
  index: number;
  running: boolean;
  onLaunch: (id: AppId) => void;
  registerTile: (id: AppId, el: HTMLElement | null) => void;
  /** Posisi (pecahan area, sudah dijepit). */
  pos: DeskPos;
  /** Desktop dengan mouse: posisi bebas dan bisa diseret. Selain itu grid biasa. */
  free: boolean;
  /** Ukuran area desk saat ini (px). */
  getArea: () => { w: number; h: number };
  /** Ikon dilepas di posisi baru. */
  onPlace: (id: AppId, pos: DeskPos) => void;
}

type Drag = { pointer: number; x0: number; y0: number; dx: number; dy: number; on: boolean };

/** `left/top` posisi diam (tanpa transform, supaya getBoundingClientRect wajah ikon akurat). */
const leftOf = (p: DeskPos) => `calc(${(p.x * 100).toFixed(3)}% - ${HALF_W}px)`;
const topOf = (p: DeskPos) => `calc(${(p.y * 100).toFixed(3)}% - ${HALF_FACE}px)`;

/**
 * Ikon desktop Vault: kartu SpaceCard (logo asli, jangkar morph .app-card-face) yang diletakkan
 * bebas di area desk dan bisa diseret dengan mouse/pen. Seret ditulis langsung ke style sekali per
 * frame; React baru diberi tahu saat dilepas. Klik di bawah ambang isDrag tetap membuka app.
 */
export const DeskIcon = memo(function DeskIcon({ app, index, running, onLaunch, registerTile, pos, free, getArea, onPlace }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const raf = useRef(0);
  /** Seret baru selesai: klik yang menyusul tidak boleh membuka app. */
  const swallow = useRef(false);

  const reset = (el: HTMLElement) => {
    cancelAnimationFrame(raf.current);
    raf.current = 0;
    el.style.transform = '';
    el.classList.remove('is-dragging');
  };

  const end = (el: HTMLElement, commit: boolean) => {
    const d = drag.current;
    drag.current = null;
    if (!d || !d.on) return;
    swallow.current = true;
    if (commit) {
      const area = getArea();
      if (area.w > 0 && area.h > 0) {
        const next = clampPos({ x: (pos.x * area.w + d.dx) / area.w, y: (pos.y * area.h + d.dy) / area.h }, area, DESK_ICON_BOX);
        // tulis posisi baru langsung supaya tidak ada satu frame di posisi lama sebelum React render
        el.style.left = leftOf(next);
        el.style.top = topOf(next);
        reset(el);
        onPlace(app.id, next);
        return;
      }
    }
    reset(el);
  };

  return (
    <div
      ref={ref}
      className="desk-icon"
      data-app={app.id}
      style={free ? { left: leftOf(pos), top: topOf(pos) } : undefined}
      onPointerDown={(e) => {
        swallow.current = false;
        if (!free || e.button !== 0 || e.pointerType === 'touch') return;
        drag.current = { pointer: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, on: false };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        const el = ref.current;
        if (!d || !el || e.pointerId !== d.pointer) return;
        d.dx = e.clientX - d.x0;
        d.dy = e.clientY - d.y0;
        if (!d.on) {
          if (!isDrag(d.dx, d.dy)) return;
          d.on = true;
          el.setPointerCapture(e.pointerId);
          el.classList.add('is-dragging');
        }
        // digabung per frame: pointermove bisa datang lebih sering dari frame layar
        if (!raf.current) {
          raf.current = requestAnimationFrame(() => {
            raf.current = 0;
            const q = drag.current;
            if (q) el.style.transform = `translate(${q.dx}px, ${q.dy}px)`;
          });
        }
      }}
      onPointerUp={(e) => end(e.currentTarget, true)}
      onPointerCancel={(e) => end(e.currentTarget, false)}
      onLostPointerCapture={(e) => {
        if (e.target === e.currentTarget) end(e.currentTarget, true);
      }}
      onClickCapture={(e) => {
        if (!swallow.current) return;
        swallow.current = false;
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <SpaceCard app={app} index={index} running={running} onLaunch={onLaunch} registerTile={registerTile} />
    </div>
  );
});
