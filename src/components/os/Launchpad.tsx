import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { apps } from '../../config/apps.config';
import { EASE, WINDOW_MORPH } from '../../config/motion';
import type { AppId } from '../../types/os';
import { Split } from '../ui/SplitText';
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
  /** Layar sambut masih menutupi desktop: tidak bisa difokus, ajakan beranimasi saat terbuka. */
  veiled: boolean;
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

export const Launchpad = memo(LaunchpadView);

function LaunchpadView({ dim, running, reduced, onLaunch, registerTile, veiled }: Props) {
  const hidden = dim !== 'none' || veiled;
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
        transform: dim !== 'none' && !reduced ? 'scale(0.98)' : 'scale(1)',
        transition: `opacity ${reduced ? WINDOW_MORPH.reducedFadeMs : WINDOW_MORPH.openMs}ms ${EASE}, transform ${WINDOW_MORPH.openMs}ms ${EASE}`,
      }}
    >
      <section className="hero">
        {/* wordmark & sapaan ada di layar sambut (Welcome); judul halaman tetap untuk pembaca layar */}
        <h1 className="sr-only">cassandra.suite</h1>

        {/* dipasang ulang saat layar sambut terbuka, supaya huruf ajakan masuk di depan mata */}
        <p key={veiled ? 'veiled' : 'shown'} className="prompt" lang="en">
          <Split text={PROMPT} delay={veiled ? 420 : 120} />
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
