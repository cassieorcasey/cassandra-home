import { memo } from 'react';
import { leaveTo } from '../../lib/leave';
import { ProjectsLink } from './ProjectsLink';

export type SuiteSpace = 'home' | 'projects';

interface Props {
  space?: SuiteSpace;
  reduced?: boolean;
  blocked?: boolean;
  onNavigateHome?: () => void;
}

export const Island = memo(function Island({
  space = 'home',
  reduced = false,
  blocked = false,
  onNavigateHome,
}: Props) {
  return (
    <header className="island suite-island" data-space={space} lang="en" inert={blocked}>
      <nav className="island-spaces" aria-label="cskarpathy">
        {space === 'projects' ? (
          <>
            <a
              className="home-tab"
              href={import.meta.env.BASE_URL}
              onClick={(event) => {
                if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                leaveTo(event.currentTarget.href, reduced);
              }}
            >
              Index
            </a>
            <span className="home-tab is-active" aria-current="page">
              Lab
            </span>
          </>
        ) : (
          <>
            {onNavigateHome ? (
              <button type="button" className="home-tab is-active" aria-current="page" onClick={onNavigateHome}>
                Index
              </button>
            ) : (
              <span className="home-tab is-active" aria-current="page">
                Index
              </span>
            )}
            <ProjectsLink className="home-tab" reduced={reduced} showArrow={false}>
              Lab
            </ProjectsLink>
          </>
        )}
      </nav>
    </header>
  );
});
