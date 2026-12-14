/**
 * Plain HTML/SVG charts, no library. One hue (flag red) on a pale gold track, values written in ink next to
 * every mark, and each chart is backed by a real table for screen readers and for anyone who prefers numbers.
 */

export type Datum = { label: string; value: number | null; note?: string };

function DataTable({ caption, head, rows, summary }: { caption: string; head: [string, string]; rows: Datum[]; summary: string }) {
  return (
    <details className="mt-4 text-sm">
      <summary className="link cursor-pointer">{summary}</summary>
      <table className="mt-3 w-full border-collapse text-start">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-line text-mute">
            <th scope="col" className="py-1.5 text-start font-semibold">{head[0]}</th>
            <th scope="col" className="py-1.5 text-end font-semibold">{head[1]}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label} className="border-b border-line/60">
              <th scope="row" className="py-1.5 text-start font-normal text-ink-2">{r.label}</th>
              <td className="py-1.5 text-end tabular-nums text-ink">{r.value == null ? r.note ?? "—" : r.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

export function BarList({ title, id, head, rows, tableLabel }: { title: string; id: string; head: [string, string]; rows: Datum[]; tableLabel: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value ?? 0));
  return (
    <section aria-labelledby={id} className="card p-5 md:p-7">
      <h2 id={id} className="display text-2xl">{title}</h2>
      {/* the visual list is decorative for assistive technology: the table below carries the data */}
      <ul className="mt-5 grid gap-2.5" aria-hidden>
        {rows.map((r) => (
          <li key={r.label} className="grid grid-cols-[minmax(6.5rem,10rem)_1fr_2.75rem] items-center gap-3 text-sm">
            <span className="truncate text-ink-2">{r.label}</span>
            <span className="h-3.5 overflow-hidden rounded-full bg-gold-soft">
              {r.value != null && r.value > 0 && (
                <span className="block h-full rounded-full bg-flame" style={{ width: `${Math.max(2, (r.value / max) * 100)}%` }} />
              )}
            </span>
            <span className="text-end font-semibold tabular-nums text-ink">{r.value == null ? "—" : r.value}</span>
          </li>
        ))}
      </ul>
      <DataTable caption={title} head={head} rows={rows} summary={tableLabel} />
    </section>
  );
}

export function ColumnChart({
  title, id, head, rows, tableLabel, note, tickEvery = 7,
}: {
  title: string; id: string; head: [string, string]; rows: (Datum & { tick: string })[]; tableLabel: string; note?: string; tickEvery?: number;
}) {
  const max = Math.max(1, ...rows.map((r) => r.value ?? 0));
  const W = 10, GAP = 3, H = 120, PAD_T = 16, PAD_B = 22;
  const width = rows.length * (W + GAP) - GAP;
  return (
    <section aria-labelledby={id} className="card p-5 md:p-7">
      <h2 id={id} className="display text-2xl">{title}</h2>
      {note && <p className="mt-1 text-sm text-ink-2">{note}</p>}
      {/* dates read left to right in every locale */}
      <div className="mt-5 overflow-x-auto" dir="ltr" role="group" aria-labelledby={id} tabIndex={0}>
        <svg viewBox={`0 0 ${width} ${H + PAD_T + PAD_B}`} className="h-48 w-full min-w-[34rem]" preserveAspectRatio="none" aria-hidden>
          <line x1="0" x2={width} y1={PAD_T + H + 0.5} y2={PAD_T + H + 0.5} className="stroke-line" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          {rows.map((r, i) => {
            const v = r.value ?? 0;
            const h = v > 0 ? Math.max(2, (v / max) * H) : 0;
            const x = i * (W + GAP);
            return (
              <g key={r.label}>
                <rect x={x} y={PAD_T} width={W} height={H} rx="2" className="fill-gold-soft" opacity="0.55" />
                {h > 0 && <rect x={x} y={PAD_T + H - h} width={W} height={h} rx="2" className="fill-flame" />}
              </g>
            );
          })}
        </svg>
        {/* labels live outside the stretched SVG so the type is never distorted */}
        <div className="grid min-w-[34rem] text-[0.7rem] text-mute" style={{ gridTemplateColumns: `repeat(${rows.length}, minmax(0, 1fr))` }} aria-hidden>
          {rows.map((r, i) => (
            <span key={r.label} className="text-center tabular-nums">
              <span className="block font-semibold text-ink">{r.value ? r.value : ""}</span>
              <span className="block whitespace-nowrap">{i % tickEvery === 0 || i === rows.length - 1 ? r.tick : ""}</span>
            </span>
          ))}
        </div>
      </div>
      <DataTable caption={title} head={head} rows={rows} summary={tableLabel} />
    </section>
  );
}
