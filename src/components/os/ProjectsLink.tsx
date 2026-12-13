import type { ReactNode } from 'react';
import { leaveTo } from '../../lib/leave';
import { Icon } from '../ui/Icon';

export function ProjectsLink({ children, className, reduced }: { children: ReactNode; className: string; reduced: boolean }) {
  return (
    <a
      className={className}
      href={`${import.meta.env.BASE_URL}tools/`}
      data-cursor="Projects"
      onClick={(event) => {
        if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        leaveTo(event.currentTarget.href, reduced);
      }}
    >
      {children}
      <Icon name="external" size={15} />
      <span className="sr-only"> (opens the Projects workspace)</span>
    </a>
  );
}
