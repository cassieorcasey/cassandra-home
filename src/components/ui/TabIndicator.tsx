import { motion } from 'motion/react';
import { useRef, type KeyboardEvent } from 'react';
import { EASE_ARR } from '../../config/motion';

export interface SegmentedTabItem<T extends string> {
  id: T;
  label: string;
}

interface Props<T extends string> {
  items: readonly SegmentedTabItem<T>[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
  layoutId: string;
  className?: string;
}

export function TabIndicator<T extends string>({
  items,
  value,
  onChange,
  ariaLabel,
  layoutId,
  className = '',
}: Props<T>) {
  const btnRefs = useRef<Partial<Record<T, HTMLButtonElement | null>>>({});

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const idx = items.findIndex((item) => item.id === value);
    let next = -1;
    if (event.key === 'ArrowRight') next = (idx + 1) % items.length;
    else if (event.key === 'ArrowLeft') next = (idx - 1 + items.length) % items.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = items.length - 1;
    if (next === -1) return;
    event.preventDefault();
    const target = items[next].id;
    onChange(target);
    btnRefs.current[target]?.focus();
  };

  return (
    <div className={`seg-tabs ${className}`.trim()} role="tablist" aria-label={ariaLabel} onKeyDown={onKeyDown}>
      {items.map((item) => {
        const selected = item.id === value;
        return (
          <button
            key={item.id}
            ref={(el) => {
              btnRefs.current[item.id] = el;
            }}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            className="seg-tab"
            onClick={() => onChange(item.id)}
          >
            {selected && (
              <motion.span
                layoutId={layoutId}
                className="seg-tab-pill"
                aria-hidden
                transition={{ duration: 0.2, ease: EASE_ARR }}
              />
            )}
            <span className="seg-tab-label">{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
