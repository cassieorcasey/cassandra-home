import { describe, expect, test } from 'vitest';
import { MENU_EDGE, menuItems, menuPosition, moveStep } from './contextMenu';

describe('menuItems', () => {
  test('a desktop icon offers open, open in new tab and move', () => {
    expect(menuItems({ kind: 'icon', free: true }).map((i) => i.id)).toEqual(['open', 'open-tab', 'move']);
  });

  test('a grid icon (phone / touch) cannot be moved', () => {
    expect(menuItems({ kind: 'icon', free: false }).map((i) => i.id)).toEqual(['open', 'open-tab']);
  });

  test('the wallpaper offers tidy and search', () => {
    expect(menuItems({ kind: 'desk' }).map((i) => i.id)).toEqual(['tidy', 'search']);
  });

  test('labels are Indonesian', () => {
    expect(menuItems({ kind: 'icon', free: true }).map((i) => i.label)).toEqual(['Buka', 'Buka di tab baru', 'Pindahkan']);
    expect(menuItems({ kind: 'desk' }).map((i) => i.label)).toEqual(['Rapikan ikon', 'Cari app']);
  });
});

describe('menuPosition', () => {
  const size = { w: 200, h: 120 };
  const vp = { w: 1440, h: 900 };

  test('opens at the pointer when it fits', () => {
    expect(menuPosition(300, 200, size, vp)).toEqual({ x: 300, y: 200, flipX: false, flipY: false });
  });

  test('flips left and up near the bottom-right corner', () => {
    expect(menuPosition(1400, 860, size, vp)).toEqual({ x: 1200, y: 740, flipX: true, flipY: true });
  });

  test('stays inside the viewport edge when flipping is not enough', () => {
    const p = menuPosition(150, 100, size, { w: 300, h: 200 });
    expect(p.x).toBeGreaterThanOrEqual(MENU_EDGE);
    expect(p.x + size.w).toBeLessThanOrEqual(300 - MENU_EDGE);
    expect(p.y).toBeGreaterThanOrEqual(MENU_EDGE);
    expect(p.y + size.h).toBeLessThanOrEqual(200 - MENU_EDGE);
  });
});

describe('moveStep', () => {
  const area = { w: 1000, h: 400 };

  test('arrows move 8 px, Shift moves 32 px', () => {
    const p = moveStep({ x: 0.5, y: 0.5 }, 'ArrowRight', false, area, 92);
    expect(p && p.x * area.w).toBeCloseTo(508);
    const q = moveStep({ x: 0.5, y: 0.5 }, 'ArrowUp', true, area, 92);
    expect(q && q.y * area.h).toBeCloseTo(168);
  });

  test('moving stops at the area edge', () => {
    const p = moveStep({ x: 0.04, y: 0.5 }, 'ArrowLeft', true, area, 92);
    expect(p && p.x * area.w).toBeCloseTo(46);
  });

  test('other keys are not moves', () => {
    expect(moveStep({ x: 0.5, y: 0.5 }, 'Enter', false, area, 92)).toBeNull();
  });
});
