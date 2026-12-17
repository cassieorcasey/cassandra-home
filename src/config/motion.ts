export const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
export const EASE_ARR = [0.16, 1, 0.3, 1] as const;

export const WINDOW_MORPH = {
  openMs: 280,
  closeMs: 280,
  layoutMs: 280,
  reducedFadeMs: 120,
} as const;

export const SCREEN_MS = 420;

export const WINDOW_CLOSE = { scale: 0.85, ms: 220, ease: EASE_ARR } as const;
