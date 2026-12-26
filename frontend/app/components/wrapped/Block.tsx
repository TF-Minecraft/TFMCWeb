import { bars, setLine } from "./stage/glyphs";

/** A word in TFMC Block, flat. `unit` is one column in whole pixels, so every edge lands on the grid. */
export default function Block({ text, unit, className }: { text: string; unit: number; className?: string }) {
  const { at, width } = setLine(text);
  const row = Math.round(unit * 1.25);
  return (
    <svg
      role="img"
      aria-label={text}
      width={width * unit}
      height={row * 5}
      viewBox={`0 0 ${width * unit} ${row * 5}`}
      shapeRendering="crispEdges"
      fill="currentColor"
      className={`h-auto max-w-full overflow-visible ${className ?? ""}`}
    >
      {[...text].flatMap((char, i) =>
        bars(char).bars.map(([left, bottom, right, top]) => (
          <rect
            key={`${i}:${left}:${top}`}
            x={(at[i] + left) * unit}
            y={(5 - Math.round(top / 1.24)) * row}
            width={(right - left) * unit}
            height={Math.round((top - bottom) / 1.24) * row}
          />
        )),
      )}
    </svg>
  );
}
