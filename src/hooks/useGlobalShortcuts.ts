import { useEffect } from 'react';

interface GlobalShortcutOptions {
  onTogglePalette: () => void;
  /** Di `/tools/`: shortcut angka 1–4 saat fokus bukan di input */
  onFocusSlot?: (slotIndex: number) => void;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

export function useGlobalShortcuts({ onTogglePalette, onFocusSlot }: GlobalShortcutOptions) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        onTogglePalette();
        return;
      }

      if (onFocusSlot && !event.metaKey && !event.ctrlKey && !event.altKey && !isEditableTarget(event.target)) {
        if (event.key >= '1' && event.key <= '4') {
          const slot = Number(event.key) - 1;
          onFocusSlot(slot);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onTogglePalette, onFocusSlot]);
}
