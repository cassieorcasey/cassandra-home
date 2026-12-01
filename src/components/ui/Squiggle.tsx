import { motion } from 'motion/react';
import { useId } from 'react';
import { WAVE_D } from '../../lib/wave';

/**
 * Garis bergelombang di bawah kata "cassandra".
 * Tergambar sekali dari kiri ke kanan saat halaman dibuka, lalu diam.
 * Dibuka dengan clip-path, bukan pathLength: garisnya non-scaling-stroke (tebal mengikuti huruf),
 * dan dash pathLength tidak cocok dengan itu sehingga garis terpotong di layar lebar.
 * Inset negatif memberi ruang untuk tebal garis dan ujung bulatnya.
 */
const HIDDEN = 'inset(-1em 100% -1em -1em)';
const SHOWN = 'inset(-1em -1em -1em -1em)';

export function Squiggle({ reduced }: { reduced: boolean }) {
  const id = useId().replace(/:/g, '');
  return (
    <motion.svg
      className="squiggle"
      viewBox="0 0 300 18"
      preserveAspectRatio="none"
      aria-hidden
      initial={reduced ? false : { clipPath: HIDDEN }}
      animate={{ clipPath: SHOWN }}
      transition={{ duration: 0.9, delay: 0.7, ease: [0.2, 0, 0, 1] }}
    >
      <defs>
        {/* gradasi yang sama dengan teks "cassandra" */}
        <linearGradient id={`${id}-g`} x1="0" x2="300" y1="0" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" style={{ stopColor: 'var(--brand-a)' }} />
          <stop offset="0.55" style={{ stopColor: 'var(--brand-m)' }} />
          <stop offset="1" style={{ stopColor: 'var(--brand-b)' }} />
        </linearGradient>
      </defs>
      <path d={WAVE_D} stroke={`url(#${id}-g)`} fill="none" strokeLinecap="round" />
    </motion.svg>
  );
}
