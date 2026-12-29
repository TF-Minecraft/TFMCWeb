import { expect, it } from "vitest";
import { cropPlantModels } from "./crop-plant-models";
import fishing from "./generated/fishing.json";
import generated from "./generated/rewards.json";
import { getRewardActivity, rewardActivities, rewardItems, rewardLinks } from "./rewards";

it("ships only the public fields", () => {
  const allowed = new Set(["item", "group", "per", "places", "chance", "amount", "needs", "without"]);
  for (const activity of Object.values(generated.activities)) {
    expect(Object.keys(activity).sort()).toEqual(["options", "places", "rows"]);
    for (const row of activity.rows) expect(Object.keys(row).filter((key) => !allowed.has(key))).toEqual([]);
  }
  for (const item of Object.values(fishing.rewards))
    expect(Object.keys(item).sort()).toEqual(["amounts", "category", "game"]);
});

it("gives every row a valid place, group, chance and amount", () => {
  for (const { name, rows, places, options, groups } of rewardActivities) {
    const seen = new Set<string>();
    for (const row of rows) {
      const label = `${name}: ${row.item}`;
      expect(groups, label).toContain(row.group);
      expect(row.places.length, label).toBeGreaterThan(0);
      for (const place of row.places) {
        expect(places[place], label).toBeDefined();
        const key = [place, row.item, row.per, row.needs].join("|");
        expect(seen.has(key), `${label} twice in one place`).toBe(false);
        seen.add(key);
      }
      const chances = Array.isArray(row.chance) ? row.chance : [row.chance];
      if (Array.isArray(row.chance)) expect(row.chance, label).toHaveLength(options.length);
      if (Array.isArray(row.amount)) expect(row.amount, label).toHaveLength(options.length);
      for (const chance of chances) {
        if (chance == null) continue;
        expect(chance, label).toBeGreaterThan(0);
        expect(chance, label).toBeLessThanOrEqual(100);
      }
      if (row.chance === undefined) expect(row.group, label).toBe("Chest loot");
    }
  }
});

it("keeps later Act and secret finds out", () => {
  expect(rewardItems.join("\n")).not.toMatch(/mythril|stardust|\bartifact\b|adamant/i);
  expect(rewardItems).not.toContain("Unknown Key");
  const places = rewardActivities.flatMap((activity) => activity.places.map(({ name }) => name));
  expect(places.join("\n")).not.toMatch(/ruin|artifact mine/i);
  expect(rewardActivities.flatMap(({ options }) => options).join("\n")).not.toMatch(/mythril|fortune iii/i);
});

it("raises chances with Fortune and adds the basic gold chance to Gold Digger", () => {
  for (const name of ["Mining", "Woodcutting", "Farming"] as const)
    for (const { item, chance } of getRewardActivity(name).rows) {
      const [none, one, two] = chance as number[];
      expect(none < one && one < two, item).toBe(true);
    }
  const gold = getRewardActivity("Mining").rows.filter(({ item }) => item === "Rough Gold");
  expect(gold.map(({ needs, without, chance }) => [needs, without, (chance as number[])[0]])).toEqual([
    [undefined, "Gold Digger", 2],
    ["Gold Digger", undefined, 9.84],
  ]);
});

it("covers the seed of every custom crop, each behind its Forager perk", () => {
  const seeds = getRewardActivity("Farming").rows.filter(({ group }) => group === "Seeds");
  const slugs = seeds.map(({ item }) =>
    item
      .replace(/ Seeds$/, "")
      .toLowerCase()
      .replace(/ /g, "-"),
  );
  expect(slugs.sort()).toEqual(Object.keys(cropPlantModels).sort());
  const count = (perk: string) => seeds.filter(({ needs }) => needs === perk).length;
  expect(["Fruit Connoisseur", "Vegetable Enjoyer", "Spice Lover"].map(count)).toEqual([13, 8, 6]);
});

it("keeps all Fishing chances when reshaping them", () => {
  const { rows, places, options } = getRewardActivity("Fishing");
  let count = 0;
  for (const pool of fishing.pools)
    for (const [rod, rates] of Object.entries(pool.rods))
      for (const [item, rate] of Object.entries(rates as Record<string, number>))
        for (const biome of pool.biomes) {
          const place = places.findIndex(({ name }) => name === biome);
          const row = rows.find((r) => r.item === item && r.places.includes(place))!;
          expect((row.chance as number[])[options.indexOf(rod)]).toBe(rate);
          count++;
        }
  expect(count).toBeGreaterThan(700);
});

it("links items to their page, or to their other sources", () => {
  const links = rewardLinks(getRewardActivity("Mining"));
  expect(links.Ignitium).toBe("/wiki/materials/ignitium");
  expect(links.Denars).toBe("/wiki/drops?item=Denars");
});
