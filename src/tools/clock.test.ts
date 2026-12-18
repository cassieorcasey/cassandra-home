import { afterEach, expect, test, vi } from 'vitest';
import { formatClock, msToNextMinute, nextZone, readZone } from './clock';

const at = (iso: string) => new Date(iso);

test('formats Jakarta time and date with the zone label', () => {
  expect(formatClock(at('2026-11-29T00:47:30Z'), 'WIB')).toEqual({ time: '07:47', date: 'Sunday, November 29, 2026 • WIB' });
  expect(formatClock(at('2026-11-29T00:47:30Z'), 'WIB', 'id').time).toBe('07:47');
  expect(formatClock(at('2026-11-29T00:47:30Z'), 'WIB', 'id').date).toContain('Minggu');
  expect(formatClock(at('2026-11-29T00:47:30Z'), 'WIB', 'id').date).toContain('• WIB');
});

test('WITA and WIT are one and two hours ahead', () => {
  expect(formatClock(at('2026-11-29T00:47:30Z'), 'WITA').time).toBe('08:47');
  expect(formatClock(at('2026-11-29T00:47:30Z'), 'WIT').time).toBe('09:47');
});

test('midnight in Jakarta rolls the date over, 24-hour style', () => {
  expect(formatClock(at('2026-11-29T16:59:59Z'), 'WIB')).toEqual({ time: '23:59', date: 'Sunday, November 29, 2026 • WIB' });
  expect(formatClock(at('2026-11-29T17:00:00Z'), 'WIB')).toEqual({ time: '00:00', date: 'Monday, November 30, 2026 • WIB' });
});

test('waits only until the next minute boundary', () => {
  expect(msToNextMinute(Date.UTC(2026, 10, 29, 0, 47, 59, 900))).toBe(100);
  expect(msToNextMinute(Date.UTC(2026, 10, 29, 0, 48, 0, 0))).toBe(60000);
});

test('zone button cycles WIB → WITA → WIT → WIB', () => {
  expect(nextZone('WIB')).toBe('WITA');
  expect(nextZone('WITA')).toBe('WIT');
  expect(nextZone('WIT')).toBe('WIB');
});

afterEach(() => vi.unstubAllGlobals());
test('readZone falls back to WIB when storage is missing, blocked or holds an unknown zone', () => {
  expect(readZone()).toBe('WIB');
  vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked'); } });
  expect(readZone()).toBe('WIB');
  vi.stubGlobal('localStorage', { getItem: () => 'PST' });
  expect(readZone()).toBe('WIB');
});
test('readZone returns a saved zone', () => {
  vi.stubGlobal('localStorage', { getItem: (k: string) => (k === 'tools.zone' ? 'WITA' : null) });
  expect(readZone()).toBe('WITA');
});
