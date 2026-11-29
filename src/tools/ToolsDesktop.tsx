import { useEffect, useRef, useState } from 'react';
import { Clock } from './Clock';
import { ProjectsPanel } from './ProjectsPanel';
import { Wallpaper } from './Wallpaper';

/** Desktop Tools: wallpaper, jam real-time, folder Projects. */
export function ToolsDesktop() {
  const [open, setOpen] = useState(false);
  const folderRef = useRef<HTMLButtonElement>(null);
  const close = () => setOpen(false);
  // fokus kembali ke folder setelah panel ditutup; harus menunggu commit karena <main> masih inert
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !open) folderRef.current?.focus();
    wasOpen.current = open;
  }, [open]);

  return (
    <>
      <Wallpaper />
      <a className="tools-home" href={import.meta.env.BASE_URL} inert={open} aria-label="Kembali ke Home" title="Kembali ke Home">
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
          <path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      </a>
      <main className="tools-desktop" inert={open} aria-hidden={open || undefined}>
        <Clock />
        <div className="tools-folders" lang="en">
          <button ref={folderRef} type="button" className="tools-folder" onClick={() => setOpen(true)} aria-haspopup="dialog">
            <span className="tools-folder-card" aria-hidden>
              <svg viewBox="0 0 48 48" width="56" height="56">
                <rect x="6" y="9" width="36" height="30" rx="6" fill="none" stroke="currentColor" strokeWidth="2.4" />
                <path d="M6 16h36" stroke="currentColor" strokeWidth="2.4" />
                <path d="m19 23-5 5 5 5M29 23l5 5-5 5M26 22l-4 12" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span className="tools-folder-label">Projects</span>
          </button>
        </div>
      </main>
      {open && <ProjectsPanel onClose={close} />}
    </>
  );
}
