/**
 * Auto-hide Multitask Bar (murni, tanpa React dan tanpa jam): bar tampil selama ada jendela yang
 * terlihat; setelah semua jendela diperkecil bar turun, lalu muncul lagi dari tepi bawah (kursor
 * diam di zona tepi, sentuhan, atau fokus keyboard). Waktu selalu datang dari event (`now`, ms).
 */
export const DOCK = {
  /** jeda sesudah jendela terakhir diperkecil, supaya ikon sempat mendarat di tabnya */
  hideAfterMinimizeMs: 600,
  /** tinggi zona tepi bawah yang memunculkan bar */
  edgeZonePx: 24,
  /** kursor harus diam di zona tepi selama ini sebelum bar naik */
  dwellMs: 150,
  /** bar turun selama ini sesudah kursor/sentuhan pergi */
  leaveGraceMs: 900,
} as const;

export interface DockState {
  shown: boolean;
  /** app yang sedang berjalan (jumlah tab) */
  sessions: number;
  /** jendela yang terlihat (tab dikurangi yang diperkecil) */
  visible: number;
  /** kursor di zona tepi bawah */
  inZone: boolean;
  /** kursor di atas bar */
  onBar: boolean;
  /** fokus keyboard di dalam bar */
  focused: boolean;
  /** dimunculkan lewat sentuhan (geser atau ketuk pegangan) */
  touched: boolean;
  /** tenggat munculnya, ms (dari event.now) */
  showAt: number | null;
  /** tenggat sembunyinya, ms */
  hideAt: number | null;
}

export type DockEvent =
  | { type: 'counts'; sessions: number; visible: number; now: number }
  | { type: 'pointer'; inZone: boolean; onBar: boolean; now: number }
  | { type: 'focus'; within: boolean; now: number }
  | { type: 'touch'; reveal: boolean; now: number }
  | { type: 'tick'; now: number };

export const dockInitial: DockState = {
  shown: false,
  sessions: 0,
  visible: 0,
  inZone: false,
  onBar: false,
  focused: false,
  touched: false,
  showAt: null,
  hideAt: null,
};

/** Ada yang menahan bar tetap terbuka. Zona tepi hanya menahan bar yang sudah naik (naiknya lewat dwell). */
const wanted = (s: DockState) => s.onBar || s.focused || s.touched || (s.shown && s.inZone);

export function dockStep(prev: DockState, e: DockEvent): DockState {
  const s: DockState = { ...prev };
  switch (e.type) {
    case 'counts':
      s.sessions = e.sessions;
      s.visible = e.visible;
      break;
    case 'pointer':
      s.inZone = e.inZone;
      s.onBar = e.onBar;
      break;
    case 'focus':
      s.focused = e.within;
      break;
    case 'touch':
      s.touched = e.reveal;
      break;
    case 'tick':
      break;
  }

  // tanpa sesi: tidak ada bar sama sekali
  if (s.sessions === 0) return { ...s, shown: false, touched: false, showAt: null, hideAt: null };
  // ada jendela terlihat: bar menetap (ruang 88 px untuk jendela tetap dicadangkan)
  if (s.visible > 0) return { ...s, shown: true, showAt: null, hideAt: null };

  // jendela terakhir baru diperkecil: tunggu ikonnya mendarat dulu
  if (e.type === 'counts' && prev.visible > 0 && s.shown) s.hideAt ??= e.now + DOCK.hideAfterMinimizeMs;
  // fokus keyboard / sentuhan: naik seketika
  if ((e.type === 'focus' && e.within) || (e.type === 'touch' && e.reveal)) {
    s.shown = true;
    s.showAt = null;
  }

  if (e.type === 'tick') {
    if (s.showAt !== null && e.now >= s.showAt) {
      s.showAt = null;
      if (s.inZone) s.shown = true;
    }
    if (s.hideAt !== null && e.now >= s.hideAt && !wanted(s)) {
      s.shown = false;
      s.hideAt = null;
    }
  }

  // dwell di zona tepi
  if (s.shown || !s.inZone) s.showAt = null;
  else s.showAt ??= e.now + DOCK.dwellMs;

  // masa tenggang sebelum turun
  if (!s.shown) s.hideAt = null;
  else if (wanted(s)) s.hideAt = null;
  else s.hideAt ??= e.now + DOCK.leaveGraceMs;

  return s;
}

/** Tenggat terdekat (showAt / hideAt) atau null bila tidak ada yang ditunggu. */
export const dockDeadline = (s: DockState): number | null =>
  s.showAt === null ? s.hideAt : s.hideAt === null ? s.showAt : Math.min(s.showAt, s.hideAt);

/** Titik y (koordinat viewport) berada di zona tepi bawah, di atas indikator Home. */
export const inEdgeZone = (y: number, viewportH: number, safeBottom: number) => y >= viewportH - safeBottom - DOCK.edgeZonePx;
