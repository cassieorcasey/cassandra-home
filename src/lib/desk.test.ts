import { describe, expect, test } from 'vitest';
import type { AppId } from '../types/os';
import { clampPos, defaultLayout, isDrag, parseLayout, serializeLayout } from './desk';

const IDS: readonly AppId[] = ['lemma', 'synthesis', 'conway', 'subset', 'wishy'];
const ICON = 72;
/** Area desk di 1440 dan 768. */
const AREAS = [
  { w: 1392, h: 420 },
  { w: 720, h: 380 },
];

describe('defaultLayout', () => {
  test('default layout keeps every icon at least 96 px apart', () => {
    const l = defaultLayout();
    for (const area of AREAS) {
      for (let i = 0; i < IDS.length; i++) {
        for (let j = i + 1; j < IDS.length; j++) {
          const a = l[IDS[i]];
          const b = l[IDS[j]];
          const d = Math.hypot((a.x - b.x) * area.w, (a.y - b.y) * area.h);
          expect(d, `${IDS[i]}–${IDS[j]} at ${area.w}×${area.h}`).toBeGreaterThanOrEqual(96);
        }
      }
    }
  });

  test('default layout keeps every icon inside the area', () => {
    const l = defaultLayout();
    for (const area of AREAS) {
      for (const id of IDS) {
        const p = l[id];
        expect(p.x * area.w - ICON / 2).toBeGreaterThanOrEqual(0);
        expect(p.x * area.w + ICON / 2).toBeLessThanOrEqual(area.w);
        expect(p.y * area.h - ICON / 2).toBeGreaterThanOrEqual(0);
        expect(p.y * area.h + ICON / 2).toBeLessThanOrEqual(area.h);
      }
    }
  });
});

describe('clampPos', () => {
  test('clampPos pulls a position back inside the area', () => {
    const p = clampPos({ x: 1.2, y: -0.1 }, { w: 1000, h: 400 }, ICON);
    expect(p.x).toBeCloseTo(1 - 36 / 1000);
    expect(p.y).toBeCloseTo(36 / 400);
  });

  test('clampPos centres the icon when the area is smaller than it', () => {
    expect(clampPos({ x: 0.1, y: 0.9 }, { w: 50, h: 0 }, ICON)).toEqual({ x: 0.5, y: 0.5 });
  });
});

describe('parseLayout', () => {
  const good = JSON.stringify(defaultLayout());

  test('parseLayout returns null for null, bad JSON, missing ids and non-numeric values', () => {
    expect(parseLayout(null, IDS)).toBeNull();
    expect(parseLayout('{not json', IDS)).toBeNull();
    expect(parseLayout('[]', IDS)).toBeNull();
    expect(parseLayout('"text"', IDS)).toBeNull();
    const missing = { ...defaultLayout() } as Record<string, unknown>;
    delete missing.wishy;
    expect(parseLayout(JSON.stringify(missing), IDS)).toBeNull();
    expect(parseLayout(JSON.stringify({ ...defaultLayout(), lemma: { x: '0.2', y: 0.5 } }), IDS)).toBeNull();
    expect(parseLayout(JSON.stringify({ ...defaultLayout(), lemma: { x: 0.2 } }), IDS)).toBeNull();
    expect(parseLayout(JSON.stringify({ ...defaultLayout(), lemma: { x: 1.5, y: 0.5 } }), IDS)).toBeNull();
    expect(parseLayout(JSON.stringify({ ...defaultLayout(), lemma: null }), IDS)).toBeNull();
    expect(parseLayout(good, IDS)).not.toBeNull();
  });

  test('parseLayout ignores ids that no longer exist', () => {
    const withStale = { ...defaultLayout(), oldapp: { x: 0.5, y: 0.5 } };
    const parsed = parseLayout(JSON.stringify(withStale), IDS);
    expect(parsed).toEqual(defaultLayout());
    expect(parsed && 'oldapp' in parsed).toBe(false);
  });

  test('serializeLayout round-trips through parseLayout', () => {
    const l = { ...defaultLayout(), conway: { x: 0.123, y: 0.987 } };
    expect(parseLayout(serializeLayout(l), IDS)).toEqual(l);
  });
});

describe('isDrag', () => {
  test('isDrag is false below 6 px and true at 6 px', () => {
    expect(isDrag(5.9, 0)).toBe(false);
    expect(isDrag(3, 4)).toBe(false);
    expect(isDrag(6, 0)).toBe(true);
    expect(isDrag(0, -6)).toBe(true);
  });
});
