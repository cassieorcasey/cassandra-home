/**
 * Pure priority stack untuk urutan tombol Esc:
 * CommandPalette (90) → DossierDrawer (70) → FolderModal (50) → ToolWindow (20).
 */

export const ESCAPE_PRIORITY = {
  window: 20,
  folder: 50,
  drawer: 70,
  palette: 90,
} as const;

export interface EscapeEntry {
  id: string;
  priority: number;
  order: number;
  handler: () => void;
}

export interface EscapeStack {
  register: (id: string, priority: number, handler: () => void) => () => void;
  dispatch: () => boolean;
  size: () => number;
}

export function createEscapeStack(): EscapeStack {
  let seq = 0;
  const entries = new Map<string, EscapeEntry>();

  return {
    register(id, priority, handler) {
      entries.set(id, { id, priority, order: ++seq, handler });
      return () => {
        entries.delete(id);
      };
    },
    dispatch() {
      if (entries.size === 0) return false;
      let top: EscapeEntry | null = null;
      for (const entry of entries.values()) {
        if (!top || entry.priority > top.priority || (entry.priority === top.priority && entry.order > top.order)) {
          top = entry;
        }
      }
      if (!top) return false;
      top.handler();
      return true;
    },
    size() {
      return entries.size;
    },
  };
}
