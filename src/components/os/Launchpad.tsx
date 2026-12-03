import { Fragment, memo, useCallback, useEffect, useRef, useState } from 'react';
import { apps } from '../../config/apps.config';
import { EASE, WINDOW_MORPH } from '../../config/motion';
import { clearExitOnRestore } from '../../lib/leave';
import type { AppId } from '../../types/os';
import { RotatingGreeting } from '../ui/RotatingGreeting';
import { Squiggle } from '../ui/Squiggle';
import { SpaceCard } from './SpaceCard';
import { ToolsGate } from './ToolsGate';

/**
 * Keadaan Launchpad di belakang jendela:
 * - 'none': tampil penuh (tidak ada jendela aktif).
 * - 'dim': redup tipis (0.65, skala 0.98) selama morph membuka, memberi fokus ke jendela.
 * - 'away': tersembunyi setelah jendela mendarat, supaya tidak bertabrakan dengan
 *   jendela desktop yang ukurannya diubah.
 */
export type LaunchpadDim = 'none' | 'dim' | 'away';

interface Props {
  dim: LaunchpadDim;
  /** Multitask Bar tampil di bawah: Home menyisakan ruang untuknya. */
  barShown: boolean;
  running: Set<string>;
  reduced: boolean;
  onLaunch: (id: AppId) => void;
  registerTile: (id: AppId, el: HTMLElement | null) => void;
}

const PROMPT = 'Which app are you opening today?';

/** Warna gradasi wordmark di posisi t (0..1): --brand-a → --brand-m (55%) → --brand-b. */
function gradientAt(t: number) {
  const M = 0.55;
  return t <= M
    ? `color-mix(in oklab, var(--brand-a), var(--brand-m) ${Math.round((t / M) * 100)}%)`
    : `color-mix(in oklab, var(--brand-m), var(--brand-b) ${Math.round(((t - M) / (1 - M)) * 100)}%)`;
}

/**
 * Teks dipecah per huruf untuk animasi masuk; pembaca layar membaca teks utuh.
 * Huruf dikelompokkan per kata (.split-word, nowrap) sehingga baris hanya boleh patah di
 * spasi antarkata, bukan di antara dua huruf inline-block (dulu "toda / y?" di 320 px).
 * Indeks --i tetap dihitung atas seluruh teks (spasi ikut) agar urutan animasi tidak berubah.
 */
function Split({ text, delay = 160, gradient = false }: { text: string; delay?: number; gradient?: boolean }) {
  const chars = [...text];
  const n = chars.length;
  const words: { start: number; chars: string[] }[] = [];
  chars.forEach((c, i) => {
    if (c === ' ') return;
    const last = words[words.length - 1];
    if (last && last.start + last.chars.length === i) last.chars.push(c);
    else words.push({ start: i, chars: [c] });
  });
  return (
    <>
      <span className="split" aria-hidden>
        {words.map((w, wi) => (
          <Fragment key={w.start}>
            {wi > 0 && ' '}
            <span className="split-word">
              {w.chars.map((c, j) => {
                const i = w.start + j;
                return (
                  <span
                    key={i}
                    className="ch"
                    style={
                      {
                        '--i': i,
                        '--d0': `${delay}ms`,
                        // gradasi per huruf: tetap utuh selama tiap huruf beranimasi sendiri-sendiri
                        ...(gradient && { color: gradientAt(i / Math.max(1, n - 1)) }),
                      } as React.CSSProperties
                    }
                  >
                    {c}
                  </span>
                );
              })}
            </span>
          </Fragment>
        ))}
      </span>
      <span className="sr-only">{text}</span>
    </>
  );
}

export const Launchpad = memo(LaunchpadView);

function LaunchpadView({ dim, barShown, running, reduced, onLaunch, registerTile }: Props) {
  const hidden = dim !== 'none';
  // fitur unggulan di depan, sisanya mengikuti urutan registri
  const ordered = [...apps.filter((a) => a.featured), ...apps.filter((a) => !a.featured)];
  // tab Tools = pintu ke desktop Tools (/tools/), lewat dialog pengalihan
  // seperti cutefish, dialog langsung muncul saat Home dibuka; kecuali datang dari halaman Tools,
  // supaya pengunjung yang kembali tidak terlempar lagi ke sana
  const [gate, setGate] = useState(() => !document.referrer.includes(`${import.meta.env.BASE_URL}tools/`));
  const toolsTab = useRef<HTMLButtonElement>(null);
  const closeGate = useCallback(() => {
    setGate(false);
    toolsTab.current?.focus();
  }, []);
  // kembali dari Tools lewat tombol Back: halaman dipulihkan dari bfcache lengkap dengan dialognya
  // dan sisa fade-out sebelum pindah (yang terakhir dibuang clearExitOnRestore)
  useEffect(() => clearExitOnRestore(), []);
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) setGate(false);
    };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, []);

  return (
    <main
      className={barShown ? 'launchpad has-bar' : 'launchpad'}
      inert={hidden}
      aria-hidden={hidden}
      // transisi CSS opacity + transform (compositor), kurva & durasi jendela cutefish
      style={{
        opacity: dim === 'away' ? 0 : dim === 'dim' ? 0.65 : 1,
        transform: hidden && !reduced ? 'scale(0.98)' : 'scale(1)',
        transition: `opacity ${reduced ? WINDOW_MORPH.reducedFadeMs : WINDOW_MORPH.openMs}ms ${EASE}, transform ${WINDOW_MORPH.openMs}ms ${EASE}`,
      }}
    >
      <section className="hero">
        <p className="greeting enter" style={{ '--d': '60ms' } as React.CSSProperties}>
          <RotatingGreeting paused={hidden} reduced={reduced} />
        </p>

        {/* seperti referensi: kedua bagian masuk bersamaan per huruf, rapat dari renggang */}
        <h1 className="title" aria-label="cassandra.suite">
          <span className="title-word">
            <Split text="cassandra" gradient />
            <Squiggle reduced={reduced} />
          </span>
          <span className="title-suffix">
            <Split text=".suite" />
          </span>
        </h1>

        <p className="prompt" lang="en">
          <Split text={PROMPT} delay={420} />
        </p>

        <div className="home-tabs enter" role="group" aria-label="Bagian" lang="en" style={{ '--d': '420ms' } as React.CSSProperties}>
          <button type="button" aria-pressed="true" className="home-tab is-active">
            Vault
          </button>
          <button ref={toolsTab} type="button" className="home-tab" aria-haspopup="dialog" onClick={() => setGate(true)}>
            Projects
          </button>
        </div>
        {gate && <ToolsGate reduced={reduced} onClose={closeGate} />}

        <section className="quick-apps" aria-label="Vault" lang="en">
          <div className="quick-apps-grid">
            {ordered.map((app, i) => (
              <SpaceCard
                key={app.id}
                app={app}
                index={i}
                running={running.has(app.id)}
                onLaunch={onLaunch}
                registerTile={registerTile}
              />
            ))}
          </div>
        </section>
      </section>
    </main>
  );
}
