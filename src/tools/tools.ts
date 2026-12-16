/** Tool di desktop "/tools/": UI native yang langsung berjalan di jendela desktop (bukan perkenalan seperti Projects). */
export const workspaceFolders = {
  projects: 'Projects',
  tools: 'Python Tools',
  models: 'Model Tools',
} as const;
export type WorkspaceFolder = keyof typeof workspaceFolders;
export type RunnableFolder = Exclude<WorkspaceFolder, 'projects'>;

export type SubfolderId = 'media';

export interface Subfolder {
  id: SubfolderId;
  name: string;
  tagline: string;
  parent: RunnableFolder;
}

export const subfolders: readonly Subfolder[] = [
  {
    id: 'media',
    name: 'Media Tools',
    tagline: 'Resize, stamp, and turn images into WebP.',
    parent: 'tools',
  },
];

export interface Runnable {
  id: 'localkey' | 'calculator' | 'ideavault' | 'vertex' | 'chop';
  name: string;
  /** nama versi resmi tool (tanpa awalan `v` kaku) */
  version: string;
  tagline: string;
  folder: RunnableFolder;
  /** subfolder di dalam folder desktop (mis. Chop di dalam Media Tools) */
  subfolder?: SubfolderId;
  /** ukuran jendela yang diinginkan; dijepit ke layar oleh `windowRect` */
  size: { w: number; h: number };
}

export type FolderEntry = { kind: 'app'; item: Runnable } | { kind: 'subfolder'; folder: Subfolder };

export const runnables: readonly Runnable[] = [
  {
    id: 'localkey',
    name: 'LocalKey',
    version: 'Chiper 0.1.0',
    tagline: 'Generate a strong password right here.',
    folder: 'tools',
    size: { w: 480, h: 680 },
  },
  {
    id: 'calculator',
    name: 'Calculator',
    version: 'Sigma 0.1.0',
    tagline: 'A scientific calculator, worked out in Python.',
    folder: 'tools',
    size: { w: 420, h: 680 },
  },
  {
    id: 'ideavault',
    name: 'IdeaVault',
    version: 'Neuron 0.1.0',
    tagline: 'Catch an idea, keep it as markdown.',
    folder: 'tools',
    size: { w: 460, h: 680 },
  },
  {
    id: 'chop',
    name: 'Chop',
    version: 'Slice 0.2.5',
    tagline: 'Shrink images, add a mark, save as WebP.',
    folder: 'tools',
    subfolder: 'media',
    size: { w: 540, h: 720 },
  },
  {
    id: 'vertex',
    name: 'Vertex',
    version: 'Vector 0.1.0',
    tagline: 'Explore ticket prices and overbooking risk.',
    folder: 'models',
    size: { w: 960, h: 700 },
  },
];

export const runnableById = (id: Runnable['id']) => runnables.find((r) => r.id === id)!;

export const subfolderById = (id: SubfolderId) => subfolders.find((s) => s.id === id)!;

/** Daftar tool langsung per folder desktop (3 tool Python di `tools`, Vertex di `models`). */
export const itemsForFolder = (kind: RunnableFolder): readonly Runnable[] => runnables.filter((r) => r.folder === kind && !r.subfolder);

/** Daftar subfolder di dalam sebuah folder desktop. */
export const subfoldersForFolder = (kind: RunnableFolder): readonly Subfolder[] => subfolders.filter((s) => s.parent === kind);

/** Daftar tool di dalam sebuah subfolder. */
export const itemsForSubfolder = (id: SubfolderId): readonly Runnable[] => runnables.filter((r) => r.subfolder === id);

/** Gabungan entri yang tampil di kartu 2×2 dan modal tingkat atas sebuah folder. */
export const entriesForFolder = (kind: RunnableFolder): readonly FolderEntry[] => [
  ...itemsForFolder(kind).map((item): FolderEntry => ({ kind: 'app', item })),
  ...subfoldersForFolder(kind).map((folder): FolderEntry => ({ kind: 'subfolder', folder })),
];

/** Project yang juga ada di folder Tools: detailnya menampilkan "Run it here". */
export const isRunnable = (id: string): id is Runnable['id'] => runnables.some((r) => r.id === id);
