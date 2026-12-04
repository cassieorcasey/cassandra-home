/**
 * Pegangan tipis di tepi bawah selama ada app berjalan tetapi Multitask Bar tersembunyi
 * (semua jendela diperkecil). Titik hijau = sesi masih berjalan. Ketuk = munculkan bar.
 */
export function DockHandle({ onReveal }: { onReveal: () => void }) {
  return (
    <button type="button" className="dock-handle" aria-label="Tampilkan bar aplikasi" onClick={onReveal}>
      <span className="dock-handle-dot" aria-hidden />
    </button>
  );
}
