import { existsSync, readFileSync } from "node:fs";

import { BoxGeometry, InstancedMesh, Matrix4, MeshBasicMaterial } from "three";
import { describe, expect, it } from "vitest";

import { awardPicture } from "./emblem";
import { countUp } from "../../app/components/wrapped/stage/kit";
import { arriving, drop, out3, spring } from "../../app/components/wrapped/stage/motion";
import * as sets from "../../app/components/wrapped/stage/sets";

describe("wrapped scenes", () => {
  it("lays out every scene that needs no pictures", () => {
    const scenes = {
      bars: sets.bars([5, 60, 30], [{ at: 0, text: "September" }], "60 hours"),
      graves: sets.graves(12, 3, "wolves"),
    };
    for (const [name, { group, tags }] of Object.entries(scenes)) {
      expect(group.children.length, name).toBeGreaterThan(0);
      for (const { at } of tags ?? []) expect(at.toArray().every(Number.isFinite), name).toBe(true);
    }
  });

  it("has a picture on disk for every award", () => {
    const models = JSON.parse(readFileSync("public/wrapped/blocks.json", "utf8"));
    const awards = readFileSync("../backend/src/wrapped/awards.py", "utf8").split("ARCHETYPES")[0];
    for (const [, id] of awards.matchAll(/^ {4}\("(\w+)", "/gm)) {
      const [picture, block] = awardPicture(id);
      expect(block ? block in models : existsSync(`public${picture}`), id).toBe(true);
      expect(!!block || !picture.endsWith("/book.png") || id === "people", `${id} has its own picture`).toBe(true);
    }
  });
});

describe("the heap of denars", () => {
  it("has a place for every hundred and grows wider and higher", () => {
    const size = (count: number) => {
      const places = sets.heapPlaces(count);
      expect(places).toHaveLength(count);
      return [Math.max(...places.map(([x]) => x)), Math.max(...places.map(([, y]) => y))];
    };
    const [few, some, many] = [size(1), size(60), size(400)];
    expect(few[0]).toBeLessThan(some[0]);
    expect(some[0]).toBeLessThan(many[0]);
    expect(some[1]).toBeLessThan(many[1]);
  });
});

describe("motion", () => {
  it("starts out of sight and ends exactly in place", () => {
    const mesh = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), 3);
    for (let i = 0; i < 3; i++) mesh.setMatrixAt(i, new Matrix4().makeTranslation(i, 2 * i, 5));
    const home = [...mesh.instanceMatrix.array];
    const play = arriving(mesh, { wait: (i) => i * 0.2, away: (_, left) => [0, left * 9, 0], left: drop });
    play(0);
    expect([...mesh.instanceMatrix.array].filter((_, i) => i % 16 < 12).every((n) => n === 0)).toBe(true);
    play(0.3);
    expect([...mesh.instanceMatrix.array]).not.toEqual(home);
    play(Infinity);
    expect([...mesh.instanceMatrix.array]).toEqual(home);
    expect([drop(Infinity), drop(3), spring(Infinity), out3(Infinity)]).toEqual([0, 0, 1, 1]);
  });

  it("counts a number up to itself and leaves words alone", () => {
    expect(countUp("13,063", 0)).toBe("0");
    expect(countUp("13,063", Infinity)).toBe("13,063");
    expect(["#3", "17:00", "DAY 1"].map((text) => countUp(text, 0))).toEqual(["#3", "17:00", "DAY 1"]);
  });

  it("leaves every scene with finite places for everything", () => {
    for (const set of [sets.bars([5, 60, 30], [], "60"), sets.graves(12, 3, "wolves")]) {
      for (const t of [0, 0.4, Infinity]) set.play?.(t);
      set.group.traverse((part) => {
        if (part instanceof InstancedMesh) expect([...part.instanceMatrix.array].every(Number.isFinite)).toBe(true);
      });
    }
  });
});
