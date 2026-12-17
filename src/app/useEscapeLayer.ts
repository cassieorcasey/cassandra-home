import { createContext, useContext, useEffect, useRef } from 'react';
import type { EscapeStack } from './escapeStack';

export const EscapeContext = createContext<EscapeStack | null>(null);

/**
 * Daftarkan layer yang merespons tombol Esc saat `active === true`.
 * Layer dengan `priority` tertinggi selalu dipanggil lebih dulu.
 */
export function useEscapeLayer(id: string, priority: number, active: boolean, onEscape: () => void) {
  const stack = useContext(EscapeContext);
  const handlerRef = useRef(onEscape);
  useEffect(() => {
    handlerRef.current = onEscape;
  });

  useEffect(() => {
    if (!stack || !active) return;
    return stack.register(id, priority, () => handlerRef.current());
  }, [stack, id, priority, active]);
}
