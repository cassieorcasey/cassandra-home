import { describe, expect, test } from 'vitest';
import { dockDeadline, dockInitial, dockStep, inEdgeZone, type DockEvent, type DockState } from './dock';

const run = (s: DockState, ...events: DockEvent[]) => events.reduce(dockStep, s);

/** Satu sesi berjalan dengan jendela terlihat (bar tampil tanpa tenggat). */
const open = () => run(dockInitial, { type: 'counts', sessions: 1, visible: 1, now: 0 });
/** Sesi berjalan, semua jendela diperkecil, bar sudah turun. */
const hidden = () =>
  run(open(), { type: 'counts', sessions: 1, visible: 0, now: 1000 }, { type: 'tick', now: 1600 });

describe('dockStep', () => {
  test('no sessions: never shown', () => {
    const s = run(
      dockInitial,
      { type: 'counts', sessions: 0, visible: 0, now: 0 },
      { type: 'pointer', inZone: true, onBar: false, now: 0 },
      { type: 'tick', now: 1000 },
    );
    expect(s.shown).toBe(false);
  });

  test('a visible window keeps the dock shown with no timers', () => {
    const s = open();
    expect(s.shown).toBe(true);
    expect(dockDeadline(s)).toBeNull();
  });

  test('minimizing the last window waits 600 ms, then hides', () => {
    const s = run(open(), { type: 'counts', sessions: 1, visible: 0, now: 1000 });
    expect(s.shown).toBe(true);
    expect(s.hideAt).toBe(1600);
    expect(dockStep(s, { type: 'tick', now: 1599 }).shown).toBe(true);
    expect(dockStep(s, { type: 'tick', now: 1600 }).shown).toBe(false);
  });

  test('restoring a window while hidden shows the dock at once', () => {
    const h = hidden();
    expect(h.shown).toBe(false);
    const s = dockStep(h, { type: 'counts', sessions: 1, visible: 1, now: 2000 });
    expect(s.shown).toBe(true);
    expect(dockDeadline(s)).toBeNull();
  });

  test('edge zone needs 150 ms dwell', () => {
    const s = dockStep(hidden(), { type: 'pointer', inZone: true, onBar: false, now: 2000 });
    expect(s.showAt).toBe(2150);
    expect(s.shown).toBe(false);
    expect(dockStep(s, { type: 'tick', now: 2150 }).shown).toBe(true);
  });

  test('leaving the zone before the dwell cancels the reveal', () => {
    const s = run(
      hidden(),
      { type: 'pointer', inZone: true, onBar: false, now: 2000 },
      { type: 'pointer', inZone: false, onBar: false, now: 2100 },
    );
    expect(s.showAt).toBeNull();
    expect(dockStep(s, { type: 'tick', now: 2200 }).shown).toBe(false);
  });

  test('pointer on the bar or focus inside keeps it shown past the grace period', () => {
    const shown = run(hidden(), { type: 'pointer', inZone: true, onBar: false, now: 2000 }, { type: 'tick', now: 2150 });
    expect(shown.shown).toBe(true);

    const onBar = run(shown, { type: 'pointer', inZone: false, onBar: true, now: 2200 }, { type: 'tick', now: 7200 });
    expect(onBar.shown).toBe(true);

    const focused = run(
      shown,
      { type: 'focus', within: true, now: 2200 },
      { type: 'pointer', inZone: false, onBar: false, now: 2300 },
      { type: 'tick', now: 7300 },
    );
    expect(focused.shown).toBe(true);
  });

  test('leaving after reveal hides after 900 ms', () => {
    const shown = run(hidden(), { type: 'pointer', inZone: true, onBar: false, now: 2000 }, { type: 'tick', now: 2150 });
    const s = dockStep(shown, { type: 'pointer', inZone: false, onBar: false, now: 3000 });
    expect(s.hideAt).toBe(3900);
    expect(dockStep(s, { type: 'tick', now: 3899 }).shown).toBe(true);
    expect(dockStep(s, { type: 'tick', now: 3900 }).shown).toBe(false);
  });

  test('touch reveal shows at once', () => {
    const s = dockStep(hidden(), { type: 'touch', reveal: true, now: 3500 });
    expect(s.shown).toBe(true);
    const after = dockStep(s, { type: 'touch', reveal: false, now: 4000 });
    expect(after.hideAt).toBe(4900);
  });
});

describe('inEdgeZone', () => {
  test('inEdgeZone respects the safe area', () => {
    expect(inEdgeZone(880, 900, 0)).toBe(true);
    expect(inEdgeZone(870, 900, 0)).toBe(false);
    expect(inEdgeZone(850, 900, 34)).toBe(true);
  });
});
