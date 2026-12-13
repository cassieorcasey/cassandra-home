import { describe, expect, it } from 'vitest';
import { bringToFront, cyclePile, DEFAULT_PILE_ORDER, getSlotStyle } from './windowPile';

describe('windowPile', () => {
  it('promotes middle or back window to index 0 while preserving relative order', () => {
    expect(bringToFront(DEFAULT_PILE_ORDER, 'ideavault')).toEqual(['ideavault', 'localkey', 'calculator']);
    expect(bringToFront(DEFAULT_PILE_ORDER, 'calculator')).toEqual(['calculator', 'localkey', 'ideavault']);
  });

  it('is idempotent when target is already at the front', () => {
    const next = bringToFront(DEFAULT_PILE_ORDER, 'localkey');
    expect(next).toEqual(['localkey', 'ideavault', 'calculator']);
    expect(next).not.toBe(DEFAULT_PILE_ORDER);
  });

  it('cycles forward and backward across all 3 windows cleanly', () => {
    const step1 = cyclePile(DEFAULT_PILE_ORDER, 1);
    const step2 = cyclePile(step1, 1);
    const step3 = cyclePile(step2, 1);
    expect(step1).toEqual(['ideavault', 'calculator', 'localkey']);
    expect(step2).toEqual(['calculator', 'localkey', 'ideavault']);
    expect(step3).toEqual([...DEFAULT_PILE_ORDER]);

    expect(cyclePile(DEFAULT_PILE_ORDER, -1)).toEqual(['calculator', 'localkey', 'ideavault']);
    expect(cyclePile(['localkey'], 1)).toEqual(['localkey']);
  });

  it('assigns straight front slot with zIndex 30 and clamps out-of-range depths', () => {
    expect(getSlotStyle(0)).toEqual({ x: '0px', y: '0px', rotate: '0deg', scale: 1, zIndex: 30 });
    expect(getSlotStyle(1)).toEqual({ x: '28px', y: '-24px', rotate: '2.2deg', scale: 0.96, zIndex: 20 });
    expect(getSlotStyle(2)).toEqual({ x: '-22px', y: '26px', rotate: '-2.6deg', scale: 0.93, zIndex: 10 });

    expect(getSlotStyle(-5)).toEqual(getSlotStyle(0));
    expect(getSlotStyle(99)).toEqual(getSlotStyle(2));
  });
});
