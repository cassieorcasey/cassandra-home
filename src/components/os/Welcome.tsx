import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { EASE, WINDOW_MORPH } from '../../config/motion';
import { boxTransform, cancelAnimations, IDENTITY, type Box } from '../../lib/flip';
import { landingBox, WELCOME_AUTO_MS, WELCOME_FLY_MS, WELCOME_KEY } from '../../lib/welcome';
import { RotatingGreeting } from '../ui/RotatingGreeting';
import { Split } from '../ui/SplitText';
import { Squiggle } from '../ui/Squiggle';

const boxOf = (el: Element): Box => {
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height };
};

/** Tandai layar sambut sudah dilihat; diblokir → cukup state App (tidak muncul lagi selama halaman terbuka). */
function remember() {
  try {
    sessionStorage.setItem(WELCOME_KEY, '1');
  } catch {
    /* sessionStorage diblokir */
  }
}

/**
 * Layar sambut Home, sekali per sesi browser: sapaan + wordmark "cassandra.suite" di atas
 * wallpaper. Ditutup dengan ketuk, tombol apa pun, atau sendiri setelah WELCOME_AUTO_MS; wordmark
 * lalu menyusut terbang ke tanda ◆ pulau sistem (transform + opacity) sementara latar memudar.
 * Reduced motion / mode lite: crossfade 120 ms tanpa terbang.
 */
export function Welcome({ reduced, lite, onDone }: { reduced: boolean; lite: boolean; onDone: () => void }) {
  const [closing, setClosing] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);
  const greetRef = useRef<HTMLParagraphElement>(null);
  const wordRef = useRef<HTMLDivElement>(null);

  // dipasang sekali: ketuk / tombol / waktu habis memicu penutupan (hanya sekali)
  useEffect(() => {
    rootRef.current?.focus();
    const close = () => setClosing(true);
    const onKey = (e: KeyboardEvent) => {
      // tombol ini milik layar sambut: jangan sampai membuka Spotlight / memperkecil apa pun
      e.stopImmediatePropagation();
      if (e.key === 'Escape' || e.key === 'Tab') e.preventDefault();
      close();
    };
    const t = window.setTimeout(close, WELCOME_AUTO_MS);
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', onKey, true);
    };
  }, []);

  useEffect(() => {
    if (!closing) return;
    remember();
    const bg = bgRef.current;
    const greet = greetRef.current;
    const word = wordRef.current;
    const mark = document.querySelector('.island-mark');
    const parts = ([bg, greet, word] as (HTMLElement | null)[]).filter((el): el is HTMLElement => !!el);
    parts.forEach(cancelAnimations);
    const opts = { easing: EASE, fill: 'forwards' as const };
    const anims: Animation[] = [];
    if (reduced || lite || !word || !mark) {
      for (const el of parts) anims.push(el.animate([{ opacity: 1 }, { opacity: 0 }], { ...opts, duration: WINDOW_MORPH.reducedFadeMs }));
    } else {
      const from = boxOf(word);
      const to = boxTransform(from, landingBox(from, boxOf(mark)));
      word.style.transformOrigin = '0 0';
      anims.push(
        word.animate(
          [
            { transform: IDENTITY, opacity: 1 },
            { transform: to, opacity: 1, offset: 0.7 },
            { transform: to, opacity: 0 },
          ],
          { ...opts, duration: WELCOME_FLY_MS },
        ),
      );
      if (bg) anims.push(bg.animate([{ opacity: 1 }, { opacity: 0 }], { ...opts, duration: WELCOME_FLY_MS }));
      if (greet) anims.push(greet.animate([{ opacity: 1 }, { opacity: 0 }], { ...opts, duration: WELCOME_FLY_MS / 2 }));
    }
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      onDone();
    };
    // cadangan bila 'finish' tidak datang (tab di latar menahan animasi)
    const safety = window.setTimeout(finish, WELCOME_FLY_MS + 400);
    Promise.all(anims.map((a) => a.finished)).then(finish, finish);
    return () => window.clearTimeout(safety);
  }, [closing, reduced, lite, onDone]);

  return createPortal(
    <div
      ref={rootRef}
      className={closing ? 'welcome is-closing' : 'welcome'}
      role="dialog"
      aria-modal="true"
      aria-label="Selamat datang"
      tabIndex={-1}
      onPointerDown={() => setClosing(true)}
    >
      <div ref={bgRef} className="welcome-bg" aria-hidden />
      <div className="welcome-body">
        <p ref={greetRef} className="greeting enter" style={{ '--d': '60ms' } as React.CSSProperties}>
          <RotatingGreeting paused={closing} reduced={reduced} />
        </p>
        {/* seperti referensi: kedua bagian masuk bersamaan per huruf, rapat dari renggang */}
        <div ref={wordRef} className="title" lang="en">
          <span className="title-word">
            <Split text="cassandra" gradient />
            <Squiggle reduced={reduced} />
          </span>
          <span className="title-suffix">
            <Split text=".suite" />
          </span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
