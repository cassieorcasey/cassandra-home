import { Fragment } from 'react';

/** Warna gradasi wordmark di posisi t (0..1): --brand-a → --brand-m (55%) → --brand-b. */
function gradientAt(t: number) {
  const M = 0.55;
  return t <= M
    ? `color-mix(in oklab, var(--brand-a), var(--brand-m) ${Math.round((t / M) * 100)}%)`
    : `color-mix(in oklab, var(--brand-m), var(--brand-b) ${Math.round(((t - M) / (1 - M)) * 100)}%)`;
}

/**
 * Teks dipecah per huruf untuk animasi masuk; pembaca layar membaca teks utuh.
 * Huruf dikelompokkan per kata (.split-word, nowrap) sehingga baris hanya boleh patah di
 * spasi antarkata, bukan di antara dua huruf inline-block (dulu "toda / y?" di 320 px).
 * Indeks --i tetap dihitung atas seluruh teks (spasi ikut) agar urutan animasi tidak berubah.
 */
export function Split({ text, delay = 160, gradient = false, step }: { text: string; delay?: number; gradient?: boolean; /** Jeda antarhuruf (ms); bawaan 55 di CSS. */ step?: number }) {
  const chars = [...text];
  const n = chars.length;
  const words: { start: number; chars: string[] }[] = [];
  chars.forEach((c, i) => {
    if (c === ' ') return;
    const last = words[words.length - 1];
    if (last && last.start + last.chars.length === i) last.chars.push(c);
    else words.push({ start: i, chars: [c] });
  });
  return (
    <>
      <span className="split" aria-hidden>
        {words.map((w, wi) => (
          <Fragment key={w.start}>
            {wi > 0 && ' '}
            <span className="split-word">
              {w.chars.map((c, j) => {
                const i = w.start + j;
                return (
                  <span
                    key={i}
                    className="ch"
                    style={
                      {
                        '--i': i,
                        '--d0': `${delay}ms`,
                        ...(step !== undefined && { '--step': `${step}ms` }),
                        // gradasi per huruf: tetap utuh selama tiap huruf beranimasi sendiri-sendiri
                        ...(gradient && { color: gradientAt(i / Math.max(1, n - 1)) }),
                      } as React.CSSProperties
                    }
                  >
                    {c}
                  </span>
                );
              })}
            </span>
          </Fragment>
        ))}
      </span>
      <span className="sr-only">{text}</span>
    </>
  );
}
