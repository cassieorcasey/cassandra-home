type FocusTarget = HTMLElement | string | null;

// Kompleksitas: Waktu O(n × (m + d)), Ruang O(n) -- n = kandidat, m = elemen DOM, d = kedalaman leluhur
export function focusAfterPaint(...targets: FocusTarget[]) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    for (const target of targets) {
      const el = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target;
      if (!el?.isConnected || el.closest('[inert], [hidden]') || !el.getClientRects().length) continue;
      el.focus({ preventScroll: true });
      if (document.activeElement === el) return;
    }
  }));
}
