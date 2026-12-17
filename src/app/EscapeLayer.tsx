import { useEffect, useState, type ReactNode } from 'react';
import { createEscapeStack, type EscapeStack } from './escapeStack';
import { EscapeContext } from './useEscapeLayer';

export function EscapeProvider({ children }: { children: ReactNode }) {
  const [stack] = useState<EscapeStack>(() => createEscapeStack());

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (stack.dispatch()) {
        event.preventDefault();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stack]);

  return <EscapeContext.Provider value={stack}>{children}</EscapeContext.Provider>;
}
