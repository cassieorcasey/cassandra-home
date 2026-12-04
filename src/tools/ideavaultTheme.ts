/*
 * Palet Material 3 IdeaVault: seed mist blue (keluarga palet Mist segar desktop Projects), terang dan gelap. Tema mengikuti
 * perangkat lewat light-dark() (suite memakai color-scheme: light dark).
 * Kedalaman dari warna permukaan, bukan bayangan.
 */

export type IvRole =
  | 'primary'
  | 'onPrimary'
  | 'primaryContainer'
  | 'onPrimaryContainer'
  | 'surface'
  | 'surfaceContainer'
  | 'surfaceContainerHigh'
  | 'onSurface'
  | 'onSurfaceVariant'
  | 'outline'
  | 'outlineVariant'
  | 'error'
  | 'onError';

export const IV: Readonly<Record<IvRole, string>> = {
  primary: '#3D5F90',
  onPrimary: '#FFFFFF',
  primaryContainer: '#D5E3FF',
  onPrimaryContainer: '#001B3C',
  surface: '#F9F9FF',
  surfaceContainer: '#EDEDF4',
  surfaceContainerHigh: '#E7E8EE',
  onSurface: '#191C20',
  onSurfaceVariant: '#43474E',
  outline: '#74777F',
  outlineVariant: '#C4C6CF',
  error: '#BA1A1A',
  onError: '#FFFFFF',
};

/** Palet gelap Material 3 dari seed yang sama. */
export const IV_DARK: Readonly<Record<IvRole, string>> = {
  primary: '#A7C8FF',
  onPrimary: '#03305F',
  primaryContainer: '#224777',
  onPrimaryContainer: '#D5E3FF',
  surface: '#111318',
  surfaceContainer: '#1D2024',
  surfaceContainerHigh: '#282A2F',
  onSurface: '#E2E2E9',
  onSurfaceVariant: '#C4C6CF',
  outline: '#8E9099',
  outlineVariant: '#43474E',
  error: '#FFB4AB',
  onError: '#690005',
};

/** Radius bentuk Material (px). */
export const IV_SHAPE = { field: 28, card: 16, chip: 8, fab: 16, sheet: 28 } as const;
/** Opasitas lapisan keadaan Material. */
export const IV_STATE = { hover: 0.08, focus: 0.1, pressed: 0.1 } as const;

const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/** Tiap peran menjadi variabel CSS `--iv-<kebab>` = light-dark(terang, gelap), dipasang inline di akar tool. */
export function ivStyle(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const role of Object.keys(IV) as IvRole[]) out[`--iv-${kebab(role)}`] = `light-dark(${IV[role]}, ${IV_DARK[role]})`;
  return out;
}

const channel = (v: number) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
};

/** Rasio kontras WCAG 2 untuk dua warna `#RRGGBB`. */
export function contrastRatio(fg: string, bg: string): number {
  const [a, b] = [luminance(fg), luminance(bg)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
