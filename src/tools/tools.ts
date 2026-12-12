/** Tool di folder "Tools": UI native yang langsung berjalan di jendela desktop (bukan perkenalan seperti Projects). */
export interface Runnable {
  id: 'localkey' | 'calculator' | 'ideavault';
  name: string;
  tagline: string;
  /** ukuran jendela yang diinginkan; dijepit ke layar oleh `windowRect` */
  size: { w: number; h: number };
}

export const workspaceFolders = { projects: 'Projects', tools: 'Python Tools' } as const;
export type WorkspaceFolder = keyof typeof workspaceFolders;

export const runnables: readonly Runnable[] = [
  {
    id: 'localkey',
    name: 'LocalKey',
    tagline: 'Generate a strong password right here.',
    size: { w: 480, h: 680 },
  },
  {
    id: 'calculator',
    name: 'Calculator',
    tagline: 'A scientific calculator, worked out in Python.',
    size: { w: 420, h: 680 },
  },
  {
    id: 'ideavault',
    name: 'IdeaVault',
    tagline: 'Catch an idea, keep it as markdown.',
    size: { w: 460, h: 680 },
  },
];

export const runnableById = (id: Runnable['id']) => runnables.find((r) => r.id === id)!;

/** Project yang juga ada di folder Tools: detailnya menampilkan "Run it here". */
export const isRunnable = (id: string): id is Runnable['id'] => runnables.some((r) => r.id === id);
