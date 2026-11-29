import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MOBILE_MAX } from '../hooks/useViewport';
import { clearExitOnRestore, leaveTo } from '../lib/leave';
import { Clock } from './Clock';
import { CalculatorTool } from './CalculatorTool';
import { LocalKeyTool } from './LocalKeyTool';
import { FolderModal } from './FolderModal';
import { FADE } from './motion';
import { ProjectTile } from './ProjectTile';
import { ProjectsContent } from './ProjectsContent';
import { ToolWindow } from './ToolWindow';
import { runnableById, runnables, type Runnable } from './tools';
import { Wallpaper } from './Wallpaper';
import { capacity, clockShift, DOCK_SPACE, layoutWindows, windowRect, type Insets, type Rect } from './windows';

type Folder = 'projects' | 'tools';
type Win = { kind: 'projects' } | { kind: 'app'; id: Runnable['id'] };

const PROJECTS_SIZE = { w: 620, h: 760 };

/** Ukuran layar + safe area iPhone (dibaca dari elemen probe ber-padding env(safe-area-inset-*)). */
function readViewport() {
  const probe = document.getElementById('tools-safe');
  const cs = probe ? getComputedStyle(probe) : null;
  return {
    w: window.innerWidth,
    h: window.innerHeight,
    insets: { top: cs ? parseFloat(cs.paddingTop) || 0 : 0, bottom: cs ? parseFloat(cs.paddingBottom) || 0 : 0 },
  };
}
function useViewport() {
  const [vp, setVp] = useState(readViewport);
  useEffect(() => {
    const on = () => setVp(readViewport());
    on(); // probe baru terpasang setelah render pertama
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return vp;
}

/** Jendela terpasang. `frozen` = kotak yang dibekukan saat mulai menutup (tidak ikut tata letak baru). */
interface PlacedWin {
  key: number;
  win: Win;
  origin: Rect | null;
  closing: boolean;
  z: number;
  /** hasil seret/resize (desktop) */
  custom: Rect | null;
  frozen?: Rect;
}
type Layout = { vp: { w: number; h: number; insets: Insets }; mobile: boolean };

const sizeOf = (w: Win) => (w.kind === 'app' ? runnableById(w.id).size : PROJECTS_SIZE);

/**
 * Kotak setiap jendela, murni dari data: yang menutup memakai kotak bekunya; yang terbuka memakai
 * hasil seret/resize (desktop) atau tata letak otomatis cutefish menurut urutan buka.
 */
function placeWins(ws: PlacedWin[], { vp, mobile }: Layout): Map<number, Rect> {
  const open = ws.filter((w) => !w.closing);
  const auto = layoutWindows(vp, open.map((w) => sizeOf(w.win)), mobile, vp.insets);
  const out = new Map<number, Rect>();
  open.forEach((w, i) => out.set(w.key, (!mobile && w.custom) || auto[i]));
  // cadangan untuk jendela menutup tanpa kotak beku: kotak tunggalnya sendiri (tidak pernah undefined)
  for (const w of ws) if (w.closing) out.set(w.key, w.frozen ?? windowRect(vp, sizeOf(w.win), mobile, vp.insets));
  return out;
}

/** Jendela `key` mulai menutup: kotaknya dibekukan di posisi terakhir supaya tidak ikut bergeser. */
function shut(ws: PlacedWin[], key: number, layout: Layout): PlacedWin[] {
  const rects = placeWins(ws, layout);
  return ws.map((w) => (w.key === key && !w.closing ? { ...w, closing: true, frozen: rects.get(w.key) } : w));
}

const rectOf = (el: Element | null): Rect | null => {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
};

function FolderIcon({ kind }: { kind: Folder }) {
  if (kind === 'projects') {
    return (
      <svg viewBox="0 0 48 48" aria-hidden>
        <rect x="6" y="9" width="36" height="30" rx="6" fill="none" stroke="currentColor" strokeWidth="2.4" />
        <path d="M6 16h36" stroke="currentColor" strokeWidth="2.4" />
        <path d="m19 23-5 5 5 5M29 23l5 5-5 5M26 22l-4 12" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  // folder Tools: grid 2×2 ikon mini isinya, sisanya slot kosong (seperti folder cutefish)
  return (
    <span className="folder-grid" aria-hidden>
      {[0, 1, 2, 3].map((i) => (runnables[i] ? <ProjectTile key={i} id={runnables[i].id} size={44} /> : <span key={i} className="folder-slot" />))}
    </span>
  );
}

/** Desktop Tools: jam, folder Projects (perkenalan) dan Tools (langsung berjalan), jendela, dock. */
export function ToolsDesktop() {
  const reduced = !!useReducedMotion();
  const vp = useViewport();
  const mobile = vp.w <= MOBILE_MAX;
  // jendela terpasang, urut buka (urutan DOM tetap: seretan tidak putus saat urutan tumpuk berubah);
  // `z` = urutan tumpuk, `custom` = kotak hasil seret/resize, yang menutup tetap terpasang sampai onExited
  const [wins, setWins] = useState<PlacedWin[]>([]);
  // dibaca updater setWins: tata letak saat jendela mulai menutup (disinkronkan setiap commit)
  const layout = useRef<Layout>({ vp, mobile });
  useLayoutEffect(() => {
    layout.current = { vp, mobile };
  });
  const seq = useRef(0);
  const zSeq = useRef(0);
  const live = wins.filter((w) => !w.closing);
  const front = live.reduce<(typeof live)[number] | null>((a, w) => (!a || w.z > a.z ? w : a), null);
  const win = front?.win ?? null;
  // modal folder tetap terpasang selama animasi tutupnya (closing) lalu dilepas lewat onExited
  const [folder, setFolder] = useState<{ originEl: HTMLElement; closing: false | 'card' | 'fade'; below?: boolean } | null>(null);
  // folder/ikon dock yang membuka lapisan: fokus kembali ke sini saat semua ditutup
  const returnTo = useRef<Folder | null>(null);
  // tool yang dipilih dari modal (null = modal ditutup tanpa memilih)
  const picked = useRef<Runnable['id'] | null>(null);

  const sameWin = (a: Win, b: Win) => a.kind === b.kind && (a.kind === 'projects' || (b.kind === 'app' && a.id === b.id));
  const openWin = useCallback(
    (next: Win, origin: Rect | null) => {
      setWins((ws) => {
        const z = ++zSeq.current;
        const same = ws.find((w) => !w.closing && sameWin(w.win, next));
        if (same) return ws.map((w) => (w === same ? { ...w, z } : w)); // sudah terbuka: cukup maju ke depan
        // multitask seperti cutefish; layar penuh (4 desktop, 2 ponsel): jendela tertua menutup
        const open = ws.filter((w) => !w.closing);
        const kept = open.length >= capacity(layout.current.mobile) ? shut(ws, open[0].key, layout.current) : ws;
        return [...kept, { key: ++seq.current, win: next, origin, closing: false, z, custom: null }];
      });
    },
    [],
  );
  const closeWin = useCallback((key: number) => setWins((ws) => shut(ws, key, layout.current)), []);
  const toFront = useCallback(
    (key: number) =>
      setWins((ws) => {
        const top = Math.max(0, ...ws.map((w) => w.z));
        const me = ws.find((w) => w.key === key);
        if (!me || me.z === top) return ws;
        const z = ++zSeq.current;
        return ws.map((w) => (w.key === key ? { ...w, z } : w));
      }),
    [],
  );
  const setBounds = useCallback((key: number, r: Rect) => setWins((ws) => ws.map((w) => (w.key === key ? { ...w, custom: r } : w))), []);
  const winExited = useCallback((key: number) => setWins((ws) => ws.filter((w) => w.key !== key)), []);
  const closeFolder = useCallback(
    (mode: 'card' | 'fade' = 'card') => setFolder((f) => (f && !f.closing ? { ...f, closing: mode } : f)),
    [],
  );
  const folderExited = useCallback(() => setFolder(null), []);
  // folder yang sedang menutup tidak lagi menghalangi jendela dan dock
  const folderBlocking = !!folder && !folder.closing;

  const openFolder = (kind: Folder, el: HTMLElement) => {
    returnTo.current = kind;
    if (kind === 'projects') openWin({ kind: 'projects' }, rectOf(el.querySelector('.tools-folder-card') ?? el));
    else setFolder({ originEl: el, closing: false });
  };

  const pick = (id: Runnable['id'], from: Rect) => {
    picked.current = id;
    // seperti cutefish: folder turun ke bawah jendela lalu menutup biasa (mengalir ke kartu) di belakangnya
    setFolder((f) => (f && !f.closing ? { ...f, closing: 'card', below: true } : f));
    openWin({ kind: 'app', id }, from);
  };

  useEffect(() => clearExitOnRestore(), []);

  // Esc menutup lapisan teratas: modal folder dulu, baru jendela
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Esc yang sudah dipakai isi jendela (mis. mengosongkan pencarian) tidak menutup apa-apa
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (folder) closeFolder(); // sedang menutup: Esc berikutnya tidak menembus ke jendela
      else if (front) closeWin(front.key);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [folder, front, closeFolder, closeWin]);

  // semua lapisan tertutup: fokus kembali ke folder yang membukanya (menunggu commit: <main> masih inert)
  const anyOpen = !!win || !!folder;
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !anyOpen && returnTo.current) {
      document.querySelector<HTMLElement>(`.tools-folder[data-folder="${returnTo.current}"]`)?.focus({ preventScroll: true });
    }
    wasOpen.current = anyOpen;
  }, [anyOpen]);

  // modal ditutup sementara jendela masih terbuka: fokus ke ikon Tools di dock, atau ke jendela
  // yang sama bila tool yang dipilih memang sudah terbuka (jendela baru memfokus dirinya sendiri)
  const winId = win?.kind === 'app' ? win.id : win ? 'projects' : null;
  const wasFolder = useRef(false);
  useEffect(() => {
    if (wasFolder.current && !folder && winId) {
      if (picked.current === null) document.querySelector<HTMLElement>('.dock-item[data-folder="tools"]')?.focus({ preventScroll: true });
      else if (picked.current === winId) {
        // Calculator: kembali ke kolom masukannya; tool lain: tombol tutup
        const target = winId === 'calculator' ? '.calc-input' : '.tw-close';
        document.querySelector<HTMLElement>(`.tool-window[data-win="${winId}"] ${target}`)?.focus({ preventScroll: true });
      }
    }
    if (!folder) picked.current = null;
    wasFolder.current = !!folder;
  }, [folder, winId]);

  const rects = placeWins(wins, { vp, mobile });

  // jam turun ke tengah ruang di atas dock selama ada jendela (setClockCentered cutefish)
  const desktopRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = desktopRef.current?.querySelector<HTMLElement>('.tools-clock');
    if (!el) return;
    // offsetTop tidak terpengaruh transform: posisi alami jam
    const natural = el.offsetTop + el.offsetHeight / 2;
    const dy = win ? clockShift(vp.h - DOCK_SPACE - vp.insets.bottom, natural, el.offsetHeight) : 0;
    el.style.setProperty('--clock-dy', `${Math.round(dy)}px`);
  }, [win, vp]);

  const folderW = Math.min(420, vp.w - 32);
  const folderH = 72 + runnables.length * 80 + 16;
  const folderRect: Rect = { x: Math.round((vp.w - folderW) / 2), y: Math.max(16, Math.round((vp.h - folderH) / 2)), w: folderW, h: folderH };

  const folderButton = (kind: Folder, label: string, cls: string) => (
    <button type="button" className={cls} data-folder={kind} onClick={(e) => openFolder(kind, e.currentTarget)} aria-haspopup="dialog" aria-label={kind === 'tools' ? 'Folder Tools' : 'Folder Projects'}>
      <span className="tools-folder-card" aria-hidden>
        <FolderIcon kind={kind} />
      </span>
      <span className="tools-folder-label">{label}</span>
    </button>
  );

  return (
    <>
      <Wallpaper />
      <div id="tools-safe" aria-hidden />
      {/* di ponsel jendela menutupi tombol Home: jangan biarkan fokus mendarat di tombol yang tak terlihat */}
      <a
        className="tools-home"
        href={import.meta.env.BASE_URL}
        onClick={(e) => {
          // klik biasa: Tools memudar dulu seperti saat masuk; ctrl/cmd/tengah tetap buka tab baru
          if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
          e.preventDefault();
          leaveTo(import.meta.env.BASE_URL, reduced);
        }} inert={folderBlocking || (!!win && mobile)} aria-label="Kembali ke Home" title="Kembali ke Home">
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
          <path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      </a>

      <main ref={desktopRef} className={win ? 'tools-desktop has-window' : 'tools-desktop'} inert={anyOpen} aria-hidden={anyOpen || undefined}>
        <Clock />
        <div className="tools-folders" lang="en">
          {folderButton('projects', 'Projects', 'tools-folder')}
          {folderButton('tools', 'Tools', 'tools-folder')}
        </div>
      </main>

      {/* lapisan jendela z 30: urutan tumpuk antarjendela tinggal di dalamnya, di atas folder yang turun (z 25) */}
      <div className="tools-stage">
      {wins.map((w) => (
        <ToolWindowFor
          key={w.key}
          win={w.win}
          rect={rects.get(w.key)!}
          origin={w.origin}
          reduced={reduced}
          inert={folderBlocking}
          closing={w.closing}
          z={w.z}
          vp={vp}
          movable={!mobile}
          onFront={() => toFront(w.key)}
          onBounds={(r) => setBounds(w.key, r)}
          onClose={() => closeWin(w.key)}
          onExited={() => winExited(w.key)}
          onRun={(id, from) => openWin({ kind: 'app', id }, from)}
        />
      ))}
      </div>

      <AnimatePresence>
        {win && (
          <motion.nav
            className="tools-dock"
            aria-label="Dok aplikasi"
            lang="en"
            inert={folderBlocking}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0, transition: reduced ? FADE : { duration: 0.42, ease: [0.22, 1, 0.36, 1] } }}
            exit={reduced ? { opacity: 0, transition: FADE } : { opacity: 0, y: 24, transition: { duration: 0.22 } }}
          >
            {folderButton('projects', 'Projects', 'dock-item')}
            {folderButton('tools', 'Tools', 'dock-item')}
          </motion.nav>
        )}
      </AnimatePresence>

      {folder && (
        <FolderModal
          title="Tools"
          items={runnables}
          originEl={folder.originEl}
          rect={folderRect}
          reduced={reduced}
          closing={folder.closing}
          belowWindows={!!folder.below}
          onPick={pick}
          onRequestClose={() => closeFolder('card')}
          onExited={folderExited}
        />
      )}
    </>
  );
}

