import { useEffect, useState } from 'react';
import type { HomeLang } from '../lib/homeCopy';
import { formatClock, msToNextMinute, nextZone, readZone, ZONE_KEY } from './clock';
import { getLabCopy } from './labCopy';

export function Clock({ lang = 'en' }: { lang?: HomeLang }) {
  const [now, setNow] = useState(() => new Date());
  const [zone, setZone] = useState(readZone);
  const copy = getLabCopy(lang).clock;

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

  const { time, date } = formatClock(now, zone, lang);
  const cycle = () => {
    const z = nextZone(zone);
    setZone(z);
    try {
      localStorage.setItem(ZONE_KEY, z);
    } catch {
    }
  };

  return (
    <section className="tools-clock" aria-label={copy.ariaLabel} lang={lang}>
      <p className="tools-clock-eyebrow">{copy.eyebrow}</p>
      <time className="tools-clock-time" dateTime={now.toISOString()}>
        {time}
      </time>
      <button type="button" className="tools-clock-date" onClick={cycle} title={copy.switchZone}>
        {date}
        <span className="sr-only">{copy.switchZoneSr(zone)}</span>
      </button>
    </section>
  );
}
