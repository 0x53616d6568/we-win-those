import { useId } from "react";
import { DYES, WOOL, motifPath, type Motif } from "@/lib/weave";

/**
 * A narrow woven border (a "galon") used where the page needs a pause:
 * it replaces grey rules between chapters. Purely decorative.
 * With a `dye` and `motif` it becomes one person's thread, as under a name.
 */
export function WovenBand({ dye, motif = "lozenge", className }: { dye?: string; motif?: Motif; className?: string }) {
  const id = useId().replace(/:/g, "");
  const w = 12, h = 12;
  const colours = dye ? [dye, dye, dye] : [DYES[0], DYES[3], DYES[1]];
  return (
    <svg aria-hidden="true" focusable="false" className={`block h-3.5 w-full ${className ?? ""}`} preserveAspectRatio="none">
      <defs>
        <pattern id={`b${id}`} width={w * 3} height={h + 2} patternUnits="userSpaceOnUse">
          <rect width={w * 3} height={h + 2} fill={WOOL} />
          {colours.map((c, i) => (
            <path key={i} d={motifPath(motif, w, h)} transform={`translate(${i * w} 1)`} fill={c} opacity={dye ? (i === 1 ? 1 : 0.55) : 0.85} />
          ))}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#b${id})`} rx="3" />
    </svg>
  );
}
