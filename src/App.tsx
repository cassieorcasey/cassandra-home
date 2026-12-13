import { AnimatePresence, motion, MotionConfig, useReducedMotion } from 'motion/react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { usePerfLite } from './hooks/usePerfLite';
import { useIframeFocus } from './hooks/useIframeFocus';
import { useShortcuts } from './hooks/useShortcuts';
import { useStable } from './hooks/useStable';
import { useWheelSwitch } from './hooks/useWheelSwitch';
import { useDock } from './hooks/useDock';
import { DockHandle } from './components/os/DockHandle';
import { Island } from './components/os/Island';
import { Launchpad, type LaunchpadDim } from './components/os/Launchpad';
import { SpotlightModal } from './components/os/SpotlightModal';
import { StageWindow, type Placement } from './components/os/StageWindow';
import { TaskBar } from './components/os/TaskBar';
import { IconFlight, type IconFlightSpec } from './components/stage/IconFlight';
import { stageRect, useViewport } from './hooks/useViewport';
import { isLive, tabIds, useWindowManager, type WindowActions } from './hooks/useWindowManager';
import { clampRatio, EVEN, screenFrame, screenLayout, screenShift, splitLines, type PeekSpec, type SplitLine, type SplitRatios } from './lib/screens';
import { clampPage, nextPageFromSwipe, pageCount, pageOf, screenCapacity, tabSlotRect, TB_ICON } from './lib/taskbar';
import { Icon } from './components/ui/Icon';
import { EASE, EASE_ARR, SCREEN_MS } from './config/motion';
import { cancelAnimations, type Box } from './lib/flip';
import { inViewport } from './lib/homeMotion';
import { probeBusy } from './lib/perfProbe';
import { clearExitOnRestore } from './lib/leave';
import { focusAfterPaint } from './lib/focusAfterPaint';
import { openingOrigin } from './lib/openingOrigin';
import type { SuiteView } from './components/os/Island';
import type { AppId, Rect, RectSnapshot } from './types/os';

/** Atur posisi (desktop): tahan jendela yang diseret sedekat ini dengan tepi selama ini → pindah layar. */
const ARRANGE_EDGE = 52;
const ARRANGE_EDGE_MS = 380;

/** Sensor tepi mengabaikan kursor sesaat setelah layar berpindah atau seretan header dilepas: sensor
 *  yang muncul/berada di bawah kursor saat itu menerima pointerenter dari browser, dan itu bukan
 *  gerakan pengguna menuju tepi. */
const SENSOR_SETTLE_MS = 450;
/** Ukuran minimum sel saat garis pembatas diseret. */
const MIN_SPLIT = { w: 320, h: 200 };

/** Radius jendela: 18 px di desktop, 14 px di ponsel. */
const WIN_RADIUS = 18;
const WIN_RADIUS_MOBILE = 14;

