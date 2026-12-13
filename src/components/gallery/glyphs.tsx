/** Quiet line glyphs for the gallery (decorative: always aria-hidden). */
type P = { className?: string };

export function PlayGlyph({ className }: P) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden focusable="false" fill="currentColor">
      <path d="M7 4.5v15a.8.8 0 0 0 1.2.7l12-7.5a.8.8 0 0 0 0-1.4l-12-7.5A.8.8 0 0 0 7 4.5Z" />
    </svg>
  );
}

export function DocGlyph({ className }: P) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden focusable="false" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
      <path d="M12 5h17l9 9v29H12z" />
      <path d="M29 5v9h9" />
      <path d="M18 23h14M18 29h14M18 35h9" strokeLinecap="round" />
    </svg>
  );
}

export function Wave({ className }: P) {
  const bars = [6, 14, 9, 20, 12, 26, 16, 10, 22, 8, 18, 28, 12, 20, 9, 15, 24, 11, 17, 7, 21, 13, 25, 10, 16, 6];
  return (
    <svg viewBox={`0 0 ${bars.length * 8} 32`} preserveAspectRatio="none" className={className} aria-hidden focusable="false" fill="currentColor">
      {bars.map((h, i) => (
        <rect key={i} x={i * 8 + 2} y={16 - h / 2} width="3" height={h} rx="1.5" />
      ))}
    </svg>
  );
}

export function Chevron({ className }: P) {
  // drawn pointing to the inline start in LTR; mirrored in RTL by the caller (rtl:-scale-x-100)
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden focusable="false" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15 5l-7 7 7 7" />
    </svg>
  );
}

export function CloseGlyph({ className }: P) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden focusable="false" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}
