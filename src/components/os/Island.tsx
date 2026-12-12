import { memo } from 'react';
import { leaveTo } from '../../lib/leave';
import { ProjectsLink } from './ProjectsLink';
import { Icon } from '../ui/Icon';

export type SuiteView = 'home' | 'vault';

interface Props {
  space?: SuiteView | 'projects';
  onSelect?: (view: SuiteView) => void;
  reduced?: boolean;
  blocked?: boolean;
  onSearch?: () => void;
}

export const Island = memo(function Island({ space = 'home', onSelect, reduced = false, blocked = false, onSearch }: Props) {
  return (
    <header className="island suite-island" lang="en" inert={blocked}>
      <nav className="island-spaces" aria-label="Suite">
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
            >Home</a>
            <span className="home-tab is-active" aria-current="page">Projects</span>
          </>
        ) : (
          <>
            <button type="button" aria-pressed={space === 'home'} className={space === 'home' ? 'home-tab is-active' : 'home-tab'} onClick={() => onSelect?.('home')}>Home</button>
            <button type="button" aria-pressed={space === 'vault'} className={space === 'vault' ? 'home-tab is-active' : 'home-tab'} onClick={() => onSelect?.('vault')}>Vault</button>
            <ProjectsLink className="home-tab" reduced={reduced}>Projects</ProjectsLink>
          </>
        )}
      </nav>
      {onSearch && <button type="button" className="home-tab suite-search" aria-label="Search apps" aria-haspopup="dialog" onClick={onSearch}><Icon name="search" size={17} /></button>}
    </header>
  );
});
