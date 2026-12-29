import fishing from "./generated/fishing.json";
import generated from "./generated/rewards.json";
import { resolveWikiItemHref } from "./items";

// ---------- Drops & Rewards ----------
//
// `generated/rewards.json` and `generated/fishing.json` hold the effective chances on Main.
// Never edit them by hand: see "Refresh the reward guides" in docs/frontend/app/wiki/README.md.

export type RewardRow = {
  item: string;
  group: string;
  /** The action one chance is for, e.g. "block". */
  per: string;
  /** Indexes into the activity's `places`. */
  places: number[];
  /** Percent. A list follows the activity's `options`; `null` means that option can't give it. */
  chance?: number | (number | null)[];
  amount: string | (string | null)[];
  needs?: string;
  /** Perk that replaces this row with a better one. */
  without?: string;
  game?: boolean;
};

export type RewardActivity = {
  name: string;
  href: string;
  placeLabel: string;
  optionLabel: string;
  groups: string[];
  /** The place selected first, when it isn't the first one listed. */
  start?: string;
  verified: string;
  places: { name: string; type?: string }[];
  options: string[];
  rows: RewardRow[];
};

const details = {
  Mining: ["/wiki/mining", "Block", "Fortune", ["Materials", "Treasure", "Gemstones", "Coins"]],
  Woodcutting: ["/wiki/woodcutting", "Tree", "Fortune", ["Materials", "Treasure", "Gemstones", "Coins"]],
  Farming: ["/wiki/farming#drops", "Crop", "Fortune", ["Seeds", "Materials", "Coins"]],
  Gathering: ["/wiki/gathering#finds", "Biome", "", ["Local finds", "Gemstones", "Treasure"]],
  "Arcane Trace Detector": ["/wiki/arcane-trace-detector#rewards", "Cache", "", ["Materials", "Treasure"]],
  "Resource Nodes": ["/wiki/dowsing#output", "Production focus", "Tools", ["Produces"]],
  "Trial Rooms": ["/wiki/trial-rooms#rewards", "Source", "", ["Keys", "Chest loot"]],
  "Animal Husbandry": [
    "/wiki/animal-husbandry#rewards",
    "Animal",
    "Genetics",
    ["Produce", "Shearing", "Shedding", "Slaughter"],
  ],
  Recycling: ["/wiki/recycler#what-recycles", "Item", "", ["Materials", "Gemstones"]],
} as const satisfies Record<keyof typeof generated.activities, readonly [string, string, string, readonly string[]]>;

export type RewardActivityName = keyof typeof details | "Fishing";

const waterType = (biome: string) =>
  biome.includes("Ocean") ? "Oceans" : ["River", "Beach"].includes(biome) ? "Rivers and beaches" : "Inland";

/** The Fishing data in the shape every other activity uses. */
function fishingActivity(): RewardActivity {
  const options = ["Iron", "Steel", "Abyssalite"];
  const places = ["Oceans", "Rivers and beaches", "Inland"].flatMap((type) =>
    fishing.pools
      .flatMap((pool) => pool.biomes)
      .filter((name) => waterType(name) === type)
      .sort()
      .map((name) => ({ name, type })),
  );
  const rows = new Map<string, RewardRow>();
  for (const pool of fishing.pools) {
    const rods: Record<string, Record<string, number | undefined>> = pool.rods;
    const here = pool.biomes.map((biome) => places.findIndex((place) => place.name === biome));
    for (const [item, reward] of Object.entries(fishing.rewards)) {
      const chance = options.map((rod) => rods[rod][item] ?? null);
      if (!chance.some(Boolean)) continue;
      const key = JSON.stringify([item, chance]);
      const row = rows.get(key) ?? {
        item,
        group: reward.category,
        per: "bite",
        places: [],
        chance,
        amount: reward.amounts.join(", "),
        game: reward.game,
      };
      row.places.push(...here);
      rows.set(key, row);
    }
  }
  return {
    name: "Fishing",
    href: "/wiki/fishing#where",
    placeLabel: "Biome",
    optionLabel: "Rod",
    groups: ["Fish", "Local finds", "Items", "Treasure"],
    start: "Ocean",
    verified: fishing.verified,
    places,
    options,
    rows: [...rows.values()],
  };
}

export const rewardActivities: readonly RewardActivity[] = [
  ...(["Mining", "Woodcutting", "Farming"] as const).map(generatedActivity),
  fishingActivity(),
  ...(
    ["Gathering", "Arcane Trace Detector", "Resource Nodes", "Trial Rooms", "Animal Husbandry", "Recycling"] as const
  ).map(generatedActivity),
];

function generatedActivity(name: keyof typeof details): RewardActivity {
  const [href, placeLabel, optionLabel, groups] = details[name];
  return {
    ...(generated.activities[name] as Pick<RewardActivity, "places" | "options" | "rows">),
    name,
    href,
    placeLabel,
    optionLabel,
    groups: [...groups],
    start: name === "Gathering" ? "Plains" : undefined,
    verified: generated.verified,
  };
}

export function getRewardActivity(name: RewardActivityName): RewardActivity {
  return rewardActivities.find((activity) => activity.name === name)!;
}

export const rewardItems: readonly string[] = [
  ...new Set(rewardActivities.flatMap((activity) => activity.rows.map((row) => row.item))),
].sort((a, b) => a.localeCompare(b, "en"));

export function rewardHref(item: string): string {
  return `/wiki/drops?item=${encodeURIComponent(item)}`;
}

/** An item's own guide page, or its other sources when it has no page and more than one activity gives it. */
export function rewardLinks(activity: RewardActivity): Record<string, string> {
  const links: Record<string, string> = {};
  for (const { item } of activity.rows) {
    const elsewhere = rewardActivities.some((other) => other !== activity && other.rows.some((r) => r.item === item));
    const href = resolveWikiItemHref(item) ?? (elsewhere ? rewardHref(item) : undefined);
    if (href) links[item] = href;
  }
  return links;
}
