/**
 * Latar belakang minimal untuk Bab Hero: satu kurva parabola SVG tipis (1px)
 * yang melintas halus di bawah teks Hero tanpa menutupi atau memotong tipografi.
 */
export function BackgroundCanvas() {
  return (
    <div className="bg-canvas" aria-hidden>
      <svg
        className="hero-parabola"
        viewBox="0 0 1440 120"
        preserveAspectRatio="none"
        focusable="false"
      >
        <path
          d="M -40 112 Q 720 12 1480 112"
          stroke="var(--paper-border-strong)"
          strokeWidth={1}
          fill="none"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}
