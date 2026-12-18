import { AnimatePresence, motion } from 'motion/react';
import { useState, type KeyboardEvent } from 'react';
import type { CatalogProjectId } from '../../config/catalog';
import { EASE_ARR } from '../../config/motion';
import { getHomeCopy, type HomeLang, type IntroPromptId, type StageToolId } from '../../lib/homeCopy';
import { MonogramMark } from './MonogramMark';
import { ProjectsLink } from './ProjectsLink';

interface Props {
  lang: HomeLang;
  onChangeLang: (next: HomeLang) => void;
  isDossierOpen: boolean;
  reduced: boolean;
  onOpenAbout: (trigger: HTMLButtonElement | null) => void;
  onExploreTools: () => void;
  onJumpToStageTool: (id: StageToolId) => void;
}

const PROMPT_ORDER: readonly IntroPromptId[] = ['story', 'local', 'building'];

export function HeroDossier({
  lang,
  onChangeLang,
  isDossierOpen,
  reduced,
  onOpenAbout,
  onExploreTools,
  onJumpToStageTool,
}: Props) {
  const copy = getHomeCopy(lang);
  const [activePrompt, setActivePrompt] = useState<IntroPromptId>('story');
  const currentPrompt =
    copy.hero.introPrompts.find((item) => item.id === activePrompt) ?? copy.hero.introPrompts[0];

  const handlePromptKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const idx = PROMPT_ORDER.indexOf(activePrompt);
    let nextIdx = -1;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % PROMPT_ORDER.length;
    else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + PROMPT_ORDER.length) % PROMPT_ORDER.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = PROMPT_ORDER.length - 1;
    if (nextIdx === -1) return;
    event.preventDefault();
    setActivePrompt(PROMPT_ORDER[nextIdx]);
  };

  const handleTinkeringClick = (projectId: CatalogProjectId) => {
    if (projectId === 'vertex' || projectId === 'localkey' || projectId === 'ideavault') {
      onJumpToStageTool(projectId);
    }
  };

  return (
    <div className="hero-book-wrap">
      <div className="hero-top-row">
        <p className="hero-byline">
          <MonogramMark size={30} />
          <span className="hero-byline-text">
            <span className="byline-greeting">
              {copy.hero.greetingPrefix} <strong className="byline-name">{copy.hero.name}</strong>
            </span>
            <span className="byline-dot" aria-hidden>
              ·
            </span>
            <span className="byline-role-plain">{copy.hero.role}</span>
          </span>
        </p>

        <div className="hero-lang-switch" role="group" aria-label={copy.langToggleLabel}>
          <button
            type="button"
            className="hero-lang-btn"
            aria-pressed={lang === 'en'}
            onClick={() => onChangeLang('en')}
          >
            EN
          </button>
          <button
            type="button"
            className="hero-lang-btn"
            aria-pressed={lang === 'id'}
            onClick={() => onChangeLang('id')}
          >
            ID
          </button>
        </div>
      </div>

      <div className="hero-book-grid">
        <div className="suite-hero-copy">
          <h1 id="suite-title" className="suite-h1">
            {copy.hero.headline}
          </h1>

          <p className="suite-lead">{copy.hero.lead}</p>

          <div className="suite-actions">
            <button type="button" className="suite-btn suite-btn--primary" onClick={onExploreTools}>
              {copy.hero.primaryCta} <span aria-hidden>↓</span>
            </button>
            <ProjectsLink className="suite-btn suite-btn--secondary" reduced={reduced} showArrow={false}>
              {copy.hero.secondaryCta} <span aria-hidden>↗</span>
            </ProjectsLink>
            <button
              type="button"
              className="suite-text-link"
              aria-expanded={isDossierOpen}
              aria-controls="dossier-drawer"
              aria-haspopup="dialog"
              onClick={(event) => onOpenAbout(event.currentTarget)}
            >
              {copy.hero.aboutCta}
            </button>
          </div>
        </div>

        <aside className="hero-intro-card" aria-label={copy.hero.introCardKicker}>
          <div className="hero-intro-head">
            <span className="hero-intro-kicker">{copy.hero.introCardKicker}</span>
            <span className="hero-intro-hint">{copy.hero.introCardHint}</span>
          </div>

          <div
            className="hero-prompt-tabs"
            role="tablist"
            aria-label={copy.hero.introCardKicker}
            onKeyDown={handlePromptKeyDown}
          >
            {copy.hero.introPrompts.map((prompt) => {
              const selected = prompt.id === activePrompt;
              return (
                <button
                  key={prompt.id}
                  id={`intro-tab-${prompt.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`intro-panel-${prompt.id}`}
                  tabIndex={selected ? 0 : -1}
                  className="hero-prompt-tab"
                  onClick={() => setActivePrompt(prompt.id)}
                >
                  {prompt.tabLabel}
                </button>
              );
            })}
          </div>

          <div
            id={`intro-panel-${currentPrompt.id}`}
            role="tabpanel"
            aria-labelledby={`intro-tab-${currentPrompt.id}`}
            className="hero-intro-body"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`${lang}-${currentPrompt.id}`}
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: 4 }}
                animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, y: -2 }}
                transition={{ duration: reduced ? 0.08 : 0.16, ease: EASE_ARR }}
              >
                <p className="hero-intro-q">{currentPrompt.question}</p>
                <p className="hero-intro-a">{currentPrompt.answer}</p>
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="hero-bench-section">
            <p className="hero-marginalia-label">{copy.hero.tinkeringLabel}</p>
            <ul className="hero-building-list">
              {copy.hero.tinkeringItems.map((item) => (
                <li key={item.id} className="hero-building-item">
                  <button
                    type="button"
                    className="hero-building-link"
                    onClick={() => handleTinkeringClick(item.projectId)}
                  >
                    <span className="hero-building-head">
                      <strong className="hero-building-title">{item.title}</strong>
                      <span className="hero-building-go" aria-hidden>
                        ↓
                      </span>
                    </span>
                    <span className="hero-building-status">{item.note}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="hero-intro-foot">
            <button
              type="button"
              className="hero-intro-more"
              aria-expanded={isDossierOpen}
              aria-controls="dossier-drawer"
              aria-haspopup="dialog"
              onClick={(event) => onOpenAbout(event.currentTarget)}
            >
              {copy.hero.moreAboutCta} <span aria-hidden>→</span>
            </button>
          </div>
        </aside>
      </div>

      <svg className="hero-rule-svg" viewBox="0 0 960 2" preserveAspectRatio="none" aria-hidden focusable="false">
        <line x1="0" y1="1" x2="960" y2="1" stroke="var(--paper-border-strong)" strokeWidth="1" />
      </svg>
    </div>
  );
}
