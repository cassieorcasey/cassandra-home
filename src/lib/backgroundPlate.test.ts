import { describe, expect, it } from 'vitest';
import {
  IDEAVAULT_BRANCHES,
  IDEAVAULT_NODES,
  LOCALKEY_TICKS,
  normalizeMotif,
  PLATE_MOTIFS,
  PLATE_REGISTRATION_MARKS,
  plateTransitionMs,
  VERTEX_PATHS,
} from './backgroundPlate';

describe('backgroundPlate', () => {
  it('exposes the three tool motifs in stable order', () => {
    expect(PLATE_MOTIFS).toEqual(['vertex', 'localkey', 'ideavault']);
  });

  it('normalizes known motifs and falls back to vertex for invalid input', () => {
    expect(normalizeMotif('vertex')).toBe('vertex');
    expect(normalizeMotif('localkey')).toBe('localkey');
    expect(normalizeMotif('ideavault')).toBe('ideavault');
    expect(normalizeMotif('unknown')).toBe('vertex');
    expect(normalizeMotif(null)).toBe('vertex');
    expect(normalizeMotif(undefined)).toBe('vertex');
  });

  it('returns shortened crossfade duration when reduced motion is active', () => {
    expect(plateTransitionMs(false)).toBe(380);
    expect(plateTransitionMs(true)).toBe(80);
  });

  it('provides non-empty geometric primitives kept inside the 1440x1200 plate viewBox', () => {
    expect(PLATE_REGISTRATION_MARKS.length).toBeGreaterThanOrEqual(4);
    expect(VERTEX_PATHS.length).toBeGreaterThanOrEqual(2);
    expect(LOCALKEY_TICKS.length).toBeGreaterThanOrEqual(12);
    expect(IDEAVAULT_BRANCHES.length).toBeGreaterThanOrEqual(3);
    expect(IDEAVAULT_NODES.length).toBeGreaterThanOrEqual(4);

    for (const mark of PLATE_REGISTRATION_MARKS) {
      expect(mark.x).toBeGreaterThanOrEqual(0);
      expect(mark.x).toBeLessThanOrEqual(1440);
      expect(mark.y).toBeGreaterThanOrEqual(0);
      expect(mark.y).toBeLessThanOrEqual(1200);
    }
    for (const tick of LOCALKEY_TICKS) {
      expect(tick.x1).toBeGreaterThanOrEqual(0);
      expect(tick.x2).toBeLessThanOrEqual(1440);
      expect(tick.y1).toBeGreaterThanOrEqual(0);
      expect(tick.y2).toBeLessThanOrEqual(1200);
    }
    for (const node of IDEAVAULT_NODES) {
      expect(node.cx).toBeGreaterThanOrEqual(0);
      expect(node.cx).toBeLessThanOrEqual(1440);
      expect(node.cy).toBeGreaterThanOrEqual(0);
      expect(node.cy).toBeLessThanOrEqual(1200);
      expect(node.r).toBeGreaterThan(0);
    }
  });
});
