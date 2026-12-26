/** A label's middle and bottom edge, and its size, in pixels. */
export type Label = { x: number; y: number; width: number; height: number };

const GAP = 6;

const apart = (a: Label, b: Label) => (a.width + b.width) / 2 + GAP - Math.abs(a.x - b.x);
const touching = (a: Label, b: Label) => apart(a, b) > 0.01 && Math.abs(a.y - b.y) < (a.height + b.height) / 2 + GAP;

/** Move labels so that none covers another or leaves the screen: sideways while there is room, or else down. */
export function spread(labels: Label[], screen: number): Label[] {
  const moved = labels.map((label) => ({ ...label }));
  const inside = (label: Label) => {
    const half = label.width / 2 + GAP;
    label.x = Math.max(half, Math.min(screen - half, label.x));
  };
  moved.forEach(inside);
  for (let round = 0; round < 24; round++) {
    let still = true;
    moved.forEach((a, i) =>
      moved.slice(i + 1).forEach((b) => {
        if (!touching(a, b)) return;
        still = false;
        const step = (apart(a, b) / 2 + 0.1) * (a.x <= b.x ? 1 : -1);
        a.x -= step;
        b.x += step;
        inside(a);
        inside(b);
      }),
    );
    if (still) return moved;
  }
  moved.forEach((label, i) => {
    for (let other; (other = moved.slice(0, i).find((placed) => touching(placed, label)));)
      label.y = other.y + (other.height + label.height) / 2 + GAP + 0.1;
  });
  return moved;
}
