import { describe, expect, it } from "vitest";
import { generatedStationRecipes } from "./generated/stationRecipes";
import { getPerk, perkHref, perkProfessions, perks, perkTopics, splitPerkNames, totalCost } from "./perks";
import { rewardActivities } from "./rewards";

describe("perk list", () => {
  it("has unique ids and names, and lines that start and end in the same profession", () => {
    expect(new Set(perks.map(({ id }) => id)).size).toBe(perks.length);
    expect(new Set(perks.map(({ name }) => name)).size).toBe(perks.length);
    for (const profession of perkProfessions) {
      const names = profession.perks.map(({ name }) => name);
      for (const perk of profession.perks) if (perk.needs) expect(names).toContain(perk.needs);
    }
    for (const { topic } of perks) expect(perkTopics).toHaveProperty(topic);
  });

  it("adds up a perk and everything it needs first", () => {
    expect(totalCost(getPerk("Goldsmith"))).toBe(2);
    expect(totalCost(getPerk("Breeder IV"))).toBe(10);
    expect(totalCost(getPerk("Potion Brewer I"))).toBe(4);
  });

  it("agrees with the recipe cards on which perk makes what", () => {
    // The Broken Disc Maker recipes call their perk "Broken Disc Maker I".
    const recipes = generatedStationRecipes.filter(({ requirement }) => requirement && splitPerkNames(requirement)[1]);
    expect(getPerk("Potion Brewer II").unlocks).toEqual([]);
    expect(recipes.length).toBeGreaterThan(200);
    for (const { requirement, output, title } of recipes) {
      const perk = getPerk(splitPerkNames(requirement!)[1]);
      expect(perk.unlocks, `${perk.name} should list ${title}`).toContain(output.name);
    }
  });

  it("knows every perk the drop chances name", () => {
    const named = ["Mining", "Woodcutting", "Farming"].flatMap(
      (activity) => rewardActivities.find(({ name }) => name === activity)!.rows,
    );
    for (const { needs, without } of named) {
      if (needs) expect(perkHref(needs), needs).toBeDefined();
      if (without) expect(perkHref(without), without).toBeDefined();
    }
  });

  it("marks mythril perks with later: true and Potion Brewer II with an Act 2 note", () => {
    expect(perks.filter(({ later }) => later === true).map(({ id }) => id)).toEqual(
      perks
        .filter(({ unlocks }) => unlocks.length > 0 && unlocks.every((name) => /^Mythril|Demonwood/.test(name)))
        .map(({ id }) => id),
    );
    expect(getPerk("Potion Brewer II").later).toBe("No use yet: available in Act 2");
  });

  it("splits longer names first", () => {
    expect(splitPerkNames("Potion Brewer II and Gilded")).toEqual(["", "Potion Brewer II", " and Gilded"]);
  });
});
