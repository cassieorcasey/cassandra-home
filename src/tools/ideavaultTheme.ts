/*
 * Palet Material 3 IdeaVault: seed amber #FFB300, terang dan gelap. Tema mengikuti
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

/** Palet gelap Material 3 dari seed yang sama. */
export const IV_DARK: Readonly<Record<IvRole, string>> = {
  primary: '#F8BD48',
  onPrimary: '#412D00',
  primaryContainer: '#5D4200',
  onPrimaryContainer: '#FFDEA6',
  surface: '#17130B',
  surfaceContainer: '#231F17',
  surfaceContainerHigh: '#2E2921',
  onSurface: '#EBE1D4',
  onSurfaceVariant: '#D2C5B4',
  outline: '#9B8F80',
  outlineVariant: '#4F4538',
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
