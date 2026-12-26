/** The smallest of 1, 2, 5, 10, 20, 50... that is at least `least`, so pictures stand for round amounts. */
export function niceUnit(least: number): number {
  if (least <= 1) return 1;
  const power = 10 ** Math.floor(Math.log10(least));
  return [1, 2, 5, 10].map((step) => step * power).find((unit) => unit >= least - 1e-9) ?? power * 10;
}