function ToolWindowFor({
  win,
  rect,
  origin,
  reduced,
  inert,
  closing,
  z,
  vp,
  movable,
  onFront,
  onBounds,
  onClose,
  onExited,
  onRun,
}: {
  z: number;
  vp: { w: number; h: number };
  movable: boolean;
  onFront: () => void;
  onBounds: (r: Rect) => void;
  win: Win;
  rect: Rect;
  origin: Rect | null;
  reduced: boolean;
  inert: boolean;
  closing: boolean;
  onClose: () => void;
  onExited: () => void;
  onRun: (id: Runnable['id'], from: Rect) => void;
}) {
  const common = { rect, origin, reduced, inert, closing, z, vp, movable, onFront, onBounds, onClose, onExited };
  if (win.kind === 'projects') {
    return (
      <ToolWindow id="projects" title="Projects" {...common} focusClose={false}>
        <ProjectsContent reduced={reduced} onRun={onRun} />
      </ToolWindow>
    );
  }
  const tool = runnableById(win.id);
  return (
    <ToolWindow id={tool.id} title={tool.name} {...common} focusClose={tool.id !== 'calculator'}>
      {/* tool native seperti di desktop cutefish (bukan iframe web app) */}
      {tool.id === 'calculator' ? <CalculatorTool /> : <LocalKeyTool />}
    </ToolWindow>
  );
}
