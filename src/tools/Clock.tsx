import { useEffect, useState } from 'react';
import { formatClock, msToNextMinute, nextZone, ZONES, type ZoneLabel } from './clock';

const KEY = 'tools.zone';

function savedZone(): ZoneLabel {
  try {
    const z = localStorage.getItem(KEY);
    if (ZONES.some((x) => x.label === z)) return z as ZoneLabel;
  } catch {
    /* penyimpanan diblokir: pakai WIB */
  }
  return 'WIB';
}

/** Jam besar desktop Tools. Berganti tepat di pergantian menit; klik tanggal untuk ganti zona. */
export function Clock() {
  const [now, setNow] = useState(() => new Date());
  const [zone, setZone] = useState(savedZone);

  useEffect(() => {
    let t = 0;
    const schedule = () => {
      window.clearTimeout(t);
      t = window.setTimeout(() => {
        setNow(new Date());
        schedule();
      }, msToNextMinute(Date.now()));
    };
    // tab di latar: timer bisa ditunda browser, jadi samakan lagi begitu terlihat
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      setNow(new Date());
      schedule();
    };
    schedule();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  const { time, date } = formatClock(now, zone);
  const cycle = () => {
    const z = nextZone(zone);
    setZone(z);
    try {
      localStorage.setItem(KEY, z);
    } catch {
      /* abaikan */
    }
  };

  return (
    <section className="tools-clock" aria-label="Jam" lang="en">
      <p className="tools-clock-eyebrow">My time right now:</p>
      <time className="tools-clock-time" dateTime={now.toISOString()}>
        {time}
      </time>
      <button type="button" className="tools-clock-date" onClick={cycle} title="Ganti zona waktu">
        {date}
        {/* petunjuk berbahasa Indonesia dibaca dengan pelafalan Indonesia, tanggalnya tetap Inggris */}
        <span className="sr-only" lang="id">
          . Ganti zona waktu, sekarang {zone}
        </span>
      </button>
    </section>
  );
}
