import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { RANK_STYLES } from "@/app/components/wiki/RankName";
import { roughly } from "./format";
import { rankLetters, RANKS } from "./ranks";

describe("supporter ranks", () => {
  it("stand on blocks the scenes have a model of", () => {
    const blocks = JSON.parse(readFileSync("public/wrapped/blocks.json", "utf8"));
    for (const { block, metal } of Object.values(RANKS)) {
      expect(blocks).toHaveProperty(block);
      expect(metal).toHaveLength(5);
    }
  });

  it("keep their colours from the game, but for letters too dark to read on green", () => {
    expect(rankLetters("Ascended")).toEqual(RANK_STYLES.Ascended.colours);
    expect(rankLetters("Gilded")).toEqual(RANK_STYLES.Gilded.colours);
    expect(rankLetters("Noble").at(-1)).not.toBe(RANK_STYLES.Noble.colours.at(-1));
  });
});

describe("roughly", () => {
  it("keeps two figures", () => {
    expect([0, 7, 94, 1135, 81_640, 123_456].map(roughly)).toEqual([0, 7, 94, 1100, 82_000, 120_000]);
  });
});
