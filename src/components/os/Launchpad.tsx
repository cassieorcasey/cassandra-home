import { Fragment, memo, useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { apps } from '../../config/apps.config';
import { EASE, WINDOW_MORPH } from '../../config/motion';
import type { AppId } from '../../types/os';
import { RotatingGreeting } from '../ui/RotatingGreeting';
import { Squiggle } from '../ui/Squiggle';
import { clampPos, defaultLayout, DESK_KEY, parseLayout, serializeLayout, type DeskLayout, type DeskPos } from '../../lib/desk';
import { DeskIcon, DESK_ICON_BOX } from './DeskIcon';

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
  running: Set<string>;
  reduced: boolean;
  onLaunch: (id: AppId) => void;
  registerTile: (id: AppId, el: HTMLElement | null) => void;
}

const PROMPT = 'Which app are you opening today?';

/** Ponsel / layar sentuh: ikon tersusun sebagai grid tenang tanpa seret. */
const GRID_QUERY = '(max-width: 767px), (pointer: coarse)';
const subscribeGrid = (cb: () => void) => {
  const m = window.matchMedia(GRID_QUERY);
  m.addEventListener('change', cb);
  return () => m.removeEventListener('change', cb);
};
const gridNow = () => window.matchMedia(GRID_QUERY).matches;

/** Susunan ikon tersimpan; diblokir, rusak, atau tidak lengkap → susunan bawaan. */
function readLayout(ids: readonly AppId[]): DeskLayout {
  try {
    return parseLayout(localStorage.getItem(DESK_KEY), ids) ?? defaultLayout();
  } catch {
    return defaultLayout();
  }
}
function saveLayout(l: DeskLayout) {
  try {
    localStorage.setItem(DESK_KEY, serializeLayout(l));
  } catch {
    /* penyimpanan diblokir: susunan hanya berlaku selama halaman terbuka */
  }
}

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

function LaunchpadView({ dim, running, reduced, onLaunch, registerTile }: Props) {
  const hidden = dim !== 'none';
  // fitur unggulan di depan, sisanya mengikuti urutan registri
  const ordered = [...apps.filter((a) => a.featured), ...apps.filter((a) => !a.featured)];

  // ---- area desk: ikon diletakkan bebas (desktop + mouse) dan posisinya diingat
  const free = !useSyncExternalStore(subscribeGrid, gridNow, () => false);
  const [layout, setLayout] = useState<DeskLayout>(() => readLayout(apps.map((a) => a.id)));
  const dirty = useRef(false);
  useEffect(() => {
    if (!dirty.current) return;
    dirty.current = false;
    saveLayout(layout);
  }, [layout]);
  const areaRef = useRef<HTMLDivElement>(null);
  const [area, setArea] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = areaRef.current;
    if (!el || !free) return;
    const measure = () => setArea((a) => (a.w === el.clientWidth && a.h === el.clientHeight ? a : { w: el.clientWidth, h: el.clientHeight }));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [free]);
  const getArea = useCallback(() => {
    const el = areaRef.current;
    return el ? { w: el.clientWidth, h: el.clientHeight } : { w: 0, h: 0 };
  }, []);
  const place = useCallback((id: AppId, pos: DeskPos) => {
    dirty.current = true;
    setLayout((l) => ({ ...l, [id]: pos }));
  }, []);
  // layar berubah ukuran / diputar: posisi dijepit kembali ke dalam area (tidak disimpan)
  const posOf = (id: AppId) => (area.w > 0 ? clampPos(layout[id], area, DESK_ICON_BOX) : layout[id]);

  return (
    <main
      className="launchpad"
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

        <section className="quick-apps" aria-label="Vault" lang="en">
          {/* urutan DOM tetap urutan app: Tab & pembaca layar lurus Lemma → Wishy, apa pun posisi visualnya */}
          <div ref={areaRef} className={free ? 'quick-apps-grid is-free' : 'quick-apps-grid'}>
            {ordered.map((app, i) => (
              <DeskIcon
                key={app.id}
                app={app}
                index={i}
                running={running.has(app.id)}
                onLaunch={onLaunch}
                registerTile={registerTile}
                pos={posOf(app.id)}
                free={free}
                getArea={getArea}
                onPlace={place}
              />
            ))}
          </div>
        </section>
      </section>
    </main>
  );
}
