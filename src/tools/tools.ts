/** Tool di folder "Tools": langsung berjalan di jendela desktop (bukan perkenalan seperti Projects). */
export interface Runnable {
  id: 'localkey';
  name: string;
  tagline: string;
  /** halaman tool yang dijalankan di iframe (satu origin dengan cassandra.suite) */
  url: string;
  /** ukuran jendela yang diinginkan; dijepit ke layar oleh `windowRect` */
  size: { w: number; h: number };
}

export const runnables: readonly Runnable[] = [
  {
    id: 'localkey',
    name: 'LocalKey',
    tagline: 'Generate a strong password right here.',
    url: 'https://cassieorcasey.github.io/localkey/',
    size: { w: 480, h: 680 },
  },
];

export const runnableById = (id: Runnable['id']) => runnables.find((r) => r.id === id)!;
