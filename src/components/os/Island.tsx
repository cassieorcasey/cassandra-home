import { memo, useEffect, useState } from 'react';
import { leaveTo } from '../../lib/leave';
import { islandTitle } from '../../lib/island';
import { formatClock, msToNextMinute, readZone } from '../../tools/clock';
import { Icon } from '../ui/Icon';

interface Props {
  /** Ruang yang sedang dibuka: Vault (Home) atau Projects (desktop Tools). */
  space?: 'vault' | 'projects';
  /** Nama app / jendela yang difokus, atau null saat desktop kosong. */
  activeName: string | null;
  /** Tombol Projects di Vault: buka dialog hitung mundur ke desktop Tools. */
  onOpenProjects?: () => void;
  /** Tanpa ini tombol pencarian tidak dirender (desktop Projects tidak punya Spotlight). */
  onSpotlight?: () => void;
  /** Tombol Projects (fokus kembali ke sini saat dialog ditutup). */
  projectsRef?: React.Ref<HTMLButtonElement>;
  /** Mode reduced motion: perpindahan ke Home tanpa pudar. */
  reduced?: boolean;
  /** Lapisan lain (modal) memblokir: pulau belum bisa difokus. */
  blocked?: boolean;
  /** Layar sambut masih menutupi: pulau belum bisa difokus. */
  veiled?: boolean;
}

/** Jam pulau: berganti tepat di pergantian menit, zona mengikuti jam desktop Projects (tools.zone). */
function useMinuteClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let t = 0;
    const schedule = () => {
      window.clearTimeout(t);
      t = window.setTimeout(() => {
        setNow(new Date());
        schedule();
      }, msToNextMinute(Date.now()));
    };
    // tab di latar / kembali dari Projects: timer bisa tertunda, zona bisa sudah diganti
    const sync = () => {
      if (document.visibilityState !== 'visible') return;
      setNow(new Date());
      schedule();
    };
    schedule();
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('pageshow', sync);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('pageshow', sync);
    };
  }, []);
  return now;
}

/**
 * Pulau sistem melayang di tengah atas: tanda + judul (nama app aktif), pengalih ruang
 * Vault | Projects, jam, dan tombol pencarian (⌘K). Berada di luar .launchpad sehingga tetap
 * bisa dipakai saat jendela terbuka; stageRect menyisakan ruangnya (ISLAND_RESERVED_*).
 * Dipakai juga di desktop Projects (`space="projects"`): Vault menjadi tautan ke Home, tanpa ⌘K.
 */
export const Island = memo(function Island({ space = 'vault', activeName, onOpenProjects, onSpotlight, projectsRef, reduced = false, blocked = false, veiled = false }: Props) {
  const now = useMinuteClock();
  const zone = readZone();
  const { time } = formatClock(now, zone);
  return (
    <header className="island" lang="en" inert={veiled || blocked}>
      <span className="island-title">
        <span className="island-mark" aria-hidden>
          ◆
        </span>
        <span className="island-name">{islandTitle(activeName)}</span>
      </span>
      <div className="island-spaces" role="group" aria-label="Ruang">
        {space === 'vault' ? (
          <>
            <button type="button" aria-pressed="true" className="home-tab is-active">
              Vault
            </button>
            <button ref={projectsRef} type="button" className="home-tab" aria-haspopup="dialog" onClick={onOpenProjects}>
              Projects
            </button>
          </>
        ) : (
          <>
            <a
              className="home-tab"
              href={import.meta.env.BASE_URL}
              onClick={(e) => {
                // klik biasa: Projects memudar dulu seperti saat masuk; ctrl/cmd/tengah tetap buka tab baru
                if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                leaveTo(import.meta.env.BASE_URL, reduced);
              }}
            >
              Vault
            </a>
            <button type="button" aria-pressed="true" className="home-tab is-active">
              Projects
            </button>
          </>
        )}
      </div>
      <time className="island-clock" dateTime={now.toISOString()}>
        {time}
        <span className="sr-only" lang="id">
          {' '}
          {zone}
        </span>
      </time>
      {onSpotlight && (
        <button type="button" className="island-search" aria-label="Buka pencarian" title="Buka pencarian (⌘K)" onClick={onSpotlight}>
          <span className="island-kbd" aria-hidden>
            ⌘K
          </span>
          <span className="island-search-icon" aria-hidden>
            <Icon name="search" size={18} />
          </span>
        </button>
      )}
    </header>
  );
});
