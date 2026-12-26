import { describe, expect, it } from "vitest";
import { niceUnit } from "./units";

describe("wrapped units", () => {
  it("rounds up to an easy amount", () => {
    expect([0.2, 1, 1.4, 3, 7, 11, 230, 5000].map(niceUnit)).toEqual([1, 1, 2, 5, 10, 20, 500, 5000]);
  });
});
