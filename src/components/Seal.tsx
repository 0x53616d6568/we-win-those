/**
 * Placeholder shown where a family has not provided a portrait: a quiet olive sprig on a stone disc.
 * The same for everyone (no symbol is invented per person). `id` is kept for API compatibility.
 */
export function Seal({ size = 96, className = "", title }: { id: string; size?: number; className?: string; title?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      style={{ color: "var(--color-gold-ink)" }}
    >
      <defs>
        <radialGradient id="stone-disc" cx="40%" cy="35%" r="75%">
          <stop offset="0" stopColor="#fffaf0" />
          <stop offset="1" stopColor="#efe3cf" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="48" fill="url(#stone-disc)" stroke="#d9c39a" strokeWidth="1" />
      {/* olive sprig */}
      <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" opacity="0.85">
        <path d="M30 72 C42 62 52 50 68 28" />
      </g>
      <g fill="currentColor" opacity="0.75">
        {[
          [38, 63, -40], [44, 56, -50], [50, 48, -45], [56, 41, -55], [62, 34, -50],
          [41, 66, 20], [47, 59, 15], [53, 51, 20], [59, 44, 15],
        ].map(([x, y, r], i) => (
          <ellipse key={i} cx={x} cy={y} rx="5.2" ry="2.1" transform={`rotate(${r} ${x} ${y})`} />
        ))}
        <circle cx="66" cy="38" r="2.6" />
        <circle cx="35" cy="58" r="2.3" />
      </g>
    </svg>
  );
}
