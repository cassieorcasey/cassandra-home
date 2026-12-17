import { useRef, type KeyboardEvent, type PointerEvent } from 'react';

export interface InlineScrubProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  clickStep?: number;
  format?: (value: number) => string;
  label: string;
  onChange: (next: number) => void;
}

export function InlineScrubNumber({
  value,
  min,
  max,
  step = 1,
  clickStep = 1,
  format = (v) => String(v),
  label,
  onChange,
}: InlineScrubProps) {
  const dragRef = useRef<{ startX: number; startVal: number; moved: boolean } | null>(null);

  const clamp = (n: number) => Math.max(min, Math.min(max, Math.round(n / step) * step));

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { startX: event.clientX, startVal: value, moved: false };
  };

  const onPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = event.clientX - drag.startX;
    if (Math.abs(dx) > 4) drag.moved = true;
    if (!drag.moved) return;
    const delta = Math.round(dx / 8) * step;
    onChange(clamp(drag.startVal + delta));
  };

  const onPointerUp = (event: PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (!drag || drag.moved) return;
    const stepped = value + clickStep;
    onChange(stepped > max ? min : clamp(stepped));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault();
      onChange(clamp(value + step));
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault();
      onChange(clamp(value - step));
    } else if (event.key === 'Home') {
      event.preventDefault();
      onChange(min);
    } else if (event.key === 'End') {
      event.preventDefault();
      onChange(max);
    }
  };

  return (
    <button
      type="button"
      className="explorable-num"
      title="Drag horizontally, click to step, or use arrow keys"
      aria-label={`${label}: ${format(value)}. Click, drag, or use arrow keys to adjust.`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        dragRef.current = null;
      }}
      onKeyDown={onKeyDown}
    >
      {format(value)}
    </button>
  );
}
