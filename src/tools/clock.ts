import type { DesktopStorageKey } from './storage';

/** Jam desktop Tools (tanpa React): tiga zona waktu Indonesia, format seperti desktop cutefish. */
export type ZoneLabel = 'WIB' | 'WITA' | 'WIT';

export const ZONES: readonly { label: ZoneLabel; tz: string }[] = [
  { label: 'WIB', tz: 'Asia/Jakarta' },
  { label: 'WITA', tz: 'Asia/Makassar' },
  { label: 'WIT', tz: 'Asia/Jayapura' },
];

/** Kunci localStorage zona jam (pemilik: Clock.tsx). */
export const ZONE_KEY: DesktopStorageKey = 'tools.zone';

/** Zona tersimpan; penyimpanan tidak ada/diblokir atau nilai asing → WIB. */
export function readZone(): ZoneLabel {
  try {
    const z = localStorage.getItem(ZONE_KEY);
    if (ZONES.some((x) => x.label === z)) return z as ZoneLabel;
  } catch {
    /* penyimpanan diblokir: pakai WIB */
  }
  return 'WIB';
}

export function nextZone(z: ZoneLabel): ZoneLabel {
  const i = ZONES.findIndex((x) => x.label === z);
  return ZONES[(i + 1) % ZONES.length].label;
}

// formatter dibuat sekali per zona: Intl.DateTimeFormat mahal dibuat ulang tiap menit
const timeFmt = new Map<ZoneLabel, Intl.DateTimeFormat>();
const dateFmt = new Map<ZoneLabel, Intl.DateTimeFormat>();

function fmt(cache: Map<ZoneLabel, Intl.DateTimeFormat>, z: ZoneLabel, opts: Intl.DateTimeFormatOptions) {
  let f = cache.get(z);
  if (!f) {
    const tz = ZONES.find((x) => x.label === z)!.tz;
    f = new Intl.DateTimeFormat('en-US', { ...opts, timeZone: tz });
    cache.set(z, f);
  }
  return f;
}

export function formatClock(d: Date, z: ZoneLabel): { time: string; date: string } {
  const time = fmt(timeFmt, z, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d);
  const date = fmt(dateFmt, z, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(d);
  return { time, date: `${date} • ${z}` };
}

/** Jeda sampai pergantian menit berikutnya (1..60000 ms), supaya jam berganti tepat di detik 0. */
export const msToNextMinute = (nowMs: number) => 60000 - (nowMs % 60000);
