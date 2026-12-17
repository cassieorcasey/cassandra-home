/** Sedikit lebih lama dari gerak terpanjang di CSS (560 ms + jeda bilah Projects). */
export const POKE_MS = 640;

export interface PokeInput {
  type: string;
  pointerType: string;
  entering: boolean;
}

export function shouldPoke({ type, pointerType, entering }: PokeInput): boolean {
  if (type === 'pointerdown') return true;
  if (type === 'pointerover') return entering && pointerType !== 'touch';
  return false;
}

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
