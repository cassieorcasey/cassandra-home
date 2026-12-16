import { useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { islandReserve, MOBILE_MAX } from '../hooks/useViewport';
import { Island } from '../components/os/Island';
import { boxTransform, cancelAnimations, IDENTITY, type Box } from '../lib/flip';
import { parseOpenTarget } from '../lib/homeMotion';
import { clearExitOnRestore } from '../lib/leave';
import { usePerfLite } from '../hooks/usePerfLite';
import { ARRIVAL } from './arrival';
import { Clock } from './Clock.tsx';
import { CalculatorTool } from './CalculatorTool';
import { ChopTool } from './ChopTool';
import { IdeaVaultTool } from './IdeaVaultTool';
import { LocalKeyTool } from './LocalKeyTool';
import { FolderModal } from './FolderModal';
import { ProjectTile } from './ProjectTile';
import { FolderIcon } from './WorkspaceFolderFace';
import { installPoke } from './poke';
import { ProjectsContent } from './ProjectsContent';
import { ToolWindow } from './ToolWindow';
import {
  entriesForFolder,
  itemsForSubfolder,
  runnableById,
  subfolderById,
  workspaceFolders,
  type FolderEntry,
  type Runnable,
  type RunnableFolder,
  type SubfolderId,
  type WorkspaceFolder,
} from './tools';
import { VertexTool } from './VertexTool';
import { Wallpaper } from './Wallpaper';
import {
  clockShift,
  compactZones,
  DOCK_EASE,
  DOCK_MORPH_MS,
  DOCK_SPACE,
  DOCK_STAGGER_MS,
  EDGE,
  layoutZones,
  PHONE_EDGE,
  rectToBox,
  windowRect,
  zoneForNew,
  type Insets,
  type Rect,
} from './windows';

type Folder = WorkspaceFolder;
type Win = { kind: 'projects' } | { kind: 'app'; id: Runnable['id'] };

const PROJECTS_SIZE = { w: 620, h: 760 };
const FOLDERS: Folder[] = ['projects', 'tools', 'models'];
const FADE_MS = 120;

const rectOf = (el: Element | null): Rect | null => {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
};

/** Kotak yang terlihat (ikut transform animasi yang sedang berjalan, jadi interupsi tidak melompat). */
const boxOf = (el: Element): Box => rectToBox(rectOf(el)!);

/**
 * Folder desktop ↔ dock seperti cutefish: jendela pertama dibuka → kartu folder terbang mengecil ke
 * slotnya di dock; jendela terakhir ditutup → ikon dock terbang membesar kembali ke grid. Yang
 * dianimasikan selalu elemen tujuan (FLIP), dari kotak asal yang sedang terlihat.
 */
function flyFolders(desk: HTMLElement, dock: HTMLElement, toDock: boolean, reduced: boolean) {
  const deskCard = (k: Folder) => desk.querySelector<HTMLElement>(`.tools-folder[data-folder="${k}"] .tools-folder-card`);
  const dockCard = (k: Folder) => dock.querySelector<HTMLElement>(`.dock-item[data-folder="${k}"] .tools-folder-card`);
  const pairs = FOLDERS.map((k) => (toDock ? { from: deskCard(k), to: dockCard(k) } : { from: dockCard(k), to: deskCard(k) }));
  const folders = desk.querySelector<HTMLElement>('.tools-folders');
  const labels = [...desk.querySelectorAll<HTMLElement>('.tools-folder-label')];
  const bg = dock.querySelector<HTMLElement>('.dock-bg');
  // kotak asal diukur dulu, sebelum animasi apa pun dibatalkan
  const fromBoxes = pairs.map((p) => (p.from ? boxOf(p.from) : null));
  for (const el of [...pairs.flatMap((p) => [p.from, p.to]), ...labels, folders, bg, dock]) if (el) cancelAnimations(el);

  if (reduced) {
    // tanpa terbang: dock dan folder cukup crossfade
    if (toDock) dock.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS });
    else if (folders) folders.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS });
    return;
  }
  pairs.forEach((p, i) => {
    const from = fromBoxes[i];
    if (!p.to || !from) return;
    p.to.style.transformOrigin = '0 0';
    const a = p.to.animate([{ transform: boxTransform(boxOf(p.to), from) }, { transform: IDENTITY }], {
      duration: DOCK_MORPH_MS,
      delay: i * DOCK_STAGGER_MS,
      easing: DOCK_EASE,
      fill: 'backwards',
    });
    a.onfinish = () => {
      p.to!.style.transformOrigin = '';
    };
  });
  if (toDock) {
    // pil dock muncul di bawah ikon yang sedang mendarat
    bg?.animate([{ opacity: 0, transform: 'scale(0.96)' }, { opacity: 1, transform: 'none' }], { duration: 220, delay: 120, easing: DOCK_EASE, fill: 'backwards' });
  } else {
    // pil dock (sudah tersembunyi) memudar keluar di tempat; ikonnya sudah menjadi kartu desktop
    bg?.animate(
      [
        { visibility: 'visible', opacity: 1 },
        { visibility: 'visible', opacity: 0 },
      ],
      { duration: 200, easing: 'ease-out' },
    );
    desk.querySelectorAll('.tools-folder-label').forEach((el) => el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: 160, easing: 'ease-out', fill: 'backwards' }));
  }
}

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
  /** zona (layar) jendela ini; jendela melebihi kapasitas pindah ke zona di kanan seperti cutefish */
  zone: number;
  frozen?: Rect;
}
type Layout = { vp: { w: number; h: number; insets: Insets }; mobile: boolean };
/** jendela terpasang + zona yang sedang dilihat, diubah bersama supaya selalu konsisten */
interface Desk {
  ws: PlacedWin[];
  cur: number;
}

