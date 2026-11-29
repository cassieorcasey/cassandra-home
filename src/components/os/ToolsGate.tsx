import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { WAVE_D } from '../../lib/wave';

/** Lama hitung mundur sebelum pindah ke desktop Tools (cutefish memakai 5 dtk; kita 3). */
export const GATE_SECONDS = 3;
const TOOLS_URL = `${import.meta.env.BASE_URL}tools/`;

/**
 * Dialog pengalihan ke desktop Tools (meniru tab "cutefishaep" di cutefish.my.id): garis
 * bergelombang terisi selama hitung mundur, lalu pindah halaman. Ditutup = batal.
 * Reduced motion: tanpa animasi dan tanpa pindah otomatis; hanya tombol.
 */
export function ToolsGate({ reduced, onClose }: { reduced: boolean; onClose: () => void }) {
  const [left, setLeft] = useState(GATE_SECONDS);
  const goRef = useRef<HTMLButtonElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const go = () => window.location.assign(TOOLS_URL);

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
        onClose();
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
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      link.remove();
    };
  }, [onClose]);

  useEffect(() => {
    if (reduced) return;
    const tick = window.setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    const done = window.setTimeout(go, GATE_SECONDS * 1000);
    return () => {
      window.clearInterval(tick);
      window.clearTimeout(done);
    };
  }, [reduced]);

  return createPortal(
    <div className="gate-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={boxRef} className="gate" role="dialog" aria-modal="true" aria-labelledby="gate-title" aria-describedby="gate-text" lang="en">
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
        <button type="button" className="gate-later" onClick={onClose}>
          Not now
        </button>
      </div>
    </div>,
    document.body,
  );
}
