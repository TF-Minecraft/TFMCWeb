import { describe, expect, it } from "vitest";

import { type Label, spread } from "./labels";

const covers = (a: Label, b: Label) =>
  Math.abs(a.x - b.x) < (a.width + b.width) / 2 && Math.abs(a.y - b.y) < (a.height + b.height) / 2;

describe("labels", () => {
  it("leaves labels alone that have room", () => {
    const labels = [
      { x: 100, y: 50, width: 80, height: 30 },
      { x: 250, y: 50, width: 80, height: 30 },
    ];
    expect(spread(labels, 390)).toEqual(labels);
  });

  it("never lets one cover another or leave the screen, however crowded", () => {
    let seed = 7;
    const next = (most: number) => {
      seed = (seed * 48271) % 2147483647;
      return seed % most;
    };
    for (let round = 0; round < 400; round++) {
      const screen = 320 + next(1200);
      const labels = Array.from({ length: 2 + next(8) }, () => ({
        x: next(screen),
        y: next(200),
        width: 40 + next(180),
        height: 32,
      }));
      const placed = spread(labels, screen);
      placed.forEach((a, i) => {
        expect(a.x - a.width / 2).toBeGreaterThanOrEqual(0);
        expect(a.x + a.width / 2).toBeLessThanOrEqual(screen);
        for (const b of placed.slice(i + 1)) expect(covers(a, b)).toBe(false);
      });
    }
  });
});
