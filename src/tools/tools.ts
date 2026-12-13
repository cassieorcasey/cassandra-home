/** Tool di desktop "/tools/": UI native yang langsung berjalan di jendela desktop (bukan perkenalan seperti Projects). */
export const workspaceFolders = {
  projects: 'Projects',
  tools: 'Python Tools',
  models: 'Model Tools',
} as const;
export type WorkspaceFolder = keyof typeof workspaceFolders;
export type RunnableFolder = Exclude<WorkspaceFolder, 'projects'>;

export interface Runnable {
  id: 'localkey' | 'calculator' | 'ideavault' | 'vertex';
  name: string;
  tagline: string;
  folder: RunnableFolder;
  /** ukuran jendela yang diinginkan; dijepit ke layar oleh `windowRect` */
  size: { w: number; h: number };
}

export const runnables: readonly Runnable[] = [
  {
    id: 'localkey',
    name: 'LocalKey',
    tagline: 'Generate a strong password right here.',
    folder: 'tools',
    size: { w: 480, h: 680 },
  },
  {
    id: 'calculator',
    name: 'Calculator',
    tagline: 'A scientific calculator, worked out in Python.',
    folder: 'tools',
    size: { w: 420, h: 680 },
  },
  {
    id: 'ideavault',
    name: 'IdeaVault',
    tagline: 'Catch an idea, keep it as markdown.',
    folder: 'tools',
    size: { w: 460, h: 680 },
  },
  {
    id: 'vertex',
    name: 'Vertex',
    tagline: 'Explore ticket prices and overbooking risk.',
    folder: 'models',
    size: { w: 960, h: 700 },
  },
];

export const runnableById = (id: Runnable['id']) => runnables.find((r) => r.id === id)!;

/** Daftar tool per folder desktop (3 tool Python di `tools`, Vertex di `models`). */
export const itemsForFolder = (kind: RunnableFolder): readonly Runnable[] => runnables.filter((r) => r.folder === kind);

/** Project yang juga ada di folder Tools: detailnya menampilkan "Run it here". */
export const isRunnable = (id: string): id is Runnable['id'] => runnables.some((r) => r.id === id);