/** Zona jendela yang masih terbuka dirapatkan (compactZones cutefish) dan ditulis kembali ke datanya. */
function normalize(d: Desk, mobile: boolean, follow?: number): Desk {
  const live = d.ws.filter((w) => !w.closing);
  const followIdx = follow === undefined ? undefined : live.findIndex((w) => w.key === follow);
  const z = compactZones(live.map((w) => w.zone), d.cur, mobile, followIdx !== undefined && followIdx >= 0 ? followIdx : undefined);
  const byKey = new Map(live.map((w, i) => [w.key, z.zones[i]] as const));
  return { ws: d.ws.map((w) => (byKey.has(w.key) ? { ...w, zone: byKey.get(w.key)! } : w)), cur: z.current };
}

const sizeOf = (w: Win) => (w.kind === 'app' ? runnableById(w.id).size : PROJECTS_SIZE);

/**
 * Kotak setiap jendela, murni dari data: yang menutup memakai kotak bekunya; yang terbuka memakai
 * hasil seret/resize (desktop) atau tata letak otomatis cutefish menurut urutan buka.
 */
function placeWins(ws: PlacedWin[], { vp, mobile }: Layout): { rects: Map<number, Rect>; shift: number } {
  const open = ws.filter((w) => !w.closing);
  const zones = compactZones(open.map((w) => w.zone), 0, mobile).zones;
  const { rects: auto, shift } = layoutZones(vp, open.map((w) => sizeOf(w.win)), zones, mobile, vp.insets);
  const out = new Map<number, Rect>();
  // hasil seret/resize hanya berlaku selama semuanya muat di satu zona (cutefish melepas customBounds lainnya)
  open.forEach((w, i) => out.set(w.key, (!mobile && shift === 0 && w.custom) || auto[i]));
  // cadangan untuk jendela menutup tanpa kotak beku: kotak tunggalnya sendiri (tidak pernah undefined)
  for (const w of ws) if (w.closing) out.set(w.key, w.frozen ?? windowRect(vp, sizeOf(w.win), mobile, vp.insets));
  return { rects: out, shift };
}

