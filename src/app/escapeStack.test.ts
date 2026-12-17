import { describe, expect, it } from 'vitest';
import { createEscapeStack, ESCAPE_PRIORITY } from './escapeStack';

describe('escapeStack', () => {
  it('dispatches highest priority layer first: palette > drawer > folder > window', () => {
    const stack = createEscapeStack();
    const calls: string[] = [];

    const unWin = stack.register('win', ESCAPE_PRIORITY.window, () => calls.push('window'));
    const unFolder = stack.register('folder', ESCAPE_PRIORITY.folder, () => calls.push('folder'));
    const unDrawer = stack.register('drawer', ESCAPE_PRIORITY.drawer, () => calls.push('drawer'));
    const unPalette = stack.register('palette', ESCAPE_PRIORITY.palette, () => calls.push('palette'));

    expect(stack.dispatch()).toBe(true);
    expect(calls).toEqual(['palette']);

    unPalette();
    expect(stack.dispatch()).toBe(true);
    expect(calls).toEqual(['palette', 'drawer']);

    unDrawer();
    expect(stack.dispatch()).toBe(true);
    expect(calls).toEqual(['palette', 'drawer', 'folder']);

    unFolder();
    expect(stack.dispatch()).toBe(true);
    expect(calls).toEqual(['palette', 'drawer', 'folder', 'window']);

    unWin();
    expect(stack.dispatch()).toBe(false);
  });
});
