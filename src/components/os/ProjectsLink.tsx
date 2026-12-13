import type { ReactNode } from 'react';
import { toolsUrl, type OpenTarget } from '../../lib/homeMotion';
import { leaveTo } from '../../lib/leave';
import { Icon } from '../ui/Icon';

interface Props {
  children: ReactNode;
  className: string;
  reduced: boolean;
  open?: OpenTarget;
  showArrow?: boolean;
}

export function ProjectsLink({ children, className, reduced, open, showArrow = true }: Props) {
  return (
    <a
      className={className}
      href={toolsUrl(import.meta.env.BASE_URL, open)}
      onClick={(event) => {
        if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        leaveTo(event.currentTarget.href, reduced);
      }}
    >
      {children}
      {showArrow && <Icon name="arrow-up-right" size={15} />}
      <span className="sr-only"> (opens the Projects workspace)</span>
    </a>
  );
}
