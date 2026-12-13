import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { apps } from '../../config/apps.config';
import { EASE, WINDOW_MORPH } from '../../config/motion';
import type { AppId, RectSnapshot } from '../../types/os';
import { Split } from '../ui/SplitText';
import { Squiggle } from '../ui/Squiggle';
import { usePerfLite } from '../../hooks/usePerfLite';
import { boxTransform, cancelAnimations, IDENTITY, sameBox, type Box } from '../../lib/flip';
import { HOME_MOTION } from '../../lib/homeMotion';
import { followStep, lightOffset, promptFor } from '../../lib/vault';
import { clampPos, defaultLayout, DESK_KEY, parseLayout, serializeLayout, type DeskLayout, type DeskPos } from '../../lib/desk';
import { DeskIcon, DESK_ICON_BOX } from './DeskIcon';
import { ContextMenu } from './ContextMenu';
import type { SuiteView } from './Island';
import { SuiteHome } from './SuiteHome';
import { menuItems, moveStep, type MenuItemId, type MenuTarget } from '../../lib/contextMenu';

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
  running: Set<AppId>;
  onLaunchGarden: (id: AppId, origin: RectSnapshot | null) => void;
  reduced: boolean;
  onLaunch: (id: AppId) => void;
  registerTile: (id: AppId, el: HTMLElement | null) => void;
  view: SuiteView;
  fromFlip?: boolean;
  flipFromRef?: RefObject<Map<AppId, Box> | null>;
  barShown: boolean;
  spotlight: boolean;
  onOpenVault: () => void;
  /** "Cari app" di menu wallpaper: buka Spotlight. */
  onSearch: () => void;
  /** App berjalan yang terakhir difokus (kilau tipis di ikonnya, namanya disebut di ajakan). */
  recentId: AppId | null;
}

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

