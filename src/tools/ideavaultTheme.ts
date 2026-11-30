/*
 * Palet Material 3 IdeaVault: seed amber #FFB300, hanya palet terang (suite memakai
 * color-scheme: light). Kedalaman dari warna permukaan, bukan bayangan.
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
  primary: '#7A5900',
  onPrimary: '#FFFFFF',
  primaryContainer: '#FFDEA6',
  onPrimaryContainer: '#261900',
  surface: '#FFF8F1',
  surfaceContainer: '#F6EDE1',
  surfaceContainerHigh: '#F0E7DB',
  onSurface: '#1F1B13',
  onSurfaceVariant: '#4F4538',
  outline: '#7F7667',
  outlineVariant: '#D2C5B4',
  error: '#BA1A1A',
  onError: '#FFFFFF',
};

/** Radius bentuk Material (px). */
export const IV_SHAPE = { field: 28, card: 16, chip: 8, fab: 16, sheet: 28 } as const;
/** Opasitas lapisan keadaan Material. */
export const IV_STATE = { hover: 0.08, focus: 0.1, pressed: 0.1 } as const;

const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/** Tiap peran menjadi variabel CSS `--iv-<kebab>`, dipasang inline di akar tool. */
export function ivStyle(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [role, value] of Object.entries(IV)) out[`--iv-${kebab(role)}`] = value;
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
