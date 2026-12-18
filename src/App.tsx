import { MotionConfig, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CommandPalette } from './app/CommandPalette';
import { EscapeProvider } from './app/EscapeLayer';
import { type DossierState } from './components/os/DossierDrawer';
import { Island } from './components/os/Island';
import { NoteArticle } from './components/os/NoteArticle';
import { SuiteHome } from './components/os/SuiteHome';
import { getNoteBySlug, getProjectById, type CatalogProjectId, type ProjectItem } from './config/catalog';
import { useGlobalShortcuts } from './hooks/useGlobalShortcuts';
import type { HomeLang } from './lib/homeCopy';
import { clearExitOnRestore } from './lib/leave';

function readNoteSlugFromHash(): string | null {
  const hash = window.location.hash;
  const match = /^#\/notes\/([a-z0-9-]+)$/i.exec(hash);
  return match ? match[1] : null;
}

function readInitialLang(): HomeLang {
  const param = new URLSearchParams(window.location.search).get('lang');
  return param === 'id' ? 'id' : 'en';
}

export default function App() {
  const reduced = !!useReducedMotion();
  const [lang, setLang] = useState<HomeLang>(readInitialLang);
  const [noteSlug, setNoteSlug] = useState<string | null>(readNoteSlugFromHash);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [dossierState, setDossierState] = useState<DossierState>({ kind: 'closed' });

  const paletteTriggerRef = useRef<HTMLElement | null>(null);
  const dossierTriggerRef = useRef<HTMLElement | null>(null);

  useEffect(clearExitOnRestore, []);

  useEffect(() => {
    const onHashChange = () => {
      setNoteSlug(readNoteSlugFromHash());
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const closePalette = useCallback(() => {
    setPaletteOpen(false);
    const target = paletteTriggerRef.current;
    window.requestAnimationFrame(() => target?.focus());
  }, []);

  const openPalette = useCallback(() => {
    paletteTriggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setPaletteOpen(true);
  }, []);

  const togglePalette = useCallback(() => {
    setPaletteOpen((prev) => {
      if (prev) {
        const target = paletteTriggerRef.current;
        window.requestAnimationFrame(() => target?.focus());
        return false;
      }
      paletteTriggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      return true;
    });
  }, []);

  useGlobalShortcuts({ onTogglePalette: togglePalette });

  const openAbout = useCallback((trigger: HTMLButtonElement | null) => {
    dossierTriggerRef.current = trigger;
    setDossierState({ kind: 'about' });
  }, []);

  const openProjectDossier = useCallback((project: ProjectItem, trigger: HTMLButtonElement | null) => {
    dossierTriggerRef.current = trigger;
    setDossierState({ kind: 'project', project });
  }, []);

  const openProjectDossierById = useCallback((id: CatalogProjectId) => {
    const project = getProjectById(id);
    if (!project) return;
    if (window.location.hash) {
      window.location.hash = '';
    }
    setNoteSlug(null);
    setDossierState({ kind: 'project', project });
  }, []);

  const closeDossier = useCallback(() => {
    setDossierState({ kind: 'closed' });
    const target = dossierTriggerRef.current;
    window.requestAnimationFrame(() => target?.focus());
  }, []);

  const openNote = useCallback((slug: string) => {
    setDossierState({ kind: 'closed' });
    window.location.hash = `#/notes/${slug}`;
    setNoteSlug(slug);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const navigateHome = useCallback(() => {
    if (window.location.hash) {
      window.history.pushState(null, '', window.location.pathname + window.location.search);
    }
    setNoteSlug(null);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const activeNote = noteSlug ? getNoteBySlug(noteSlug) : undefined;

  return (
    <MotionConfig reducedMotion={reduced ? 'always' : 'user'}>
      <EscapeProvider>
        <Island
          space="home"
          lang={lang}
          reduced={reduced}
          onNavigateHome={activeNote ? navigateHome : undefined}
        />
        <main className="suite-main">
          {activeNote ? (
            <NoteArticle note={activeNote} lang={lang} reduced={reduced} onBack={navigateHome} />
          ) : (
            <SuiteHome
              lang={lang}
              onChangeLang={setLang}
              reduced={reduced}
              dossierState={dossierState}
              onOpenAbout={openAbout}
              onOpenProjectDossier={openProjectDossier}
              onCloseDossier={closeDossier}
              onOpenNote={openNote}
              onOpenPalette={openPalette}
            />
          )}
        </main>
        <CommandPalette
          open={paletteOpen}
          mode="home"
          lang={lang}
          reduced={reduced}
          onClose={closePalette}
          onOpenProjectDossier={openProjectDossierById}
          onOpenNote={openNote}
          onOpenAbout={() => setDossierState({ kind: 'about' })}
        />
      </EscapeProvider>
    </MotionConfig>
  );
}
