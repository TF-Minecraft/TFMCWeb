import { expect, it } from "vitest";
import { cropPlantModels } from "./crop-plant-models";
import fishing from "./generated/fishing.json";
import generated from "./generated/rewards.json";
import { cacheSizes, getRewardActivity, itemsOf, rewardActivities, rewardItems, rewardLinks } from "./rewards";

it("ships only the public fields", () => {
  const allowed = new Set([
    "item",
    "group",
    "per",
    "places",
    "chance",
    "amount",
    "needs",
    "without",
    "sizes",
    "covers",
  ]);
  const placeFields = new Set(["name", "type", "split", "items", "fastest", "slowest", "bundles"]);
  for (const [name, activity] of Object.entries(generated.activities)) {
    const caches = name === "Arcane Trace Detector" ? ["caches"] : [];
    expect(Object.keys(activity).sort()).toEqual([...caches, "options", "places", "rows"]);
    for (const place of activity.places) expect(Object.keys(place).filter((key) => !placeFields.has(key))).toEqual([]);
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
        const key = [place, row.group, row.item, row.per, row.needs].join("|");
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
      expect(row.chance, label).toBeDefined();
    }
  }
});

it("keeps later Act and secret finds out", () => {
  expect(rewardItems.join("\n")).not.toMatch(/mythril|stardust|adamant/i);
  expect(rewardItems).not.toContain("Unknown Key");
  const places = rewardActivities.flatMap((activity) => activity.places.map(({ name }) => name));
  expect(places.join("\n")).not.toMatch(/ruin/i);
  expect(rewardActivities.flatMap(({ options }) => options).join("\n")).not.toMatch(/mythril|fortune iii/i);
});

it("shows a cache as one size with one set on top", () => {
  expect(cacheSizes.map(({ name, chance }) => [name, chance])).toEqual([
    ["Common", 65],
    ["Rare", 25],
    ["Epic", 7],
    ["Legendary", 3],
  ]);
  for (const { always, sets } of cacheSizes) {
    expect(Object.keys(always)).toEqual(["Ignitium", "Iron Ingot"]);
    expect(sets).toHaveLength(7);
    for (const set of sets.slice(0, 3)) expect(Object.keys(set).join()).toMatch(/^(Pouch of \w+ Gemstones,?)+$/);
    expect(Object.keys(sets[3]).slice(0, 3)).toEqual(["Enchanted Dust", "Niter", "Arcane Crystal"]);
    expect(Object.keys(sets[4]).join()).toMatch(/Repair Kit/);
    expect(sets.slice(5).map((set) => Object.keys(set)[0])).toEqual(["Tin", "Abyssalite Fragment"]);
    expect(new Set(sets.map((set) => JSON.stringify(Object.entries(set).sort()))).size).toBe(7);
  }
  expect(cacheSizes[0].sets.slice(0, 3)).toEqual([
    { "Pouch of Basic Gemstones": "11", "Pouch of Polished Gemstones": "2", "Pouch of Radiant Gemstones": "1" },
    { "Pouch of Basic Gemstones": "7", "Pouch of Polished Gemstones": "2", "Pouch of Radiant Gemstones": "2" },
    { "Pouch of Basic Gemstones": "5", "Pouch of Polished Gemstones": "3", "Pouch of Mythical Gemstones": "1" },
  ]);
  const rows = getRewardActivity("Arcane Trace Detector").rows;
  expect(rows.find(({ item }) => item === "Ignitium")?.sizes).toEqual({
    Common: "6",
    Rare: "12",
    Epic: "18",
    Legendary: "48",
  });
  // Each row's chance and amounts are what the listed sets add up to.
  for (const { item, group, chance, sizes } of rows) {
    if (group !== "Treasure") continue;
    const total = cacheSizes.reduce(
      (sum, size) => sum + (size.chance * size.sets.filter((set) => item in set).length) / size.sets.length,
      0,
    );
    expect(chance, item).toBeCloseTo(total, 6);
    for (const size of cacheSizes) {
      const amounts = [...new Set(size.sets.flatMap((set) => set[item] ?? []))].sort((a, b) => Number(a) - Number(b));
      expect(sizes?.[size.name]?.split(/, | or /) ?? [], item).toEqual(amounts);
    }
  }
});

it("splits a Gathering harvest into kinds", () => {
  const { places, rows } = getRewardActivity("Gathering");
  places.forEach(({ name, split }, index) => {
    expect(
      split!.reduce((sum, { chance }) => sum + chance, 0),
      name,
    ).toBeCloseTo(100, 6);
    expect(
      rows.some((row) => row.places.includes(index)),
      name,
    ).toBe(true);
  });
  const dust = rows.filter((row) => row.item === "Enchanted Dust" && places[row.places[0]].name === "Pale Garden");
  expect(dust.map(({ group }) => group).sort()).toEqual(["Local finds", "Treasure"]);
});

it("lists the Artifact Mine by rarity, one artifact per cycle from diamond tools", () => {
  const { places, rows } = getRewardActivity("Resource Nodes");
  const mine = places.findIndex(({ name }) => name === "Artifact Mine");
  expect(places[mine].items).toEqual([null, null, 1, 1, 1]);
  const found = rows.filter((row) => row.places.includes(mine));
  expect(Object.fromEntries(found.map(({ item, chance }) => [item, chance]))).toEqual({
    "Common artifact": [null, null, 65, 65, 65],
    "Uncommon artifact": [null, null, 25, 25, 25],
    "Rare artifact": [null, null, 7, 7, 7],
    "Legendary artifact": [null, null, 3, 3, 3],
  });
  expect(rewardLinks(getRewardActivity("Resource Nodes"))["Rare artifact"]).toBe("/wiki/magic#artifacts");
});

it("gives every production focus its output and cycle for the tools it allows", () => {
  const { places, options } = getRewardActivity("Resource Nodes");
  expect(options).toEqual(["Stone", "Iron", "Diamond", "Steel", "Abyssalite"]);
  for (const { name, items, fastest, slowest } of places)
    options.forEach((_, tool) => {
      if (items![tool] === null) return expect([fastest![tool], slowest![tool]], name).toEqual([null, null]);
      expect(items![tool], name).toBeGreaterThan(0);
      expect(fastest![tool]!, name).toBeLessThan(slowest![tool]!);
    });
  expect(places.find(({ name }) => name === "Iron Ore Mine")?.items).toEqual([33, 33, 33, 46, 59]);
});

it("groups recycled gemstones by grade and still finds each gem", () => {
  const gems = getRewardActivity("Recycling").rows.filter(({ group }) => group === "Gemstones");
  expect(gems.map((row) => [row.item, row.chance, itemsOf(row).length])).toEqual([
    ["Basic gemstone", 1, 10],
    ["Mythical gemstone", 75, 10],
    ["Polished gemstone", 25, 10],
    ["Radiant gemstone", 50, 10],
  ]);
  expect(rewardItems).toContain("Agate");
  expect(rewardItems).not.toContain("Basic gemstone");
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
  // The Farming page says about 1 in 770 ripe crops for each perk.
  for (const perk of ["Fruit Connoisseur", "Vegetable Enjoyer", "Spice Lover"]) {
    const none = seeds
      .filter(({ needs }) => needs === perk)
      .reduce((miss, { chance }) => miss * (1 - (chance as number[])[0] / 100), 1);
    expect(Math.round(1 / (1 - none) / 10) * 10, perk).toBe(770);
  }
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