/** Jendela `key` mulai menutup: kotaknya dibekukan di posisi terakhir supaya tidak ikut bergeser. */
function shut(ws: PlacedWin[], key: number, layout: Layout): PlacedWin[] {
  const { rects } = placeWins(ws, layout);
  return ws.map((w) => (w.key === key && !w.closing ? { ...w, closing: true, frozen: rects.get(w.key) } : w));
}

/** Jeda `tools-in` jam & folder dari jadwal kedatangan (arrival.ts), dibaca tools.css. */
const ARRIVE_VARS = {
  '--arrive-clock': `${ARRIVAL.clockDelay}ms`,
  '--arrive-folder': `${ARRIVAL.folderDelay}ms`,
  '--arrive-folder-2': `${ARRIVAL.folderDelay + ARRIVAL.folderStagger}ms`,
  '--arrive-folder-3': `${ARRIVAL.folderDelay + 2 * ARRIVAL.folderStagger}ms`,
  '--arrive-rise': `${ARRIVAL.riseMs}ms`,
} as React.CSSProperties;

/** Desktop Tools: jam, folder Projects (perkenalan), Python Tools, dan Model Tools, jendela, dock. */
export function ToolsDesktop() {
  const reduced = !!useReducedMotion();
  const lite = usePerfLite();
  const raw = useViewport();
  const mobile = raw.w <= MOBILE_MAX;
  // ruang pulau sistem di atas (sama dengan stageRect Home: 56 desktop, 48 + safe area ponsel),
  // lewat insets.top supaya windowRect/layoutZones (yang menambah EDGE / PHONE_EDGE) menaruh jendela di bawahnya
  const vp = useMemo(
    () => ({ ...raw, insets: { ...raw.insets, top: raw.insets.top + islandReserve(mobile) - (mobile ? PHONE_EDGE : EDGE) } }),
    [raw, mobile],
  );
  // jendela terpasang, urut buka (urutan DOM tetap: seretan tidak putus saat urutan tumpuk berubah);
  // `z` = urutan tumpuk, `custom` = kotak hasil seret/resize, yang menutup tetap terpasang sampai onExited
  const [desk, setDesk] = useState<Desk>(() => {
    const target = parseOpenTarget(window.location.search);
    if (!target) return { ws: [], cur: 0 };
    const initialWin: Win = target === 'projects' ? { kind: 'projects' } : { kind: 'app', id: target };
    return { ws: [{ key: 1, win: initialWin, origin: null, closing: false, z: 1, custom: null, zone: 0 }], cur: 0 };
  });
  useEffect(() => {
    if (!parseOpenTarget(window.location.search)) return;
    try {
      window.history.replaceState(null, '', window.location.pathname);
    } catch {
      /* history diblokir */
    }
  }, []);
  const wins = desk.ws;
  const setWins = useCallback((f: (ws: PlacedWin[]) => PlacedWin[]) => setDesk((d) => ({ ...d, ws: f(d.ws) })), []);
  // dibaca updater setWins: tata letak saat jendela mulai menutup (disinkronkan setiap commit)
  const layout = useRef<Layout>({ vp, mobile });
  useLayoutEffect(() => {
    layout.current = { vp, mobile };
  });
  const seq = useRef(desk.ws.length);
  const zSeq = useRef(desk.ws.length);
  const live = wins.filter((w) => !w.closing);
  const front = live.reduce<(typeof live)[number] | null>((a, w) => (!a || w.z > a.z ? w : a), null);
  const win = front?.win ?? null;
  // modal folder tetap terpasang selama animasi tutupnya (closing) lalu dilepas lewat onExited
  const [folder, setFolder] = useState<{
    kind: RunnableFolder;
    sub: SubfolderId | null;
    originEl: HTMLElement;
    closing: false | 'card' | 'fade';
    below?: boolean;
  } | null>(null);
  // folder/ikon dock yang membuka lapisan: fokus kembali ke sini saat semua ditutup
  const returnTo = useRef<Folder | null>(null);
  // folder modal terakhir yang dibuka, untuk memulihkan fokus ke tombol dock asal saat dibatalkan
  const lastModalKind = useRef<RunnableFolder>('tools');
  // tool yang dipilih dari modal (null = modal ditutup tanpa memilih)
  const picked = useRef<Runnable['id'] | null>(null);

  const sameWin = (a: Win, b: Win) => a.kind === b.kind && (a.kind === 'projects' || (b.kind === 'app' && a.id === b.id));
  // tombol Back ponsel menutup jendela terdepan (ensureHistoryGuard + popstate cutefish)
  const historyGuard = useRef(false);
  const ignorePop = useRef(false);
  const fromPop = useRef(false);
  const liveKeys = useRef<number[]>([]);
  useLayoutEffect(() => {
    liveKeys.current = wins.filter((w) => !w.closing).map((w) => w.key);
  });
  const ensureHistoryGuard = useCallback(() => {
    if (!layout.current.mobile || historyGuard.current) return;
    try {
      window.history.pushState({ toolsWindow: true }, '');
      historyGuard.current = true;
    } catch {
      /* history diblokir: Back tetap meninggalkan halaman */
    }
  }, []);

  const openWin = useCallback(
    (next: Win, origin: Rect | null) => {
      setDesk((d0) => {
        const z = ++zSeq.current;
        const same = d0.ws.find((w) => !w.closing && sameWin(w.win, next));
        // sudah terbuka: maju ke depan dan pindah ke zonanya
        if (same) {
          const d = normalize(d0, layout.current.mobile, same.key);
          return { ...d, ws: d.ws.map((w) => (w.key === same.key ? { ...w, z } : w)) };
        }
        // multitask seperti cutefish: zona yang penuh (4 desktop, 2 ponsel) diteruskan ke zona di kanan;
        // tampilan tetap di zona sekarang, jendela baru mengintip di tepi
        const d = normalize(d0, layout.current.mobile);
        const live = d.ws.filter((w) => !w.closing);
        const zone = zoneForNew(live.map((w) => w.zone), d.cur, layout.current.mobile);
        return { ws: [...d.ws, { key: ++seq.current, win: next, origin, closing: false, z, custom: null, zone }], cur: live.length ? d.cur : 0 };
      });
      ensureHistoryGuard();
    },
    [ensureHistoryGuard],
  );
  const closeWin = useCallback((key: number) => {
    // jendela terakhir ditutup bukan lewat Back: buang entri history penjaganya
    const remaining = liveKeys.current.filter((k) => k !== key).length;
    if (remaining === 0 && historyGuard.current && !fromPop.current) {
      historyGuard.current = false;
      ignorePop.current = true;
      window.history.back();
    }
    setDesk((d) => normalize({ ...d, ws: shut(d.ws, key, layout.current) }, layout.current.mobile));
  }, []);
  const goToZone = useCallback((zone: number) => setDesk((d) => ({ ...normalize(d, layout.current.mobile), cur: zone })), []);
  const toFront = useCallback(
    (key: number) =>
      setDesk((d0) => {
        // ketuk jendela di zona lain: pindah ke zonanya (pointerdown cutefish)
        const d = normalize(d0, layout.current.mobile, key);
        const top = Math.max(0, ...d.ws.map((w) => w.z));
        const me = d.ws.find((w) => w.key === key);
        if (!me) return d0;
        if (me.z === top) return d.cur === d0.cur ? d0 : d;
        const z = ++zSeq.current;
        return { ...d, ws: d.ws.map((w) => (w.key === key ? { ...w, z } : w)) };
      }),
    [],
  );

  useEffect(() => {
    const onPop = () => {
      if (ignorePop.current) {
        ignorePop.current = false;
        return;
      }
      const keys = liveKeys.current;
      if (!keys.length) return;
      historyGuard.current = false;
      fromPop.current = true;
      closeWin(keys[keys.length - 1]); // jendela yang terakhir dibuka
      fromPop.current = false;
      if (keys.length > 1) ensureHistoryGuard();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [closeWin, ensureHistoryGuard]);
  const setBounds = useCallback((key: number, r: Rect) => setWins((ws) => ws.map((w) => (w.key === key ? { ...w, custom: r } : w))), [setWins]);
  const winExited = useCallback((key: number) => setWins((ws) => ws.filter((w) => w.key !== key)), [setWins]);
  const closeFolder = useCallback(
    (mode: 'card' | 'fade' = 'card') => setFolder((f) => (f && !f.closing ? { ...f, closing: mode } : f)),
    [],
  );
  const enterSubfolder = useCallback((sub: SubfolderId) => setFolder((f) => (f && !f.closing ? { ...f, sub } : f)), []);
  const leaveSubfolder = useCallback(() => setFolder((f) => (f && !f.closing ? { ...f, sub: null } : f)), []);
  const folderExited = useCallback(() => setFolder(null), []);
  // folder yang sedang menutup tidak lagi menghalangi jendela dan dock
  const folderBlocking = !!folder && !folder.closing;

  const openFolder = (kind: Folder, el: HTMLElement) => {
    returnTo.current = kind;
    if (kind === 'projects') openWin({ kind: 'projects' }, rectOf(el.querySelector('.tools-folder-card') ?? el));
    else {
      lastModalKind.current = kind;
      setFolder({ kind, sub: null, originEl: el, closing: false });
    }
  };

  const pick = (id: Runnable['id'], from: Rect) => {
    picked.current = id;
    // seperti cutefish: folder turun ke bawah jendela lalu menutup biasa (mengalir ke kartu) di belakangnya
    setFolder((f) => (f && !f.closing ? { ...f, closing: 'card', below: true } : f));
    openWin({ kind: 'app', id }, from);
  };

  useEffect(() => clearExitOnRestore(), []);
  // ikon bergerak saat hover/disentuh (satu listener terdelegasi, tanpa state React)
  useEffect(() => installPoke(), []);

  // Esc menutup lapisan teratas: keluar dari subfolder dulu, lalu modal folder, baru jendela
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Esc yang sudah dipakai isi jendela (mis. mengosongkan pencarian atau menutup panel internal) tidak menutup apa-apa
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (folder) {
        if (!folder.closing && folder.sub) leaveSubfolder();
        else closeFolder(); // sedang menutup: Esc berikutnya tidak menembus ke jendela
      } else if (front) {
        closeWin(front.key);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [folder, front, leaveSubfolder, closeFolder, closeWin]);

  // semua lapisan tertutup: fokus kembali ke folder yang membukanya (menunggu commit: <main> masih inert)
  const anyOpen = !!win || !!folder;
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !anyOpen && returnTo.current) {
      document.querySelector<HTMLElement>(`.tools-folder[data-folder="${returnTo.current}"]`)?.focus({ preventScroll: true });
    }
    wasOpen.current = anyOpen;
  }, [anyOpen]);

  // modal ditutup sementara jendela masih terbuka: fokus kembali ke tombol folder asal di dock, atau ke jendela
  // yang sama bila tool yang dipilih memang sudah terbuka (jendela baru memfokus dirinya sendiri)
  const winId = win?.kind === 'app' ? win.id : win ? 'projects' : null;
  const wasFolder = useRef(false);
  useEffect(() => {
    if (wasFolder.current && !folder && winId) {
      if (picked.current === null) {
        document.querySelector<HTMLElement>(`.dock-item[data-folder="${lastModalKind.current}"]`)?.focus({ preventScroll: true });
      } else if (picked.current === winId) {
        // Calculator, IdeaVault, dan Vertex: kembali ke kolom masukannya; tool lain: tombol tutup
        const target =
          winId === 'calculator'
            ? '.calc-input'
            : winId === 'ideavault'
              ? '.iv-input'
              : winId === 'vertex'
                ? '.vertex-price'
                : '.tw-close';
        const el = document.querySelector<HTMLElement>(`.tool-window[data-win="${winId}"] ${target}`);
        el?.focus({ preventScroll: true });
        // draft IdeaVault yang dipulihkan: kursor di akhir teks
        if (el instanceof HTMLTextAreaElement) el.setSelectionRange(el.value.length, el.value.length);
      }
    }
    if (!folder) picked.current = null;
    wasFolder.current = !!folder;
  }, [folder, winId]);

  const { rects, shift } = placeWins(wins, { vp, mobile });
  // zona yang dilihat dihitung ulang setiap render: kapasitas berubah saat layar diputar/diubah ukurannya
  const zoneView = compactZones(live.map((w) => w.zone), desk.cur, mobile);
  const stageX = zoneView.current * shift;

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

  // folder desktop ↔ dock: terbang setiap kali ada/tidaknya jendela berganti (sebelum paint)
  const dockRef = useRef<HTMLElement>(null);
  const hasWin = !!win;
  const hadWin = useRef(hasWin);
  useLayoutEffect(() => {
    if (hadWin.current === hasWin) return;
    hadWin.current = hasWin;
    if (desktopRef.current && dockRef.current) flyFolders(desktopRef.current, dockRef.current, hasWin, reduced);
  }, [hasWin, reduced]);

  const modalEntries: readonly FolderEntry[] = folder
    ? folder.sub
      ? itemsForSubfolder(folder.sub).map((item): FolderEntry => ({ kind: 'app', item }))
      : entriesForFolder(folder.kind)
    : [];
  const modalTitle = folder
    ? folder.sub
      ? subfolderById(folder.sub).name
      : workspaceFolders[folder.kind]
    : workspaceFolders.tools;
  const folderW = Math.min(420, vp.w - 32);
  // modal folder tidak naik ke bawah pulau dan menyisakan area dock bila jendela terbuka
  const folderTop = raw.insets.top + islandReserve(mobile);
  const nominalFolderH = 72 + modalEntries.length * 80 + 16;
  const safeMaxFolderH = Math.max(152, vp.h - folderTop - (win ? DOCK_SPACE : 16) - raw.insets.bottom);
  const folderH = Math.min(nominalFolderH, safeMaxFolderH);
  const folderRect: Rect = {
    x: Math.round((vp.w - folderW) / 2),
    y: Math.max(folderTop, Math.round((vp.h - folderH) / 2)),
    w: folderW,
    h: folderH,
  };

  const folderButton = (kind: Folder, cls: string) => {
    const label = workspaceFolders[kind];
    return (
      <button
        key={kind}
        type="button"
        className={cls}
        data-folder={kind}
        onClick={(e) => openFolder(kind, e.currentTarget)}
        aria-haspopup="dialog"
        aria-label={`Folder ${label}`}
      >
        <span className="tools-folder-card" aria-hidden>
          <FolderIcon kind={kind} />
        </span>
        <span className="tools-folder-label">{label}</span>
      </button>
    );
  };

  return (
    <>
      <Wallpaper reduced={reduced} lite={lite} />
      <div id="tools-safe" aria-hidden />
      {/* pulau sistem yang sama dengan Home: Vault kembali ke Home, Projects aktif; jendela & modal di bawahnya */}
      <Island
        space="projects"
        reduced={reduced}
        blocked={folderBlocking}
      />

      <main ref={desktopRef} className={win ? 'tools-desktop has-window' : 'tools-desktop'} style={ARRIVE_VARS} inert={anyOpen} aria-hidden={anyOpen || undefined}>
        <Clock />
        <div className="tools-folders" lang="en">
          {FOLDERS.map((kind) => folderButton(kind, 'tools-folder'))}
        </div>
      </main>

      {/* lapisan jendela z 30: urutan tumpuk antarjendela tinggal di dalamnya, di atas folder yang turun (z 25) */}
      <div
        className="tools-stage"
        style={{ transform: `translateX(${-stageX}px)`, transition: reduced ? 'none' : 'transform 420ms cubic-bezier(0.16, 1, 0.3, 1)' }}
      >
      {wins.map((w) => (
        <ToolWindowFor
          key={w.key}
          win={w.win}
          rect={rects.get(w.key)!}
          origin={w.origin}
          stageX={stageX}
          reduced={reduced}
          inert={folderBlocking}
          inactive={mobile ? w.zone !== zoneView.current : w.key !== front?.key}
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

      {/* tombol panah ponsel untuk berpindah zona (stage-nav-btn cutefish), di atas jendela, di bawah dock */}
      {mobile && zoneView.max > 0 && (
        <div className="tools-zone-nav" inert={folderBlocking}>
          {zoneView.current > 0 && (
            <button type="button" className="tools-zone-btn is-left" onClick={() => goToZone(zoneView.current - 1)} aria-label="Geser ke kiri" title="Geser ke kiri">
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
                <path d="m15 6-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          )}
          {zoneView.current < zoneView.max && (
            <button type="button" className="tools-zone-btn is-right" onClick={() => goToZone(zoneView.current + 1)} aria-label="Geser ke kanan" title="Geser ke kanan">
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
                <path d="m9 6 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          )}
        </div>
      )}

      {/* selalu terpasang (tersembunyi tanpa jendela) supaya kotak ikonnya bisa diukur untuk terbang folder ↔ dock */}
      <nav ref={dockRef} className={win ? 'tools-dock is-shown' : 'tools-dock'} aria-label="Dok aplikasi" lang="en" inert={!win || folderBlocking}>
        <span className="dock-bg" aria-hidden />
        {FOLDERS.map((kind) => folderButton(kind, 'dock-item'))}
      </nav>

      {folder && (
        <FolderModal
          title={modalTitle}
          entries={modalEntries}
          originEl={folder.originEl}
          rect={folderRect}
          reduced={reduced}
          closing={folder.closing}
          belowWindows={!!folder.below}
          canBack={!!folder.sub}
          activeSubfolder={folder.sub}
          onBack={leaveSubfolder}
          onEnterSubfolder={enterSubfolder}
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
  stageX,
  reduced,
  inert,
  inactive,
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
  stageX: number;
  reduced: boolean;
  inert: boolean;
  inactive: boolean;
  closing: boolean;
  onClose: () => void;
  onExited: () => void;
  onRun: (id: Runnable['id'], from: Rect) => void;
}) {
  const common = { rect, origin, stageX, reduced, inert, closing, z, vp, movable, onFront, onBounds, onClose, onExited };
  if (win.kind === 'projects') {
    return (
      <ToolWindow id="projects" title="Projects" icon={<FolderIcon kind="projects" />} {...common} focusClose={false}>
        <ProjectsContent reduced={reduced} onRun={onRun} />
      </ToolWindow>
    );
  }
  const tool = runnableById(win.id);
  return (
    // Calculator, IdeaVault, dan Vertex memfokus kolom masukannya sendiri, bukan tombol tutup
    <ToolWindow id={tool.id} title={tool.name} icon={<ProjectTile id={tool.id} size={56} />} {...common} focusClose={tool.id === 'localkey' || tool.id === 'chop'}>
      {/* tool native seperti di desktop cutefish (bukan iframe web app) */}
      {tool.id === 'calculator' ? (
        <CalculatorTool />
      ) : tool.id === 'ideavault' ? (
        <IdeaVaultTool inactive={inactive || inert || closing} />
      ) : tool.id === 'chop' ? (
        <ChopTool />
      ) : tool.id === 'vertex' ? (
        <VertexTool />
      ) : (
        <LocalKeyTool />
      )}
    </ToolWindow>
  );
}
