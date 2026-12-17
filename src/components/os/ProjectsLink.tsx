import type { ReactNode } from 'react';
import { buildLabUrl, type LabFolderId, type LabOpenId } from '../../lib/labLink';
import { leaveTo } from '../../lib/leave';
import { Icon } from '../ui/Icon';

interface Props {
  children: ReactNode;
  className: string;
  reduced: boolean;
  open?: LabOpenId;
  preset?: string;
  folder?: LabFolderId;
  showArrow?: boolean;
}

export function ProjectsLink({ children, className, reduced, open, preset, folder, showArrow = true }: Props) {
  return (
    <a
      className={className}
      href={buildLabUrl({ open, preset, folder }, import.meta.env.BASE_URL)}
      onClick={(event) => {
        if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        leaveTo(event.currentTarget.href, reduced);
      }}
    >
      {children}
      {showArrow && <Icon name="arrow-up-right" size={15} />}
      <span className="sr-only"> (opens the Lab workspace)</span>
    </a>
  );
}
