import { describe, expect, it } from 'vitest';
import { IV, IV_DARK, IV_SHAPE, IV_STATE, contrastRatio, ivStyle, type IvRole } from './ideavaultTheme';

describe('ideavault theme', () => {
  it('is seeded from mist blue, not amber', () => {
    expect(IV.primary).toBe('#3D5F90');
    expect(IV_DARK.primary).toBe('#A7C8FF');
  });

  it('measures WCAG contrast', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5);
    // urutan masukan tidak berpengaruh
    expect(contrastRatio('#FFFFFF', '#3D5F90')).toBeCloseTo(contrastRatio('#3D5F90', '#FFFFFF'), 10);
  });

  it.each<[IvRole, IvRole]>([
    ['onPrimary', 'primary'],
    ['onPrimaryContainer', 'primaryContainer'],
    ['onSurface', 'surface'],
    ['onSurfaceVariant', 'surfaceContainer'],
    ['onSurfaceVariant', 'surfaceContainerHigh'],
    ['onError', 'error'],
    ['primary', 'surface'],
  ])('text role %s on %s reaches 4.5:1', (fg, bg) => {
    expect(contrastRatio(IV[fg], IV[bg])).toBeGreaterThanOrEqual(4.5);
  });

  it.each<[IvRole, IvRole]>([
    ['onPrimary', 'primary'],
    ['onPrimaryContainer', 'primaryContainer'],
    ['onSurface', 'surface'],
    ['onSurfaceVariant', 'surfaceContainer'],
    ['onSurfaceVariant', 'surfaceContainerHigh'],
    ['onError', 'error'],
    ['primary', 'surface'],
  ])('dark text role %s on %s reaches 4.5:1', (fg, bg) => {
    expect(contrastRatio(IV_DARK[fg], IV_DARK[bg])).toBeGreaterThanOrEqual(4.5);
  });

  it('dark outline on surface reaches 3:1', () => {
    expect(contrastRatio(IV_DARK.outline, IV_DARK.surface)).toBeGreaterThanOrEqual(3);
  });

  it('outline on surface reaches 3:1 for UI boundaries', () => {
    expect(contrastRatio(IV.outline, IV.surface)).toBeGreaterThanOrEqual(3);
  });

  it('matches the precomputed ratios in the plan', () => {
    const r = (fg: IvRole, bg: IvRole) => Math.round(contrastRatio(IV[fg], IV[bg]) * 100) / 100;
    expect(r('onPrimary', 'primary')).toBeCloseTo(6.49, 1);
    expect(r('onSurface', 'surface')).toBeCloseTo(16.3, 1);
    expect(r('outline', 'surface')).toBeCloseTo(4.27, 1);
  });

  it('exposes one --iv-* variable per role', () => {
    const style = ivStyle();
    const roles = Object.keys(IV) as IvRole[];
    expect(Object.keys(style)).toHaveLength(roles.length);
    expect(style['--iv-primary-container']).toBe(`light-dark(${IV.primaryContainer}, ${IV_DARK.primaryContainer})`);
    expect(style['--iv-on-surface-variant']).toBe(`light-dark(${IV.onSurfaceVariant}, ${IV_DARK.onSurfaceVariant})`);
    for (const role of roles) expect(Object.values(style)).toContain(`light-dark(${IV[role]}, ${IV_DARK[role]})`);
  });

  it('keeps Material shape and state values', () => {
    expect(IV_SHAPE).toEqual({ field: 28, card: 16, chip: 8, fab: 16, sheet: 28 });
    expect(IV_STATE).toEqual({ hover: 0.08, focus: 0.1, pressed: 0.1 });
  });
});
