import { describe, expect, it } from "vitest";
import { addDays, distanceLine, duration, localHours, longDay, peakHour, placeText, quietHours } from "./format";

describe("wrapped text", () => {
  it("writes days and durations", () => {
    expect(longDay("2026-10-11")).toBe("11 October");
    expect(addDays("2026-09-19", 99)).toBe("2026-12-27");
    expect([duration(1), duration(60), duration(863)]).toEqual(["1 minute", "1 hour", "14 h 23 min"]);
  });

  it("only mentions a place worth mentioning", () => {
    expect(placeText({ rank: 1, of: 253 })).toBe("More than anyone else");
    expect(placeText({ rank: 9, of: 253 })).toBe("#9 of 253 players");
    expect(placeText({ rank: 48, of: 253 })).toBe("Top 19%");
    expect(placeText({ rank: 200, of: 253 })).toBeNull();
    expect(placeText(undefined)).toBeNull();
  });

  it("turns UTC hours to the viewer's own clock, across midnight", () => {
    const hours = Array.from({ length: 24 }, (_, hour) => (hour >= 22 ? 10 : 0));
    expect(localHours(hours, 120).slice(0, 2)).toEqual([10, 10]);
    expect(localHours(hours, -300)[17]).toBe(10);
    expect(peakHour(localHours(hours, 60))).toBe(0);
  });

  it("finds the longest quiet stretch, if there is one", () => {
    const hours = Array(24).fill(100);
    hours.fill(0, 3, 5);
    expect(quietHours(hours)).toBeNull();
    hours.fill(2, 8, 13);
    expect(quietHours(hours)).toEqual({ from: 8, to: 13 });
    hours.fill(0, 17, 24);
    expect(quietHours(hours)).toEqual({ from: 17, to: 24 });
  });

  it("compares distances with real ones", () => {
    expect(distanceLine(10)).toBeNull();
    expect(distanceLine(90)).toBe("That’s a marathon, twice over.");
    expect(distanceLine(400)).toBe("That’s further than London to Paris.");
  });
});
