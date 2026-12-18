import type { DesktopStorageKey } from './storage';

export type ZoneLabel = 'WIB' | 'WITA' | 'WIT';

export const ZONES: readonly { label: ZoneLabel; tz: string }[] = [
  { label: 'WIB', tz: 'Asia/Jakarta' },
  { label: 'WITA', tz: 'Asia/Makassar' },
  { label: 'WIT', tz: 'Asia/Jayapura' },
];

export const ZONE_KEY: DesktopStorageKey = 'tools.zone';

export function readZone(): ZoneLabel {
  try {
    const z = localStorage.getItem(ZONE_KEY);
    if (ZONES.some((x) => x.label === z)) return z as ZoneLabel;
  } catch {
  }
  return 'WIB';
}

export function nextZone(z: ZoneLabel): ZoneLabel {
  const i = ZONES.findIndex((x) => x.label === z);
  return ZONES[(i + 1) % ZONES.length].label;
}

// formatter dibuat sekali per zona + bahasa: Intl.DateTimeFormat mahal dibuat ulang tiap menit
const timeFmt = new Map<string, Intl.DateTimeFormat>();
const dateFmt = new Map<string, Intl.DateTimeFormat>();

function fmt(cache: Map<string, Intl.DateTimeFormat>, z: ZoneLabel, locale: string, opts: Intl.DateTimeFormatOptions) {
  const key = `${locale}:${z}`;
  let f = cache.get(key);
  if (!f) {
    const tz = ZONES.find((x) => x.label === z)!.tz;
    f = new Intl.DateTimeFormat(locale, { ...opts, timeZone: tz });
    cache.set(key, f);
  }
  return f;
}

export function formatClock(d: Date, z: ZoneLabel, lang: 'en' | 'id' = 'en'): { time: string; date: string } {
  const locale = lang === 'id' ? 'id-ID' : 'en-US';
  const time = fmt(timeFmt, z, 'en-US', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d);
  const date = fmt(dateFmt, z, locale, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(d);
  return { time, date: `${date} • ${z}` };
}

export const msToNextMinute = (nowMs: number) => 60000 - (nowMs % 60000);
