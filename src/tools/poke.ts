/*
 * Gerak ikon saat disentuh/hover: ikon di dalam tombol/tautan yang baru dimasuki mouse, atau yang
 * ditekan/diketuk, diberi kelas `is-poked` selama POKE_MS. Gerakannya sendiri ada di tools.css
 * (keyframes per `data-glyph`). Satu listener terdelegasi, tanpa state React.
 */

/** Sedikit lebih lama dari gerak terpanjang di CSS (560 ms + jeda bilah Projects). */
export const POKE_MS = 640;

export interface PokeInput {
  type: string;
  pointerType: string;
  /** pointerover: penunjuk datang dari luar elemen interaktif (bukan pindah antar-anaknya) */
  entering: boolean;
}

/** Mouse/pen memicu saat masuk (hover); semua jenis pointer memicu saat ditekan. */
export function shouldPoke({ type, pointerType, entering }: PokeInput): boolean {
  if (type === 'pointerdown') return true;
  if (type === 'pointerover') return entering && pointerType !== 'touch';
  return false;
}

/** Pasang listener di `root`; kembalikan fungsi pelepas. Reduced motion: tidak memasang apa pun. */
export function installPoke(root: Document = document): () => void {
  const view = root.defaultView;
  if (!view || view.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  const timers = new Set<number>();
  const onPointer = (e: PointerEvent) => {
    const host = (e.target as Element | null)?.closest?.('button, a');
    if (!host) return;
    const from = e.relatedTarget as Node | null;
    if (!shouldPoke({ type: e.type, pointerType: e.pointerType, entering: !from || !host.contains(from) })) return;
    for (const g of host.querySelectorAll<SVGSVGElement>('svg.glyph')) {
      // sedang bergerak: biarkan selesai, jangan diulang dari awal
      if (g.classList.contains('is-poked')) continue;
      g.classList.add('is-poked');
      const t = view.setTimeout(() => {
        g.classList.remove('is-poked');
        timers.delete(t);
      }, POKE_MS);
      timers.add(t);
    }
  };
  root.addEventListener('pointerover', onPointer);
  root.addEventListener('pointerdown', onPointer);
  return () => {
    root.removeEventListener('pointerover', onPointer);
    root.removeEventListener('pointerdown', onPointer);
    timers.forEach((t) => view.clearTimeout(t));
  };
}
