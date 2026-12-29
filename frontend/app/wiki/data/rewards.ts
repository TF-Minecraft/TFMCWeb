import fishing from "./generated/fishing.json";
import generated from "./generated/rewards.json";
import { resolveWikiItemHref } from "./items";
import { perkHref } from "./perks";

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
  /** Amount in each cache size, for the Arcane Trace Detector. */
  sizes?: Record<string, string>;
  /** The items this row stands for when they all share its chance. */
  covers?: string[];
  needs?: string;
  /** Perk that replaces this row with a better one. */
  without?: string;
  game?: boolean;
};

/** A place, with what one action gives there when that isn't a single roll. Lists follow `options`. */
export type RewardPlace = {
  name: string;
  type?: string;
  /** What one Gathering spot can turn out to be, and how many finds it then gives. */
  split?: { group: string; chance: number; finds: number }[];
  /** Items per Resource Node cycle, and the shortest and longest cycle in minutes at full efficiency. */
  items?: (number | null)[];
  fastest?: (number | null)[];
  slowest?: (number | null)[];
  /** How many random entries of a group one Animal Husbandry action gives, by genetics. */
  bundles?: Partial<Record<string, number[]>>;
};

export type CacheSize = {
  name: string;
  chance: number;
  always: Record<string, string>;
  /** One of these comes on top, all equally likely. */
  sets: Record<string, string>[];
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
  places: RewardPlace[];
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
    places: generated.activities[name].places as RewardPlace[],
    options: generated.activities[name].options,
    rows: generated.activities[name].rows as unknown as RewardRow[],
    name,
    href,
    placeLabel,
    optionLabel,
    groups: [...groups],
    start: name === "Gathering" ? "Plains" : undefined,
    verified: generated.verified,
  };
}

export const cacheSizes = generated.activities["Arcane Trace Detector"].caches as unknown as CacheSize[];

export function getRewardActivity(name: RewardActivityName): RewardActivity {
  return rewardActivities.find((activity) => activity.name === name)!;
}

export const rewardItems: readonly string[] = [
  ...new Set(rewardActivities.flatMap((activity) => activity.rows.flatMap(itemsOf))),
].sort((a, b) => a.localeCompare(b, "en"));

/** The real items a row gives. */
export function itemsOf(row: RewardRow): string[] {
  return row.covers ?? [row.item];
}

export function rewardHref(item: string): string {
  return `/wiki/drops?item=${encodeURIComponent(item)}`;
}

/** Where to read about the perks that change these drops. */
export function perkLinks(activities: readonly RewardActivity[]): Record<string, string> {
  const links: Record<string, string> = {};
  for (const name of activities.flatMap(({ rows }) => rows.flatMap((row) => [row.needs, row.without]))) {
    const href = name && perkHref(name);
    if (href) links[name] = href;
  }
  return links;
}

/** The page about an item. Artifacts are listed by rarity, so they share one section. */
export function itemPage(item: string): string | undefined {
  return item.endsWith(" artifact") ? "/wiki/magic#artifacts" : (resolveWikiItemHref(item) ?? undefined);
}

/** An item's own guide page, or its other sources when it has no page and more than one activity gives it. */
export function rewardLinks(activity: RewardActivity): Record<string, string> {
  const links: Record<string, string> = {};
  for (const item of activity.rows.flatMap(itemsOf)) {
    const elsewhere = rewardActivities.some(
      (other) => other !== activity && other.rows.some((row) => itemsOf(row).includes(item)),
    );
    const href = itemPage(item) ?? (elsewhere ? rewardHref(item) : undefined);
    if (href) links[item] = href;
  }
  return { ...links, ...perkLinks([activity]) };
}
