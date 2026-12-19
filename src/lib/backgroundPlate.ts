import type { StageToolId } from './homeCopy';

/** Motif pelat cetak yang mengikuti tool aktif di panggung. */
export type PlateMotifId = StageToolId;

export const PLATE_MOTIFS: readonly PlateMotifId[] = ['vertex', 'localkey', 'ideavault'];

/** Tanda registrasi `+` di sudut/tepi bidang (viewBox 1440×1200). */
export const PLATE_REGISTRATION_MARKS: readonly { id: string; x: number; y: number }[] = [
  { id: 'tl', x: 40, y: 140 },
  { id: 'tr', x: 1400, y: 140 },
  { id: 'ml', x: 40, y: 600 },
  { id: 'mr', x: 1400, y: 600 },
  { id: 'bl', x: 40, y: 1160 },
  { id: 'br', x: 1400, y: 1160 },
];

/** Kurva halus di margin luar (x < 220 atau x > 1220), penerus parabola lama. */
export const VERTEX_PATHS: readonly string[] = [
  'M 0 300 Q 110 120 210 40',
  'M 1440 300 Q 1330 120 1230 40',
  'M 0 760 Q 120 560 200 380',
  'M 1440 760 Q 1320 560 1240 380',
  'M 0 1120 Q 100 930 190 800',
  'M 1440 1120 Q 1340 930 1250 800',
];

function ticks(): { x1: number; y1: number; x2: number; y2: number; major: boolean }[] {
  const out: { x1: number; y1: number; x2: number; y2: number; major: boolean }[] = [];
  for (let i = 0; i < 12; i += 1) {
    const y = 160 + i * 85;
    const major = i % 4 === 0;
    const len = major ? 56 : 32;
    out.push({ x1: 24, y1: y, x2: 24 + len, y2: y, major });
    out.push({ x1: 1416 - len, y1: y, x2: 1416, y2: y, major });
  }
  return out;
}

/** Skala pita entropi di tepi kiri dan kanan. */
export const LOCALKEY_TICKS: readonly { x1: number; y1: number; x2: number; y2: number; major: boolean }[] =
  ticks();

/** Cabang Bézier peta ide di margin. */
export const IDEAVAULT_BRANCHES: readonly { d: string }[] = [
  { d: 'M 30 220 C 90 260 120 320 170 360' },
  { d: 'M 170 360 C 120 450 90 520 60 640' },
  { d: 'M 170 360 C 200 440 190 520 200 600' },
  { d: 'M 1410 260 C 1350 300 1310 360 1270 420' },
  { d: 'M 1270 420 C 1320 520 1350 600 1380 720' },
  { d: 'M 1270 420 C 1240 500 1250 580 1240 660' },
];

export const IDEAVAULT_NODES: readonly { cx: number; cy: number; r: number }[] = [
  { cx: 30, cy: 220, r: 4 },
  { cx: 170, cy: 360, r: 6 },
  { cx: 60, cy: 640, r: 4 },
  { cx: 200, cy: 600, r: 4 },
  { cx: 1410, cy: 260, r: 4 },
  { cx: 1270, cy: 420, r: 6 },
  { cx: 1380, cy: 720, r: 4 },
  { cx: 1240, cy: 660, r: 4 },
];

/** Nilai tak dikenal/kosong jatuh ke `vertex`. */
export function normalizeMotif(value: string | null | undefined): PlateMotifId {
  return PLATE_MOTIFS.find((m) => m === value) ?? 'vertex';
}

export function plateTransitionMs(reduced: boolean): number {
  return reduced ? 80 : 380;
}
