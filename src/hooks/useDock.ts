import { useCallback, useEffect, useRef, useState } from 'react';
import { dockDeadline, dockInitial, dockStep, inEdgeZone, type DockEvent, type DockState } from '../lib/dock';

/** Geser ke atas sejauh ini dari tepi bawah (sentuhan) memunculkan bar. */
const SWIPE_UP_MIN = 40;
/** Elemen yang sentuhannya tidak menurunkan bar. */
const KEEP_SEL = '.taskbar-slot, .dock-handle';

interface DockInput {
  sessions: number;
  visible: number;
  safeBottom: number;
}

/**
 * Lapisan React untuk auto-hide Multitask Bar: semua keputusan ada di `dockStep` (lib/dock.ts),
 * hook ini hanya mengirim event (hitungan jendela, kursor, sentuhan, fokus) dan menjadwalkan satu
 * timer ke tenggat terdekat. Hanya `shown` yang memicu render.
 */
export function useDock({ sessions, visible, safeBottom }: DockInput) {
  const machine = useRef<DockState>(dockInitial);
  const [machineShown, setMachineShown] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const safe = useRef(safeBottom);
  useEffect(() => {
    safe.current = safeBottom;
  }, [safeBottom]);

  // satu timer ke tenggat terdekat; jatuh tempo → event tick
  const send = useCallback(function step(e: DockEvent) {
    const next = dockStep(machine.current, e);
    machine.current = next;
    setMachineShown(next.shown);
    window.clearTimeout(timer.current);
    timer.current = undefined;
    const at = dockDeadline(next);
    if (at !== null) {
      timer.current = window.setTimeout(() => {
        timer.current = undefined;
        step({ type: 'tick', now: performance.now() });
      }, Math.max(0, at - performance.now()));
    }
  }, []);

  // hitungan sesi & jendela terlihat
  useEffect(() => {
    send({ type: 'counts', sessions, visible, now: performance.now() });
  }, [sessions, visible, send]);

  useEffect(() => {
    // kursor: digabung per frame (pointermove bisa lebih sering dari frame layar)
    let raf = 0;
    let lastY: number | null = null;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      lastY = e.clientY;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        if (lastY === null) return;
        const inZone = inEdgeZone(lastY, window.innerHeight, safe.current);
        const m = machine.current;
        if (inZone !== m.inZone) send({ type: 'pointer', inZone, onBar: m.onBar, now: performance.now() });
      });
    };
    // kursor keluar dari jendela browser: tidak lagi di zona tepi
    const onOut = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || e.relatedTarget) return;
      lastY = null;
      const m = machine.current;
      if (m.inZone) send({ type: 'pointer', inZone: false, onBar: m.onBar, now: performance.now() });
    };

    // sentuhan: geser ke atas yang dimulai di zona tepi bawah
    let startY: number | null = null;
    const onTouchStart = (e: TouchEvent) => {
      const t = e.touches[0];
      startY = t && e.touches.length === 1 && inEdgeZone(t.clientY, window.innerHeight, safe.current) ? t.clientY : null;
    };
    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (startY === null || !t) return;
      if (startY - t.clientY >= SWIPE_UP_MIN) {
        startY = null;
        send({ type: 'touch', reveal: true, now: performance.now() });
      }
    };
    const onTouchEnd = () => {
      startY = null;
    };
    // ketukan di luar bar & pegangan: bar yang dimunculkan sentuhan boleh turun lagi
    const onDown = (e: PointerEvent) => {
      if (!machine.current.touched) return;
      const t = e.target;
      if (t instanceof Element && t.closest(KEEP_SEL)) return;
      send({ type: 'touch', reveal: false, now: performance.now() });
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerout', onOut);
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true });
    window.addEventListener('pointerdown', onDown, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerout', onOut);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('pointerdown', onDown, true);
      window.clearTimeout(timer.current);
      timer.current = undefined;
    };
  }, [send]);

  const onPointerEnter = useCallback(
    (e: React.PointerEvent) => {
      if (e.pointerType === 'touch') return;
      send({ type: 'pointer', inZone: machine.current.inZone, onBar: true, now: performance.now() });
    },
    [send],
  );
  const onPointerLeave = useCallback(
    (e: React.PointerEvent) => {
      if (e.pointerType === 'touch') return;
      send({ type: 'pointer', inZone: machine.current.inZone, onBar: false, now: performance.now() });
    },
    [send],
  );
  // hanya fokus keyboard (:focus-visible) yang menahan bar: fokus yang dipindah program sesudah
  // klik mouse (mis. ke tab setelah perkecil) tidak boleh membuat bar menetap
  const onFocus = useCallback(
    (e: React.FocusEvent) => {
      const within = e.target instanceof Element && e.target.matches(':focus-visible');
      if (within !== machine.current.focused) send({ type: 'focus', within, now: performance.now() });
    },
    [send],
  );
  const onBlur = useCallback(
    (e: React.FocusEvent) => {
      const to = e.relatedTarget;
      if (to instanceof Node && e.currentTarget.contains(to)) return;
      if (machine.current.focused) send({ type: 'focus', within: false, now: performance.now() });
    },
    [send],
  );
  const reveal = useCallback(() => send({ type: 'touch', reveal: true, now: performance.now() }), [send]);

  // diturunkan seketika dari hitungan: memulihkan jendela (⌘K, tab, Esc) menampilkan bar pada render
  // yang sama, karena tabSlotRect menghitung kotak tab dengan asumsi bar menetap
  const shown = visible > 0 ? true : sessions === 0 ? false : machineShown;
  return {
    shown,
    /** pegangan tipis tampil: ada sesi berjalan tetapi bar tersembunyi */
    handle: sessions > 0 && !shown,
    /** dipasang di elemen `.taskbar-slot` */
    slotProps: { onPointerEnter, onPointerLeave, onFocus, onBlur },
    /** ketuk pegangan: munculkan bar */
    reveal,
  };
}
