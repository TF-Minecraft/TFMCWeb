import type { Cell, WorldMap } from "./types";

export type Rgb = [number, number, number];

export const parseRgb = (rgb: string): Rgb => {
  const parts = rgb.split(",").map((part) => Number(part));
  return parts.length === 3 && parts.every((part) => part >= 0 && part <= 255) ? (parts as Rgb) : [128, 128, 128];
};

/** Province id of every pixel. */
export function decodeGrid({ width, height, runs }: WorldMap["grid"]): Uint16Array {
  const ids = new Uint16Array(width * height);
  let at = 0;
  for (let i = 0; i < runs.length; i += 2) {
    ids.fill(runs[i], at, at + runs[i + 1]);
    at += runs[i + 1];
  }
  return ids;
}

/** Province -> nation index at the end of `day`. */
export function ownersOn(changes: WorldMap["changes"], day: number): Map<number, number> {
  const owners = new Map<number, number>();
  for (const [province, nation] of changes.slice(0, day + 1).flat()) {
    if (nation < 0) owners.delete(province);
    else owners.set(province, nation);
  }
  return owners;
}

const LAND: Rgb = [70, 90, 76];

/** Map colours as RGBA: water clear, land muted, borders a shade darker. */
export function paint(
  ids: Uint16Array,
  width: number,
  owners: Map<number, number>,
  colours: Rgb[],
  highlight?: Set<number>,
): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(new ArrayBuffer(ids.length * 4));
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    if (!id) continue;
    const nation = owners.get(id);
    const faded = highlight && (nation === undefined || !highlight.has(nation));
    const colour = nation === undefined || faded ? LAND : colours[nation];
    const right = (i + 1) % width ? ids[i + 1] : id;
    const below = i + width < ids.length ? ids[i + width] : id;
    const edge = (other: number) => other !== id && (other === 0 || owners.get(other) !== nation);
    const shade = edge(right) || edge(below) ? 0.6 : 1;
    out[i * 4] = colour[0] * shade;
    out[i * 4 + 1] = colour[1] * shade;
    out[i * 4 + 2] = colour[2] * shade;
    out[i * 4 + 3] = 255;
  }
  return out;
}

/** Squares to draw over the map, in map pixels, with strength from 0 to 1. */
export function heat(cells: Cell[], cellBlocks: number, grid: WorldMap["grid"]) {
  const scale = grid.width / grid.blocks;
  const most = Math.max(1, ...cells.map(([, , minutes]) => minutes));
  return cells
    .map(([x, z, minutes]) => ({
      x: x * cellBlocks * scale,
      y: z * cellBlocks * scale,
      size: cellBlocks * scale,
      strength: Math.log1p(minutes) / Math.log1p(most),
    }))
    .filter(({ x, y, size }) => x + size > 0 && y + size > 0 && x < grid.width && y < grid.height);
}
