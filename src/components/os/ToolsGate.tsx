import { motion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { leaveTo } from '../../lib/leave';
import { WAVE_D } from '../../lib/wave';

/** Lama hitung mundur sebelum pindah ke desktop Tools (cutefish memakai 5 dtk; kita 3). */
export const GATE_SECONDS = 3;
const TOOLS_URL = `${import.meta.env.BASE_URL}tools/`;
/** Animasi keluar dialog (gate-out 250 ms) + sedikit cadangan bila animationend tak datang. */
const CLOSE_FALLBACK_MS = 320;


/**
 * Dialog pengalihan ke desktop Tools (meniru tab "cutefishaep" di cutefish.my.id): garis
 * bergelombang terisi selama hitung mundur, lalu pindah halaman. Ditutup = batal.
 * Reduced motion: tanpa animasi dan tanpa pindah otomatis; hanya tombol.
 */
export function ToolsGate({ reduced, onClose }: { reduced: boolean; onClose: () => void }) {
  const [left, setLeft] = useState(GATE_SECONDS);
  // ditutup: dialog dan latar memudar keluar dulu (gate-out), baru induk melepasnya
  const [closing, setClosing] = useState(false);
  const goRef = useRef<HTMLButtonElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const leaving = useRef(false);
  const go = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    leaveTo(TOOLS_URL, reduced);
  }, [reduced]);
  const requestClose = () => {
    if (leaving.current) return;
    if (reduced) return onClose();
    setClosing(true);
  };
  // handler keydown dipasang sekali; selalu memanggil versi terbaru requestClose
  const requestCloseRef = useRef(requestClose);
  useEffect(() => {
    requestCloseRef.current = requestClose;
  });

  useEffect(() => {
    if (!closing) return;
    const t = window.setTimeout(onClose, CLOSE_FALLBACK_MS);
    return () => window.clearTimeout(t);
  }, [closing, onClose]);

  useEffect(() => {
    goRef.current?.focus();
    // muat halaman Tools lebih awal supaya pindahnya cepat
    const link = document.createElement('link');
    link.rel = 'prefetch';
    link.href = TOOLS_URL;
    document.head.appendChild(link);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // Esc milik dialog ini: jangan sampai ikut memperkecil jendela (handler Esc di App)
        e.stopImmediatePropagation();
        requestCloseRef.current();
      } else if (e.key === 'Tab') {
        // modal: fokus berputar di dalam dialog (keluar = bisa membuka app lalu terbawa redirect)
        const f = [...(boxRef.current?.querySelectorAll<HTMLElement>('button') ?? [])];
        if (!f.length) return;
        const i = f.indexOf(document.activeElement as HTMLElement);
        const n = e.shiftKey ? (i <= 0 ? f.length - 1 : i - 1) : i === f.length - 1 || i === -1 ? 0 : i + 1;
        e.preventDefault();
        f[n].focus();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        // Spotlight dibuka di atas dialog: batalkan pengalihan supaya tidak pindah halaman diam-diam
        requestCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      link.remove();
    };
  }, [onClose]);

  useEffect(() => {
    if (reduced || closing) return;
    const tick = window.setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    const done = window.setTimeout(go, GATE_SECONDS * 1000);
    return () => {
      window.clearInterval(tick);
      window.clearTimeout(done);
    };
  }, [reduced, closing, go]);

  return createPortal(
    <div
      className={closing ? 'gate-backdrop is-closing' : 'gate-backdrop'}
      onPointerDown={(e) => e.target === e.currentTarget && requestClose()}
    >
      <div
        ref={boxRef}
        className={closing ? 'gate is-closing' : 'gate'}
        onAnimationEnd={(e) => closing && e.target === e.currentTarget && onClose()}
        role="dialog" aria-modal="true" aria-labelledby="gate-title" aria-describedby="gate-text" lang="en">
        <h2 id="gate-title" className="gate-title">
          Tools
        </h2>
        <p id="gate-text" className="gate-text">
          You came to the right place! Taking you to my desk…
        </p>
        <div className="gate-row">
          <svg className="gate-wave" viewBox="0 0 300 18" preserveAspectRatio="none" aria-hidden>
            <path d={WAVE_D} className="gate-wave-track" />
            {!reduced && (
              <motion.path
                d={WAVE_D}
                className="gate-wave-fill"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: GATE_SECONDS, ease: 'linear' }}
              />
            )}
          </svg>
          {!reduced && (
            <span className="gate-count" aria-hidden>
              {left}s
            </span>
          )}
          <button ref={goRef} type="button" className="gate-go" onClick={go} aria-label="Buka desktop Tools sekarang" title="Buka sekarang">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
              <path d="M7 17 17 7M9 7h8v8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
        <button type="button" className="gate-later" onClick={requestClose}>
          Not now
        </button>
      </div>
    </div>,
    document.body,
  );
}