function LaunchpadView({ dim, running, reduced, onLaunch, onLaunchGarden, registerTile, view, fromFlip = false, flipFromRef, barShown, spotlight, onOpenVault, onSearch, recentId }: Props) {
  const hidden = dim !== 'none' || spotlight;
  const padRef = useRef<HTMLElement>(null);
  const lite = usePerfLite();
  useLayoutEffect(() => {
    const pad = padRef.current;
    pad?.scrollTo(0, 0);
    const from = flipFromRef?.current ?? null;
    if (flipFromRef) flipFromRef.current = null;
    if (!pad || !from || from.size === 0 || reduced || lite || dim !== 'none') return;

    const itemSelector = view === 'vault' ? '.desk-icon[data-app]' : '.garden-nodes li[data-app]';
    const tileSelector = view === 'vault' ? '.app-card-face' : '.garden-node-mark .app-tile';
    const labelSelector = view === 'vault' ? '.app-card-name' : '.garden-node-label';
    let index = 0;

    for (const item of pad.querySelectorAll<HTMLElement>(itemSelector)) {
      const id = item.getAttribute('data-app') as AppId | null;
      const fromBox = id ? from.get(id) : undefined;
      const tile = item.querySelector<HTMLElement>(tileSelector);
      if (!fromBox || !tile) continue;
      const r = tile.getBoundingClientRect();
      const toBox: Box = { left: r.left, top: r.top, width: r.width, height: r.height };
      if (toBox.width <= 0 || toBox.height <= 0 || sameBox(fromBox, toBox)) continue;

      const delay = index * HOME_MOTION.flipStepMs;
      index += 1;
      cancelAnimations(tile);
      tile.animate(
        [
          { transform: boxTransform(toBox, fromBox), transformOrigin: '0 0' },
          { transform: IDENTITY, transformOrigin: '0 0' },
        ],
        { duration: HOME_MOTION.flipMs, delay, easing: EASE, fill: 'backwards' },
      );

      const label = item.querySelector<HTMLElement>(labelSelector);
      if (label) {
        cancelAnimations(label);
        label.animate(
          [
            { opacity: 0, transform: 'translateY(6px)' },
            { opacity: 1, transform: 'translateY(0px)' },
          ],
          { duration: 240, delay: delay + 140, easing: EASE, fill: 'backwards' },
        );
      }
    }
  }, [view, reduced, lite, dim, flipFromRef]);
  const recentName = recentId ? (apps.find((a) => a.id === recentId)?.name ?? null) : null;
  // jam lokal untuk sapaan; diperbarui saat tab kembali terlihat (pagi → siang → malam)
  const [hour, setHour] = useState(() => new Date().getHours());
  useEffect(() => {
    const sync = () => {
      if (document.visibilityState === 'visible') setHour(new Date().getHours());
    };
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('pageshow', sync);
    return () => {
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('pageshow', sync);
    };
  }, []);
  const prompt = promptFor(hour, recentName);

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
  }, [free, view]);
  const getArea = useCallback(() => {
    const el = areaRef.current;
    return el ? { w: el.clientWidth, h: el.clientHeight } : { w: 0, h: 0 };
  }, []);
  const place = useCallback((id: AppId, pos: DeskPos) => {
    dirty.current = true;
    setLayout((l) => ({ ...l, [id]: pos }));
  }, []);
  // layar berubah ukuran / diputar: posisi dijepit kembali ke dalam area (tidak disimpan)
  // ---- sorot lavender mengikuti kursor (mouse/pen, desktop bebas); dimatikan di lite & reduced motion
  const lit = free && !reduced && !lite;
  const lightRef = useRef<HTMLDivElement>(null);
  const lightRaf = useRef(0);
  /** Posisi kursor (tujuan) dan posisi sorot yang sedang menyusul; null = sorot sedang padam. */
  const lightTarget = useRef({ x: 0, y: 0 });
  const lightPos = useRef<{ x: number; y: number } | null>(null);
  const lightLast = useRef(0);
  useEffect(() => () => cancelAnimationFrame(lightRaf.current), []);
  const lightTick = (now: number) => {
    const light = lightRef.current;
    const pos = lightPos.current;
    if (!light || !pos) {
      lightRaf.current = 0;
      return;
    }
    const next = followStep(pos, lightTarget.current, Math.min(64, now - lightLast.current));
    lightLast.current = now;
    lightPos.current = next;
    light.style.transform = `translate(${next.x}px, ${next.y}px)`;
    const t = lightTarget.current;
    // berhenti begitu tiba: tidak ada loop rAF yang berputar saat kursor diam
    lightRaf.current = next.x === t.x && next.y === t.y ? 0 : requestAnimationFrame(lightTick);
  };
  const moveLight = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch') return;
    const light = lightRef.current;
    const layer = light?.parentElement;
    if (!light || !layer) return;
    const r = layer.getBoundingClientRect();
    lightTarget.current = lightOffset(e.clientX, e.clientY, { left: r.left, top: r.top, width: r.width, height: r.height });
    if (!lightPos.current) {
      // menyala di bawah kursor (tidak meluncur dari posisi terakhir), lalu memudar masuk
      lightPos.current = { ...lightTarget.current };
      light.style.transform = `translate(${lightTarget.current.x}px, ${lightTarget.current.y}px)`;
      light.classList.add('is-on');
      return;
    }
    if (!lightRaf.current) {
      lightLast.current = performance.now();
      lightRaf.current = requestAnimationFrame(lightTick);
    }
  };
  const hideLight = () => {
    lightPos.current = null;
    lightRef.current?.classList.remove('is-on');
  };

  const posOf = (id: AppId) => (area.w > 0 ? clampPos(layout[id], area, DESK_ICON_BOX) : layout[id]);

  // ---- menu klik kanan (ikon & wallpaper) dan mode Pindahkan lewat keyboard
  const [menu, setMenu] = useState<{ x: number; y: number; target: MenuTarget; app: AppId | null } | null>(null);
  const [moving, setMoving] = useState<{ id: AppId; pos: DeskPos } | null>(null);
  /** Elemen yang menerima fokus lagi saat menu ditutup tanpa aksi yang memindahkan fokus. */
  const returnFocus = useRef<HTMLElement | null>(null);
  const cardOf = (id: AppId) => areaRef.current?.querySelector<HTMLElement>(`.desk-icon[data-app="${id}"] .app-card`) ?? null;
  // jendela terbuka / layar sambut menutupi: menu dan mode Pindahkan berakhir
  if (hidden && (menu || moving)) {
    setMenu(null);
    setMoving(null);
  }
  const openIconMenu = useCallback(
    (id: AppId, x: number, y: number) => {
      returnFocus.current = areaRef.current?.querySelector<HTMLElement>(`.desk-icon[data-app="${id}"] .app-card`) ?? null;
      setMoving(null);
      setMenu({ x, y, app: id, target: { kind: 'icon', free } });
    },
    [free],
  );
  const closeMenu = (restore: boolean) => {
    setMenu(null);
    if (restore) returnFocus.current?.focus();
  };
  const pick = (item: MenuItemId) => {
    const id = menu?.app ?? null;
    closeMenu(item === 'open-tab' || item === 'tidy');
    if (item === 'open' && id) onLaunch(id);
    else if (item === 'open-tab' && id) window.open(apps.find((a) => a.id === id)?.url, '_blank', 'noopener');
    else if (item === 'move' && id) {
      setMoving({ id, pos: posOf(id) });
      cardOf(id)?.focus();
    } else if (item === 'tidy') {
      dirty.current = true;
      setLayout(defaultLayout());
    } else if (item === 'search') onSearch();
  };
  // mode Pindahkan: panah menggeser (Shift = langkah besar), Enter/klik menyimpan, Esc membatalkan
  const movingRef = useRef(moving);
  useEffect(() => {
    movingRef.current = moving;
  });
  const movingId = moving?.id ?? null;
  useEffect(() => {
    if (!movingId) return;
    const commit = () => {
      const m = movingRef.current;
      setMoving(null);
      if (m) place(m.id, m.pos);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // Esc milik mode ini: jangan sampai ikut memperkecil jendela
        e.preventDefault();
        e.stopImmediatePropagation();
        setMoving(null);
      } else if (e.key === 'Enter') {
        e.preventDefault(); // Enter tidak boleh sekalian membuka app
        e.stopImmediatePropagation();
        commit();
      } else if (e.key === 'Tab') {
        commit();
      } else {
        const el = areaRef.current;
        const m = movingRef.current;
        const next = el && m ? moveStep(m.pos, e.key, e.shiftKey, { w: el.clientWidth, h: el.clientHeight }, DESK_ICON_BOX) : null;
        if (!next) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        setMoving((cur) => (cur ? { ...cur, pos: next } : cur));
      }
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', commit, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', commit, true);
    };
  }, [movingId, place]);

  return (
    <main
      ref={padRef}
      className={barShown ? "launchpad has-bar" : "launchpad"}
      data-view={view}
      data-dim={dim}
      onContextMenu={(e) => {
        // wallpaper desktop (bukan ikon, bukan teks ajakan); ponsel memakai menu bawaan
        const t = e.target as Element;
        if (view !== 'vault' || !free || t.closest('.desk-icon, .prompt, .title')) return;
        e.preventDefault();
        returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        setMoving(null);
        setMenu({ x: e.clientX, y: e.clientY, app: null, target: { kind: 'desk' } });
      }}
      inert={hidden}
      aria-hidden={hidden}
      // transisi CSS opacity + transform (compositor), kurva & durasi jendela cutefish
      style={{
        opacity: dim === 'away' ? 0 : dim === 'dim' ? 0.65 : 1,
        transform: dim !== 'none' && !reduced ? 'scale(0.98)' : 'scale(1)',
        transition: `opacity ${reduced ? WINDOW_MORPH.reducedFadeMs : WINDOW_MORPH.openMs}ms ${EASE}, transform ${WINDOW_MORPH.openMs}ms ${EASE}`,
      }}
    >
      {view === 'home' ? (
        <SuiteHome
          reduced={reduced}
          running={running}
          recentId={recentId}
          fromVaultFlip={fromFlip}
          onOpenVault={onOpenVault}
          onSearch={onSearch}
          onLaunchGarden={onLaunchGarden}
        />
      ) : (
        <>
      {lit && (
        <div className="desk-light-layer" aria-hidden>
          <div ref={lightRef} className="desk-light" />
        </div>
      )}
      <section className="hero">
        <h1 id="vault-title" className="sr-only">Vault</h1>
        <div className="title" lang="en" aria-hidden>
          <span className="title-word">
            <Split text="cassandra" gradient />
            <Squiggle reduced={reduced} />
          </span>
          <span className="title-suffix">
            <Split text=".suite" />
          </span>
        </div>

        <p key={prompt} className="prompt" lang="en">
          {/* kalimat panjang: jeda antarhuruf pendek supaya masuk sebagai satu gelombang, tidak merayap */}
          <Split text={prompt} delay={120} step={14} />
        </p>

        <section className="quick-apps" aria-label="Vault" lang="en">
          {/* urutan DOM tetap urutan app: Tab & pembaca layar lurus Lemma → Wishy, apa pun posisi visualnya */}
          <div
            ref={areaRef}
            className={free ? 'quick-apps-grid is-free' : 'quick-apps-grid'}
            onPointerMove={lit ? moveLight : undefined}
            onPointerLeave={lit ? hideLight : undefined}
          >
            {ordered.map((app, i) => (
              <DeskIcon
                key={app.id}
                app={app}
                index={i}
                running={running.has(app.id)}
                onLaunch={onLaunch}
                registerTile={registerTile}
                pos={moving?.id === app.id ? moving.pos : posOf(app.id)}
                free={free}
                getArea={getArea}
                onPlace={place}
                onMenu={openIconMenu}
                moving={moving?.id === app.id}
                recent={recentId === app.id}
              />
            ))}
          </div>
        </section>
        <p className="sr-only" aria-live="polite" lang="id">
          {moving ? 'Pakai panah untuk memindahkan, Enter untuk menyimpan, Esc untuk batal.' : ''}
        </p>
        {menu && (
          <ContextMenu
            x={menu.x}
            y={menu.y}
            items={menuItems(menu.target)}
            label={menu.app ? (apps.find((a) => a.id === menu.app)?.name ?? 'Menu') : 'Desktop'}
            reduced={reduced}
            onPick={pick}
            onDismiss={() => closeMenu(true)}
          />
        )}
      </section>
        </>
      )}
    </main>
  );
}
