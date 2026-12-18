interface Props {
  size?: number;
  className?: string;
}

export function MonogramMark({ size = 32, className = '' }: Props) {
  return (
    <span
      className={`csk-monogram ${className}`.trim()}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <svg viewBox="0 0 36 36" width={size} height={size} focusable="false">
        <rect
          x="1"
          y="1"
          width="34"
          height="34"
          rx="10"
          fill="var(--paper-surface)"
          stroke="var(--paper-border-strong)"
          strokeWidth="1.25"
        />
        <path
          d="M 6 26 Q 18 10 30 26"
          fill="none"
          stroke="var(--paper-border-strong)"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <text
          x="18"
          y="21.5"
          textAnchor="middle"
          fill="var(--paper-accent)"
          fontFamily="var(--font-serif)"
          fontSize="11.5"
          fontWeight="600"
          letterSpacing="-0.03em"
        >
          csk
        </text>
      </svg>
    </span>
  );
}