export default function App() {
  const wm = useWindowManager();
  const { state } = wm;
  const vp = useViewport();
  const reduced = !!useReducedMotion();
  const lite = usePerfLite(); // perangkat lambat: jendela tetap beranimasi, ikon terbang dilewati
  const [spotlight, setSpotlight] = useState(false);

  const [viewState, setViewState] = useState<{ view: SuiteView; flipped: boolean }>({ view: 'home', flipped: false });
  const { view } = viewState;
  const flipFromRef = useRef<Map<AppId, Box> | null>(null);
  const captureConstellation = (fromView: SuiteView): Map<AppId, Box> | null => {
    if (reduced || lite) return null;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const collect = (selector: string, attr: string) => {
      const map = new Map<AppId, Box>();
      for (const el of document.querySelectorAll<HTMLElement>(selector)) {
        const id = el.closest<HTMLElement>(`[${attr}]`)?.getAttribute(attr) as AppId | null;
        if (!id) continue;
        const r = el.getBoundingClientRect();
        const box: Box = { left: r.left, top: r.top, width: r.width, height: r.height };
        if (inViewport(box, vw, vh)) map.set(id, box);
      }
      return map;
    };
    const boxes =
      fromView === 'home'
        ? (() => {
            const garden = collect('.garden-nodes li[data-app] .garden-node-mark .app-tile', 'data-app');
            return garden.size > 0 ? garden : collect('.tray-apps [data-tray-app] .app-tile', 'data-tray-app');
          })()
        : collect('.desk-icon[data-app] .app-card-face', 'data-app');
    return boxes.size > 0 ? boxes : null;
  };
  const switchView = useStable((next: SuiteView) => {
    if (next === view) return;
    const captured = captureConstellation(view);
    flipFromRef.current = captured;
    setViewState({ view: next, flipped: captured !== null });
  });
  const spotlightOpener = useRef<HTMLElement | null>(null);
  const openSpotlight = useStable(() => {
    spotlightOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSpotlight(true);
  });
  const closeSpotlight = useStable(() => {
    setSpotlight(false);
    focusAfterPaint(spotlightOpener.current, '.island [aria-pressed="true"]');
  });
  useEffect(clearExitOnRestore, []);

  // turunan state.wins dimemo: identitasnya tetap selama jendela tidak berubah (komponen ber-memo tidak render)
  const live = useMemo(() => state.wins.filter(isLive), [state.wins]);
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  const tabs = useMemo(() => tabIds(state), [state.wins]);
  /** Kapasitas layar (4 desktop/tablet, 2 ponsel) = tab per halaman bar. */
  const K = screenCapacity(vp.mobile);
  const gap = vp.mobile ? 8 : 12;
  const minimizedSet = useMemo(() => new Set(live.filter((w) => w.minimized).map((w) => w.id)), [live]);
  // Multitask Bar: hanya tab app yang berjalan (app baru dibuka dari ikon di halaman)
  const [barPage, setBarPage] = useState(0);
  // K berubah (lebar melewati 767 px, mis. HP diputar): nomor layar lama tidak berarti lagi,
  // jadi layar dipasang ulang ke layar tempat jendela yang difokus berada
  const [seenK, setSeenK] = useState(K);
  if (seenK !== K) {
    setSeenK(K);
    const i = state.activeId ? tabs.indexOf(state.activeId) : -1;
    setBarPage(i === -1 ? 0 : pageOf(i, K));
  }
  /** Layar aktif = halaman bar (dijepit saat tab berkurang atau K berubah). */
  const screen = clampPage(barPage, tabs.length, K);
  const screens = pageCount(tabs.length, K);
  // ikon yang terbang dari tile ke tab baru; tab tujuan menyembunyikan ikonnya sampai mendarat
  const [iconFlight, setIconFlight] = useState<IconFlightSpec | null>(null);
  const iconSeq = useRef(0);
  const running = useMemo(() => new Set(live.map((w) => w.id)), [live]);
  // app berjalan yang terakhir difokus (ikon Vault berkilau, ajakan menyebut namanya)
  const recentId = state.activeId && running.has(state.activeId) ? state.activeId : (live.at(-1)?.id ?? null);
  // tab yang berdenyut sekali saat ikon terbang / jendela yang diperkecil mendarat di sana
  const [pulse, setPulse] = useState<{ id: AppId; n: number } | null>(null);
  const pulseSeq = useRef(0);
  const pulseTab = (id: AppId) => {
    pulseSeq.current += 1;
    setPulse({ id, n: pulseSeq.current });
  };
  // auto-hide bar: tampil selama ada jendela terlihat; setelah semua diperkecil turun dan muncul
  // lagi dari tepi bawah (aturan di lib/dock.ts)
  const dock = useDock({ sessions: tabs.length, visible: tabs.length - minimizedSet.size, safeBottom: vp.sab });
  // bar pernah menyingkir selama sesi ini: naik berikutnya memakai durasi muncul-dari-tepi (280 ms),
  // bukan durasi kemunculan pertama (380 ms)
  const [dockHid, setDockHid] = useState(false);
  if (tabs.length > 0 && !dock.shown && !dockHid) setDockHid(true);
  if (tabs.length === 0 && dockHid) setDockHid(false);

  const stage = stageRect(vp, false);
  /** Area "penuhi layar" untuk jendela yang di-expand. */
  const fullStage = vp.mobile ? stage : stageRect(vp, true);

  /** Layar tetangga mengintip di tepi saat ada lebih dari satu layar (54 px desktop, 24 px ponsel). */
  const peekSpec: PeekSpec = vp.mobile ? { w: vp.w, peek: 24, gap: 8, margin: 8 } : { w: vp.w, peek: 54, gap: 12, margin: 24 };
  // ---- atur ukuran: rasio garis pembatas per layar, dan ukuran bebas jendela tunggal per layar
  const [ratios, setRatios] = useState<Record<number, SplitRatios>>({});
  /** Ukuran bebas jendela tunggal, relatif terhadap bingkai layarnya. */
  const [custom, setCustom] = useState<Record<number, Rect>>({});
  /** Garis pembatas sedang diseret: jendela ikut seketika & iframe tidak mencuri pointer. */
  const [resizing, setResizing] = useState(false);
  /** Lepaskan ukuran bebas layar-layar ini (jendela kedua masuk / urutan berubah). */
  const dropCustom = (...ss: number[]) =>
    setCustom((c) => {
      if (!ss.some((s) => s in c)) return c;
      const next = { ...c };
      for (const s of ss) delete next[s];
      return next;
    });

  const frameOf = (s: number, list: AppId[] = tabs, cur: number = screen) => screenFrame(stage, peekSpec, s, pageCount(list.length, K), cur);
  /**
   * Layout layar `s` untuk urutan tab & himpunan diperkecil tertentu, dalam koordinat viewport saat
   * layar `cur` tampil (layar lain bergeser ke samping; tetangganya mengintip di tepi). Memakai rasio
   * garis pembatas layar itu; jendela tunggal memakai ukuran bebasnya bila ada (desktop).
   */
  const layout = (s: number, list: AppId[] = tabs, min: Set<AppId> = minimizedSet, cur: number = screen) => {
    const frame = frameOf(s, list, cur);
    const m = screenLayout(list, min, s, K, frame, gap, ratios[s] ?? EVEN);
    const c = custom[s];
    if (m.size === 1 && c && !vp.mobile) {
      const [id] = m.keys();
      const w = Math.min(c.w, frame.w - c.x);
      const h = Math.min(c.h, frame.h - c.y);
      m.set(id, { x: frame.x + c.x, y: frame.y + c.y, w, h });
    }
    return m;
  };
  const without = (set: Set<AppId>, id: AppId) => new Set([...set].filter((x) => x !== id));
  const screenOf = (id: AppId, list: AppId[] = tabs) => pageOf(Math.max(list.indexOf(id), 0), K);
  /** Sel jendela `id` bila tampil (diperkecil pun dihitung seolah tampil). */
  const cellOf = (id: AppId, list: AppId[] = tabs, min: Set<AppId> = without(minimizedSet, id)): Rect => {
    if (state.expanded && id === state.activeId) return fullStage;
    return layout(screenOf(id, list), list, min).get(id) ?? stage;
  };
  /** Jendela yang tampil di layar aktif, urut tab. */
  const visibleNow = [...layout(screen).keys()];
  const focusedId = state.activeId && visibleNow.includes(state.activeId) ? state.activeId : null;

  const snap = (r: Rect): RectSnapshot => ({
    left: r.x,
    top: r.y,
    width: r.w,
    height: r.h,
    borderRadius: vp.mobile ? WIN_RADIUS_MOBILE : WIN_RADIUS,
  });

  /** Setelah jendela ditutup, fokus keyboard kembali ke kartunya di Launchpad bila Home tampil. */
  const focusEl = (sel: string) =>
    requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector<HTMLElement>(sel)?.focus({ preventScroll: true })));

  /** Ikon berukuran `size` di tengah rect `r` (ikon di dalam kartu / baris Spotlight). */
  const iconIn = (r: RectSnapshot, size: number): RectSnapshot => ({
    left: r.left + (r.width - size) / 2,
    top: r.top + (r.height - size) / 2,
    width: size,
    height: size,
    borderRadius: 0,
  });

  /** Pindah ke layar `s`: fokus ke jendela pertama yang tampil di sana. */
  const goScreen = (s: number) => {
    const next = clampPage(s, tabs.length, K);
    if (next === screen) return;
    setBarPage(next);
    const shown = [...layout(next).keys()];
    if (shown[0] && !(state.activeId && shown.includes(state.activeId))) wm.focus(shown[0]);
  };

  /**
   * Buka aplikasi. App baru masuk di ujung urutan dan layar pindah ke layarnya; jendela morph ke
   * selnya sementara jendela lain di layar itu beranimasi ke sel barunya. `source`: dari kartu
   * Launchpad / Spotlight, tab baru mendapat ikon yang terbang ke slot-nya; dari bar tidak.
   */
  const launch = (id: AppId, origin: RectSnapshot | null, source: 'tile' | 'spotlight' | 'bar' | 'garden' = 'tile') => {
    // jendela baru / yang dipulihkan bergabung dengan jendela lain di layarnya: ukuran bebas jendela
    // tunggal di sana dilepas (memulihkan satu-satunya jendela layar itu tetap memakai ukurannya)
    {
      const at = pageOf(tabs.indexOf(id) === -1 ? tabs.length : tabs.indexOf(id), K);
      const others = [...layout(at).keys()].filter((x) => x !== id);
      if (!live.some((w) => w.id === id && !w.minimized) && others.length > 0) dropCustom(at);
    }
    const known = tabs.indexOf(id);
    const list = known === -1 ? [...tabs, id] : tabs;
    const idx = known === -1 ? tabs.length : known;
    const s = pageOf(idx, K);
    setBarPage(s);
    const win = live.find((w) => w.id === id);
    // sudah tampil (di layar mana pun): cukup pindah layar dan fokus
    if (win && !win.minimized) {
      wm.focus(id);
      return;
    }
    // Saat memulihkan dari Garden, bar bisa sedang menampilkan halaman atau baris lain.
    const startRect = source === 'garden' && win ? tabSlotRect(vp, list.length, idx, s, K) : origin;
    if (reduced || (source === 'garden' && !startRect)) {
      wm.launch(id, null); // crossfade 120 ms oleh jendela sendiri
      if (!reduced) probeBusy();
      return;
    }
    const from = openingOrigin(startRect ?? wm.getTileRect(id), vp);
    if (known === -1 && (source === 'tile' || source === 'spotlight') && !lite) {
      const start = source === 'tile' ? iconIn(from, 68) : iconIn(from, TB_ICON);
      iconSeq.current += 1;
      setIconFlight({ key: iconSeq.current, id, from: start, to: tabSlotRect(vp, list.length, idx, s, K) });
    }
    const cell = layout(s, list, without(minimizedSet, id), s).get(id) ?? stage;
    wm.launch(id, { from, to: snap(cell), fade: false });
    probeBusy(); // momen terberat (iframe dimuat sambil beranimasi): perangkat lambat → mode lite
  };

  /**
   * Perkecil ke tab: bar pindah ke halaman tab ini, jendela morph ke posisi akhir ikon
   * tab (dihitung dari tata letak, jadi morph dan animasi bar berjalan bersamaan); fokus pindah ke
   * jendela lain yang masih tampil di layar itu. Sesi iframe tetap hidup.
   */
  const minimize = (id: AppId) => {
    const idx = tabs.indexOf(id);
    if (idx === -1) return;
    const s = pageOf(idx, K);
    setBarPage(s);
    const rest = [...layout(s, tabs, new Set([...minimizedSet, id])).keys()];
    const next = state.activeId === id ? (rest[0] ?? null) : state.activeId;
    const from = snap(cellOf(id));
    wm.minimize(id, reduced ? null : { from, to: tabSlotRect(vp, tabs.length, idx, s, K), fade: false }, next);
    focusEl(`.tb-tab[data-app="${id}"]`);
  };

  // Tutup tidak terbang ke kartu: jendela langsung dilepas (tab & bar ikut seketika) dan memudar +
  // mengecil di tempatnya lewat exit StageWindow, seperti jendela Tools / cutefish.
  const close = (id: AppId) => {
    const list = tabs.filter((x) => x !== id);
    const rest = [...layout(Math.min(screen, pageCount(list.length, K) - 1), list).keys()];
    const next = state.activeId === id ? (rest[0] ?? null) : state.activeId;
    wm.close(id, null, next);
    if (!rest.length) focusAfterPaint(`.app-card[data-app="${id}"]`, '.island [aria-pressed="true"]');
  };

  // ---- geser layar: seluruh lapisan jendela digeser satu transform (windows-stage cutefish).
  // Jendela diposisikan di koordinat lapisan (tidak bergantung layar aktif), jadi ganti layar hanya
  // menggeser lapisan ini; tidak ada jendela yang dianimasikan satu per satu.
  const trackX = screens > 1 ? -screen * screenShift(peekSpec) : 0;
  const trackRef = useRef<HTMLDivElement>(null);
  /** Geser lapisan dari posisi yang terlihat sekarang (termasuk seretan/animasi berjalan) ke `to`. */
  const slideTrack = (to: number) => {
    const el = trackRef.current;
    if (!el) return;
    const t = getComputedStyle(el).transform;
    const from = t && t !== 'none' ? new DOMMatrixReadOnly(t).m41 : 0;
    cancelAnimations(el);
    el.style.transform = `translateX(${to}px)`;
    if (reduced || Math.abs(from - to) < 0.5) return;
    el.animate([{ transform: `translateX(${from}px)` }, { transform: `translateX(${to}px)` }], { duration: SCREEN_MS, easing: EASE });
  };
  // setelah layout effect jendela (anak dijalankan dulu): jendela mengukur lapisan di posisi lamanya
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => slideTrack(trackX), [trackX]);
  const dragScreen = (dx: number) => {
    const el = trackRef.current;
    if (!el) return;
    cancelAnimations(el);
    const atEdge = (dx > 0 && screen === 0) || (dx < 0 && screen >= screens - 1);
    el.style.transform = `translateX(${trackX + (atEdge ? dx * 0.15 : dx)}px)`; // tahanan karet di ujung
  };
  /** Awal masa tenang sensor tepi (perpindahan layar / seretan dilepas). */
  const sensorQuietFrom = useRef(0);
  const endScreenDrag = (dx: number, v: number, cancelled: boolean) => {
    sensorQuietFrom.current = performance.now();
    const next = cancelled ? screen : nextPageFromSwipe(screen, tabs.length, dx, screens > 1 ? screenShift(peekSpec) : vp.w, v, K);
    // pindah: effect trackX meluncurkan lapisan dari posisi seret; tetap: kembali dari posisi seret
    if (next !== screen) goScreen(next);
    else slideTrack(trackX);
  };

  // ---- atur posisi (desktop): seret header, lepas di atas jendela lain = tukar; tahan di tepi = pindah layar
  const [dropTarget, setDropTarget] = useState<AppId | null>(null);
  const edgeHold = useRef<{ dir: 0 | 1 | -1; timer: number | undefined }>({ dir: 0, timer: undefined });
  const clearEdgeHold = () => {
    window.clearTimeout(edgeHold.current.timer);
    edgeHold.current = { dir: 0, timer: undefined };
  };
  /** Jendela lain yang tampil di layar aktif dan berada di bawah titik (x, y). */
  const windowAt = (id: AppId, x: number, y: number) => {
    for (const [other, r] of layout(screen)) {
      if (other !== id && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return other;
    }
    return null;
  };
  /** Tukar posisi dua app di urutan tab (urutan = isi tiap layar). */
  const swapOrder = (a: AppId, b: AppId) => {
    const order = [...tabs];
    const i = order.indexOf(a);
    const j = order.indexOf(b);
    if (i === -1 || j === -1) return;
    [order[i], order[j]] = [order[j], order[i]];
    wm.reorder(order);
    dropCustom(pageOf(i, K), pageOf(j, K));
  };
  /**
   * Pindahkan app ke layar sebelah. Layar = potongan urutan yang selalu penuh, jadi app bertukar dengan
   * slot pertama layar kanan / slot terakhir layar kiri.
   */
  const moveToScreen = (id: AppId, dir: 1 | -1) => {
    const s = screenOf(id) + dir;
    if (s < 0 || s >= screens) return;
    const j = dir > 0 ? s * K : Math.min(s * K + K - 1, tabs.length - 1);
    swapOrder(id, tabs[j]);
    setBarPage(s);
  };
  const dragHover = (id: AppId, x: number, y: number) => {
    const s = screenOf(id);
    const dir: 0 | 1 | -1 = x >= vp.w - ARRANGE_EDGE && s < screens - 1 ? 1 : x <= ARRANGE_EDGE && s > 0 ? -1 : 0;
    if (dir !== edgeHold.current.dir) {
      clearEdgeHold();
      if (dir) {
        edgeHold.current = {
          dir,
          timer: window.setTimeout(() => {
            edgeHold.current = { dir: 0, timer: undefined };
            moveRef.current(id, dir);
          }, ARRANGE_EDGE_MS),
        };
      }
    }
    const t = dir ? null : windowAt(id, x, y);
    if (t !== dropTarget) setDropTarget(t);
  };
  const moveRef = useRef(moveToScreen);
  useEffect(() => {
    moveRef.current = moveToScreen;
  });
  const dragDrop = (id: AppId, x: number, y: number, cancelled: boolean) => {
    clearEdgeHold();
    setDropTarget(null);
    sensorQuietFrom.current = performance.now(); // kursor dilepas di dekat tepi: sensor jangan ikut memicu
    const t = cancelled ? null : windowAt(id, x, y);
    if (t) swapOrder(id, t);
    wm.focus(id);
  };

  const actionsNow: WindowActions = {
    close,
    minimize,
    focus: wm.focus,
    refresh: wm.refresh,
    toggleExpand: (id) => {
      if (state.activeId !== id) wm.focus(id);
      else wm.toggleExpand();
    },
    markReady: wm.markReady,
    landed: (key) => {
      // jendela yang diperkecil mendarat di tabnya: tab berdenyut
      const f = state.flight;
      if (f && f.key === key && f.phase === 'closing') pulseTab(f.id);
      wm.landed(key);
    },
    goToScreen: (s) => goScreen(s),
    dragScreen,
    endScreenDrag,
    dragHover,
    dragDrop,
    setCustomSize: (id, r) => {
      const s = screenOf(id);
      const f = frameOf(s);
      setCustom((c) => ({ ...c, [s]: { x: r.x - f.x, y: r.y - f.y, w: r.w, h: r.h } }));
    },
  };

  // objek aksi tetap: setiap metode memanggil versi terbaru (StageWindow ber-memo tidak render karena ini)
  const actionsRef = useRef(actionsNow);
  useEffect(() => {
    actionsRef.current = actionsNow;
  });
  const [actions] = useState<WindowActions>(() => ({
    close: (id) => actionsRef.current.close(id),
    minimize: (id) => actionsRef.current.minimize(id),
    focus: (id) => actionsRef.current.focus(id),
    refresh: (id) => actionsRef.current.refresh(id),
    toggleExpand: (id) => actionsRef.current.toggleExpand(id),
    markReady: (id) => actionsRef.current.markReady(id),
    landed: (key) => actionsRef.current.landed(key),
    goToScreen: (s) => actionsRef.current.goToScreen(s),
    dragScreen: (dx) => actionsRef.current.dragScreen(dx),
    endScreenDrag: (dx, v, c) => actionsRef.current.endScreenDrag(dx, v, c),
    dragHover: (id, x, y) => actionsRef.current.dragHover(id, x, y),
    dragDrop: (id, x, y, c) => actionsRef.current.dragDrop(id, x, y, c),
    setCustomSize: (id, r) => actionsRef.current.setCustomSize(id, r),
  }));

  const onKey = useShortcuts({
    spotlight,
    openSpotlight,
    closeSpotlight,
    step: (dir) => goScreen(screen + dir),
    minimizeFrom: (from) => {
      const id = from && visibleNow.includes(from) ? from : focusedId;
      if (id) minimize(id);
    },
  });
  useIframeFocus(wm.focus);
  useWheelSwitch(screens >= 2 && visibleNow.length > 0, (dir) => goScreen(screen + dir));

  useEffect(() => {
    sensorQuietFrom.current = performance.now();
  }, [screen]);

  /**
   * Pindah layar lewat tepi (meniru cutefish.my.id): di desktop, sensor tak terlihat selebar 72 px di
   * atas tepi layar tetangga yang mengintip; kursor masuk = langsung pindah, tanpa klik dan tanpa jeda.
   * Di ponsel (tanpa kursor): tombol panah melayang di kiri/kanan.
   */
  const edgeControl = (side: 'left' | 'right') => {
    const s = screen + (side === 'right' ? 1 : -1);
    if (s < 0 || s >= screens || visibleNow.length === 0) return null;
    if (vp.mobile) {
      return (
        <button
          key={side}
          type="button"
          className="screen-arrow"
          data-side={side}
          aria-label={side === 'right' ? 'Layar berikutnya' : 'Layar sebelumnya'}
          onClick={() => goScreen(s)}
        >
          <Icon name={side === 'right' ? 'chevron-right' : 'chevron-left'} size={22} />
        </button>
      );
    }
    return (
      <div
        key={side}
        className="edge-sensor"
        data-side={side}
        aria-hidden
        onPointerEnter={(e) =>
          e.pointerType === 'mouse' && e.buttons === 0 && performance.now() - sensorQuietFrom.current > SENSOR_SETTLE_MS && goScreen(s)
        }
        onClick={() => goScreen(s)}
      />
    );
  };

  // garis pembatas layar aktif (2+ jendela tampil, tidak sedang memenuhi layar)
  const lines: SplitLine[] =
    !state.expanded && visibleNow.length >= 2 ? splitLines(frameOf(screen), visibleNow.length, gap, ratios[screen] ?? EVEN) : [];
  const splitDrag = useRef<SplitLine | null>(null);
  const splitPending = useRef<{ key: keyof SplitRatios; r: number } | null>(null);
  const splitRaf = useRef(0);
  const setRatio = (key: keyof SplitRatios, r: number) =>
    setRatios((all) => ({ ...all, [screen]: { ...(all[screen] ?? EVEN), [key]: r } }));
  const endSplit = () => {
    if (!splitDrag.current) return;
    splitDrag.current = null;
    cancelAnimationFrame(splitRaf.current);
    splitRaf.current = 0;
    const q = splitPending.current;
    splitPending.current = null;
    if (q) setRatio(q.key, q.r);
    setResizing(false);
  };

  // callback stabil untuk Launchpad & TaskBar (keduanya ber-memo)
  const launchFromCard = useStable((id: AppId) => launch(id, null));
  const launchFromGarden = useStable((id: AppId, origin: RectSnapshot | null) => {
    flipFromRef.current = null;
    setViewState({ view: 'vault', flipped: false });
    launch(id, origin, 'garden');
    focusAfterPaint(`.stage-window[data-app="${id}"] .tl-min`);
  });
  const goScreenStable = useStable((s: number) => goScreen(s));
  const onFlightDone = useStable((key: number) => {
    if (iconFlight && iconFlight.key === key) pulseTab(iconFlight.id);
    setIconFlight((f) => (f && f.key === key ? null : f));
  });
  const onTab = useStable((id: AppId) => {
    if (id === focusedId) minimize(id);
    else if (minimizedSet.has(id)) launch(id, wm.getTabRect(id), 'bar');
    else {
      setBarPage(screenOf(id));
      wm.focus(id);
    }
  });

  const flight = state.flight;
  const dim: LaunchpadDim = visibleNow.length === 0 ? 'none' : flight?.phase === 'opening' ? 'dim' : 'away';

  return (
    <MotionConfig reducedMotion="user">
      <div className="wallpaper" aria-hidden />
      <div id="safe-probe-top" aria-hidden />
      <div id="safe-probe" aria-hidden />

      {/* sebelum Launchpad: Tab pertama jatuh ke pengalih ruang; di luar .launchpad, jadi tidak ikut inert */}
      <Island space={view} onSelect={switchView} reduced={reduced} blocked={spotlight} />
      <Launchpad dim={dim} view={view} fromFlip={viewState.flipped} flipFromRef={flipFromRef} barShown={tabs.length > 0 && dock.shown} running={running} reduced={reduced}
        onLaunch={launchFromCard} onLaunchGarden={launchFromGarden} registerTile={wm.registerTileElement} spotlight={spotlight}
        onOpenVault={() => { switchView('vault'); focusAfterPaint('.island [aria-pressed="true"]'); }}
        onSearch={openSpotlight} recentId={recentId} />

      {/* lapisan geser layar: semua jendela ikut offset seret; posisi tetap (fixed) jendela tidak berubah */}
      <div ref={trackRef} inert={spotlight} className={resizing ? 'stage-track is-resizing' : 'stage-track'}>
        <AnimatePresence>
          {/* urutan DOM tetap (per sesi): menukar urutan tab tidak boleh memindahkan elemen jendela,
              karena itu memutus pointer capture jendela yang sedang diseret */}
          {[...state.wins].sort((a, b) => a.session - b.session).map((win) => {
            const morphing = flight && flight.id === win.id ? flight : null;
            let placement: Placement;
            let target;
            if (morphing?.phase === 'closing') {
              // perkecil ke tab: jendela tetap di kotak asalnya, animasinya yang menyusut ke tab
              placement = 'hidden';
              const b = morphing.from;
              target = { x: b.left - trackX, y: b.top, w: b.width, h: b.height, scale: 1, opacity: 1 };
            } else if (!isLive(win) || win.minimized) {
              placement = 'hidden';
              // tetap di selnya agar memulihkan dari tab tidak melompat
              const c = cellOf(win.id);
              target = { ...c, x: c.x - trackX, scale: 1, opacity: 0 };
            } else {
              // layar lain sudah tergeser oleh bingkai layarnya (screenFrame); tetangga mengintip di tepi
              placement = screenOf(win.id) === screen ? 'stage' : 'offscreen';
              const c = cellOf(win.id);
              target = { ...c, x: c.x - trackX, scale: 1, opacity: 1 };
            }
            return (
              <StageWindow
                key={`${win.id}-${win.session}`}
                win={win}
                placement={placement}
                focused={win.id === focusedId}
                split={visibleNow.length > 1}
                target={target}
                flight={morphing}
                mobile={vp.mobile}
                expanded={state.expanded && win.id === focusedId}
                canSwitch={screens > 1}
                arrange={!vp.mobile && tabs.length > 1}
                resizable={!vp.mobile && !state.expanded && visibleNow.length === 1 && visibleNow[0] === win.id}
                bounds={frameOf(screenOf(win.id))}
                trackX={trackX}
                instant={resizing}
                dropTarget={dropTarget === win.id}
                peekTo={!isLive(win) || win.minimized || screenOf(win.id) === screen ? null : screenOf(win.id)}
                reduced={reduced}
                wm={actions}
                onFrameKey={onKey}
              />
            );
          })}
        </AnimatePresence>
      </div>

      {lines.map((l) => (
        <div
          key={l.key}
          className="split-line"
          data-key={l.key}
          data-axis={l.axis}
          role="separator"
          aria-orientation={l.axis === 'x' ? 'vertical' : 'horizontal'}
          aria-label="Ubah ukuran jendela (klik dua kali: rata)"
          style={{ left: l.rect.x, top: l.rect.y, width: l.rect.w, height: l.rect.h }}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            splitDrag.current = l;
            setResizing(true);
          }}
          onPointerMove={(e) => {
            const d = splitDrag.current;
            if (!d || d.key !== l.key) return;
            const p = d.axis === 'x' ? e.clientX : e.clientY;
            // digabung per frame: pointermove bisa datang lebih sering dari frame layar
            splitPending.current = { key: d.key, r: clampRatio((p - gap / 2 - d.origin) / d.span, d.span, d.axis === 'x' ? MIN_SPLIT.w : MIN_SPLIT.h) };
            if (!splitRaf.current) {
              splitRaf.current = requestAnimationFrame(() => {
                splitRaf.current = 0;
                const q = splitPending.current;
                if (q) setRatio(q.key, q.r);
              });
            }
          }}
          onPointerUp={endSplit}
          onPointerCancel={endSplit}
          onLostPointerCapture={endSplit}
          onDoubleClick={() => setRatio(l.key, 0.5)}
        />
      ))}

      {edgeControl('left')}
      {edgeControl('right')}

      {/* Bar hanya ada selama ada app berjalan: muncul dari bawah saat app pertama dibuka,
          turun lagi setelah app terakhir ditutup. Home tanpa app tetap bersih. Selama semua jendela
          diperkecil bar menyingkir ke bawah layar (auto-hide), tetapi tetap terpasang dan tidak
          inert: Tab keyboard tetap sampai ke sana dan memunculkannya. */}
      <AnimatePresence>
        {tabs.length > 0 && (
          <motion.div
            key="taskbar"
            className={dock.shown ? 'taskbar-slot' : 'taskbar-slot is-away'}
            {...dock.slotProps}
            inert={spotlight}
            initial={reduced ? { opacity: 0 } : { y: '140%' }}
            animate={
              reduced
                ? { opacity: dock.shown ? 1 : 0, transition: { duration: 0.12 } }
                : dock.shown
                  ? { y: 0, transition: { duration: dockHid ? 0.28 : 0.38, ease: EASE_ARR } }
                  : { y: '140%', transition: { duration: 0.22, ease: EASE_ARR } }
            }
            // app terakhir ditutup: jendela pudar dulu (220 ms), lalu bar turun sambil memudar
            exit={
              reduced
                ? { opacity: 0, transition: { duration: 0.12 } }
                : { y: '140%', opacity: 0, transition: { duration: 0.22, delay: 0.22, ease: EASE_ARR } }
            }
          >
            <TaskBar
              tabs={tabs}
              activeId={focusedId}
              minimized={minimizedSet}
              page={screen}
              perPage={K}
              onPage={goScreenStable}
              onTab={onTab}
              arriving={iconFlight?.id ?? null}
              pulse={pulse}
              registerTab={wm.registerTabElement}
              reduced={reduced}
            />
          </motion.div>
        )}
      </AnimatePresence>
      {dock.handle && <DockHandle onReveal={dock.reveal} />}

      <IconFlight flight={iconFlight} onDone={onFlightDone} />

      <AnimatePresence>
        {spotlight && (
          <SpotlightModal
            reduced={reduced}
            onClose={closeSpotlight}
            onLaunch={(id, origin) => {
              setSpotlight(false);
              launch(id, origin, 'spotlight');
              focusAfterPaint('.stage-window[data-app="' + id + '"] .tl-min');
            }}
          />
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
