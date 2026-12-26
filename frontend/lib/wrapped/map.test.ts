import { describe, expect, it } from "vitest";
import { decodeGrid, heat, ownersOn, paint, parseRgb } from "./map";
import type { WorldMap } from "./types";

const grid: WorldMap["grid"] = { width: 4, height: 2, blocks: 512, runs: [0, 1, 7, 3, 0, 1, 8, 3] };
const changes: WorldMap["changes"] = [
  [],
  [
    [7, 0],
    [8, 1],
  ],
  [[8, -1]],
];

describe("wrapped map", () => {
  it("unpacks the grid and replays who held what", () => {
    expect([...decodeGrid(grid)]).toEqual([0, 7, 7, 7, 0, 8, 8, 8]);
    expect([...ownersOn(changes, 0)]).toEqual([]);
    expect([...ownersOn(changes, 1)]).toEqual([
      [7, 0],
      [8, 1],
    ]);
    expect([...ownersOn(changes, 2)]).toEqual([[7, 0]]);
  });

  it("leaves water clear and paints nations in their colour", () => {
    const pixels = paint(
      decodeGrid(grid),
      4,
      new Map([
        [7, 0],
        [8, 0],
      ]),
      [[200, 100, 50]],
    );
    expect(pixels[3]).toBe(0);
    expect(Array.from(pixels.slice(4, 8))).toEqual([200, 100, 50, 255]);
  });

  it("falls back to grey for a broken colour and drops squares off the map", () => {
    expect(parseRgb("1,2")).toEqual([128, 128, 128]);
    const squares = heat(
      [
        [0, 0, 100],
        [-9, 0, 5],
      ],
      128,
      grid,
    );
    expect(squares).toEqual([{ x: 0, y: 0, size: 1, strength: 1 }]);
  });
});
