import { materialCatalog } from "./catalog";
import { slugify } from "./helpers";
import { customItemIdentity } from "./item-identity";
import { allRecipes } from "./registry";
import { stations } from "./stations";
import { vehicles } from "./vehicles";
import type { Recipe, Slot } from "./types";
import descriptions from "./generated/itemDescriptions.json";

export type ItemDetail = {
  identity: string;
  name: string;
  slug: string;
  href: string;
  texture?: string;
  model?: Slot["model"];
  recipes: Recipe[];
  usedIn: Recipe[];
  description?: string;
  guides: string[];
};

/**
 * Clean web-side descriptions for items in `supersededLore` in `scripts/build-item-descriptions.mjs`,
 * replacing raw MMOItems tooltips that have typos, HINT/WARNING banners, balance numbers, or shorthand.
 */
const itemDescriptionOverrides: Record<string, string> = {
  "mmoitem:ARMORS:DOCTORS_MASK": "Protects against diseases. Only wear this during medical roleplay.",
  "mmoitem:ARMORS:DOCTORS_COAT": "Protects against diseases. Only wear this during medical roleplay.",
  "mmoitem:ARMORS:DOCTORS_LEGGINGS": "Protects against diseases. Only wear this during medical roleplay.",
  "mmoitem:ARMORS:DOCTORS_BOOTS": "Protects against diseases. Only wear this during medical roleplay.",
  "mmoitem:LOOT:INFUSION_TOKEN":
    "Infuses up to 10 gemstones at an Enchanting Table. Infusing more gemstones at once lowers the success chance of each.",
  "mmoitem:MATERIALS:ENCHANTED_CHARGE_1": "Attunes a magic weapon with Tier I resonance at a Magic Station.",
  "mmoitem:MATERIALS:ENCHANTED_CHARGE_2": "Attunes a magic weapon with Tier II resonance at a Magic Station.",
  "mmoitem:MATERIALS:ENCHANTED_CHARGE_3": "Attunes a magic weapon with Tier III resonance at a Magic Station.",
  "mmoitem:MATERIALS:ENCHANTED_CHARGE_4": "Attunes a magic weapon with Tier IV resonance at a Magic Station.",
  "mmoitem:MEDICINES:MINOR_FOCUS_POTION": "Restores Mental Points.",
  "mmoitem:PETS:MEAT_TREAT": "A meat meal for any companion pet. Right-click a companion to feed it.",
  "mmoitem:PETS:FISH_TREAT": "A fish meal for any companion pet. Right-click a companion to feed it.",
  "mmoitem:RESEARCH:SCRIBE_PAPER":
    "Used at a Research Station to write Research Papers. Check the Research category of /codex to see which items can be researched.",
  "mmoitem:RESEARCH:LOST_KNOWLEDGE_SCRAP": "A rare scrap used to write Research Papers at a Research Station.",
  "mmoitem:RESEARCH:RARE_RESEARCH_PAPER":
    "A rare research paper. Study it at a Lectern to unlock its entry and earn EXP.",
  "mmoitem:TOOLS:STEEL_HOE": "A steel hoe for harvesting field crops in a 3×3 area.",
  "mmoitem:TOOLS:ABYSSALITE_HOE": "An abyssalite hoe for harvesting field crops in a 5×5 area.",
  "mmoitem:TOOLS:MYTHRIL_HOE":
    "A mythril hoe for harvesting field crops in a 7×7 area. Mythril is not available until a later act.",
  "mmoitem:TOOLS:IRON_ALCHEMY_COLLECTOR": "Harvests alchemy herbs.",
  "mmoitem:TOOLS:STEEL_ALCHEMY_COLLECTOR": "Harvests alchemy herbs more often than the Iron Alchemist Collector.",
  "mmoitem:TOOLS:ABYSSALITE_ALCHEMY_COLLECTOR": "Harvests alchemy herbs more often than the Steel Alchemist Collector.",
  "mmoitem:TOOLS:MYTHRIL_ALCHEMY_COLLECTOR":
    "A mythril collector for harvesting alchemy herbs. Mythril is not available until a later act.",
  "mmoitem:TOOLS:GOLDSMITH_HAMMER":
    "A goldsmithing tool used at a Smithing Table. Left-click to perform a regular smithing hit.",
  "mmoitem:TOOLS:SMALL_GOLDSMITH_HAMMER":
    "A goldsmithing tool used at a Smithing Table. Left-click to perform a small smithing hit.",
  "mmoitem:TOOLS:GOLDSMITH_TINKER_TOOL":
    "A goldsmithing tool used at a Smithing Table. Left-click to perform a tinkering smithing hit.",
  "mmoitem:TOOLS:FORGING_HAMMER":
    "A forging tool used at a Forging Station. Left-click to perform a regular hammer hit.",
  "mmoitem:TOOLS:FORGING_SMALL_HAMMER":
    "A forging tool used at a Forging Station. Left-click to perform a small hammer hit.",
  "mmoitem:TOOLS:FORGING_ENGRAVING_TOOL":
    "A forging tool used at a Forging Station. Left-click to perform a regular engrave hit.",
  "mmoitem:TOOLS:FORGING_WHITTLING_TOOL":
    "A forging tool used at a Forging Station. Left-click to perform a regular whittle hit.",
  "mmoitem:TOOLS:FORGING_ETCHING_TOOL":
    "A forging tool used at a Forging Station. Left-click to perform a regular etching hit.",
  "mmoitem:TOOLS:FORGING_SEWING_NEEDLE":
    "A forging tool used at a Forging Station. Left-click to perform a regular sewing hit.",
  "mmoitem:TOOLS:SKIN_BRANDING_TOOL":
    "A woodworking tool used at a Woodworking Station. Right-click to start a project, left-click to finish it, sneak and right-click to check progress, or sneak and left-click to cancel and refund it.",
  "mmoitem:TOOLS:HAMMER_TOOL":
    "A woodworking tool used at a Woodworking Station. Left-click to perform a regular hammer hit.",
  "mmoitem:TOOLS:SMALL_HAMMER_TOOL":
    "A woodworking tool used at a Woodworking Station. Left-click to perform a small hammer hit.",
  "mmoitem:TOOLS:ENGRAVING_TOOL":
    "A woodworking tool used at a Woodworking Station. Left-click to perform a regular engrave hit.",
  "mmoitem:TOOLS:WHITTLING_TOOL":
    "A woodworking tool used at a Woodworking Station. Left-click to perform a regular whittle hit.",
  "mmoitem:TOOLS:ETCHING_TOOL":
    "A woodworking tool used at a Woodworking Station. Left-click to perform a regular etching hit.",
  "mmoitem:TOOLS:SEWING_NEEDLE":
    "A woodworking tool used at a Woodworking Station. Left-click to perform a regular sewing hit.",
  "mmoitem:TOOLS:ARCHEOLOGY_KNIFE":
    "A delicate excavation tool for clearing fine fill around a find. Hold left-click on fill to cut.",
  "mmoitem:TOOLS:ARCHEOLOGY_SPOON":
    "A delicate excavation tool for clearing fine fill around a find. Hold left-click on fill to cut.",
  "mmoitem:TOOLS:ARCHEOLOGY_HANDPICK":
    "A medium excavation tool for working through fill at a dig site. Hold left-click on fill to cut.",
  "mmoitem:TOOLS:ARCHEOLOGY_TROWEL":
    "A medium excavation tool for working through fill at a dig site. Hold left-click on fill to cut.",
  "mmoitem:TOOLS:ARCHEOLOGY_PICK":
    "A heavy excavation tool for clearing thick fill quickly. Hold left-click on fill to cut.",
  "mmoitem:TOOLS:ARCHEOLOGY_SHOVEL":
    "A heavy excavation tool for clearing thick fill quickly. Hold left-click on fill to cut.",
  "mmoitem:UTILS:GRAVE_INSURANCE":
    "Fetches your Grave Chest from anywhere in the world. Do not use it during PvP or roleplay.",
};

function guidesForItem(identity: string, name: string, itemRecipesList: Recipe[]): string[] {
  const hrefs = new Set<string>();
  for (const recipe of itemRecipesList) {
    const station = stations.find((candidate) => candidate.name === recipe.station);
    if (station?.guide) hrefs.add(station.guide.href);
    for (const extra of station?.extraGuides ?? []) hrefs.add(extra.href);
  }
  const id = identity.split(":").at(-1) ?? "";
  if (identity.startsWith("mmoitem:INSTRUMENTS:") || identity.startsWith("mmoitem:MUSIC:")) {
    hrefs.add("/wiki/musical-instruments");
  } else if (identity.startsWith("mmoitem:KEYS:") || identity.startsWith("mmoitem:LOCKPICKS:")) {
    hrefs.add("/wiki/locks");
    hrefs.add("/wiki/thievery");
  } else if (identity.startsWith("mmoitem:RESEARCH:")) {
    hrefs.add("/wiki/research");
  } else if (identity.startsWith("mmoitem:SURGERY:") || identity.startsWith("mmoitem:MEDICINES:")) {
    hrefs.add(id === "MINOR_FOCUS_POTION" ? "/wiki/magic" : "/wiki/medicine");
  } else if (identity.startsWith("mmoitem:ARMORS:") && id.startsWith("DOCTORS_")) {
    hrefs.add("/wiki/medicine");
  } else if (identity.startsWith("mmoitem:CURRENCY:")) {
    hrefs.add("/wiki/economy");
  } else if (id.endsWith("_HOE")) {
    hrefs.add("/wiki/farming");
  } else if (id.endsWith("_PICKAXE")) {
    hrefs.add("/wiki/mining");
  } else if (id.endsWith("_HATCHET") || id.endsWith("_AXE")) {
    hrefs.add("/wiki/woodcutting");
  } else if (id.startsWith("FORGING_")) {
    hrefs.add("/wiki/advanced-crafting");
  } else if (id.startsWith("GOLDSMITH_") || id === "INFUSION_TOKEN") {
    hrefs.add("/wiki/gem-infusion");
  } else if (
    id === "SKIN_BRANDING_TOOL" ||
    ["HAMMER_TOOL", "SMALL_HAMMER_TOOL", "ENGRAVING_TOOL", "WHITTLING_TOOL", "ETCHING_TOOL", "SEWING_NEEDLE"].includes(
      id,
    )
  ) {
    hrefs.add("/wiki/woodworking");
  } else if (id.startsWith("ARCHEOLOGY_") || id.startsWith("ARCHAEO_")) {
    hrefs.add("/wiki/archaeology");
  } else if (id === "GEIGER_COUNTER" || id === "DEAD_GEIGER_COUNTER") {
    hrefs.add("/wiki/arcane-trace-detector");
  } else if (id === "GRAVE_INSURANCE") {
    hrefs.add("/wiki/injury-and-death");
  } else if (id === "COMMON_ITEM_SKIN_SCROLL") {
    hrefs.add("/wiki/armour-shop");
  } else if (id === "SKILL_REALLOCATION_BOOK") {
    hrefs.add("/wiki/classes");
  } else if (["TAMING_ITEM", "COOWNERSHIP_ITEM", "ANIMAL_WHISTLE", "CARING_ITEM", "NEUTERING_ITEM"].includes(id)) {
    hrefs.add("/wiki/animal-husbandry");
  } else if (identity.startsWith("mmoitem:PETS:")) {
    hrefs.add("/wiki/companion-pets");
  } else if (id.startsWith("ENCHANTED_CHARGE_") || id.includes("RUNESTONE") || id.includes("ARTIFACT")) {
    hrefs.add("/wiki/mage-weapons");
  } else if (name.startsWith("Train Track")) {
    hrefs.add("/wiki/trains");
  }
  return [...hrefs];
}

export const itemRecipes = [...new Map(allRecipes.map((recipe) => [recipe.key, recipe])).values()];
const byIdentity = new Map<string, ItemDetail>();
const materialByIdentity = new Map(
  [...materialCatalog.values()].map((material) => [customItemIdentity(material), material]),
);
/** A station's own item has no item page: its station page already holds the recipe and model. */
const stationHrefByIdentity = new Map(
  stations.flatMap((station) => {
    const output = (station.craftRecipe ?? station.vanillaBlock?.recipe)?.output;
    const identity = output ? customItemIdentity(output) : undefined;
    return identity ? [[identity, `/wiki/stations/${station.slug}`] as const] : [];
  }),
);

for (const recipe of itemRecipes) {
  for (const slot of [recipe.output, ...recipe.ingredients]) {
    const identity = customItemIdentity(slot);
    if (!identity || byIdentity.has(identity)) continue;
    const material = materialByIdentity.get(identity);
    byIdentity.set(identity, {
      identity,
      name: material?.name ?? slot.name,
      slug: slugify(material?.name ?? slot.name),
      href: material ? `/wiki/materials/${material.slug}` : (stationHrefByIdentity.get(identity) ?? ""),
      texture: material?.texture ?? slot.texture,
      model: slot.model,
      recipes: [],
      usedIn: [],
      description:
        itemDescriptionOverrides[identity] ?? (descriptions as Record<string, string[]>)[identity]?.join(" "),
      guides: [],
    });
  }
}

// Every collision gets a reversible identity suffix, independent of traversal order.
const slugCounts = new Map<string, number>();
for (const item of byIdentity.values()) slugCounts.set(item.slug, (slugCounts.get(item.slug) ?? 0) + 1);
for (const item of byIdentity.values()) {
  if ((slugCounts.get(item.slug) ?? 0) > 1)
    item.slug += `--${Array.from(item.identity)
      .map((char) => char.codePointAt(0)!.toString(16))
      .join("-")}`;
  if (!item.href) item.href = `/wiki/items/${item.slug}`;
  item.recipes = itemRecipes.filter((recipe) => customItemIdentity(recipe.output) === item.identity);
  item.usedIn = itemRecipes.filter((recipe) =>
    recipe.ingredients.some((slot) => customItemIdentity(slot) === item.identity),
  );
  item.guides = guidesForItem(item.identity, item.name, item.recipes);
}

/** Only items occurring in the site's recipe data create detail routes. */
export const itemDetails = [...byIdentity.values()].filter((item) => item.href.startsWith("/wiki/items/"));
export function getItemBySlug(slug: string): ItemDetail | undefined {
  return itemDetails.find((item) => item.slug === slug);
}
export function getRecipeItemHref(slot: Slot): string | undefined {
  const vehicle =
    slot.model && vehicles.find((candidate) => candidate.skins.some((skin) => skin.modelUrl === slot.model?.url));
  if (vehicle) return `/wiki/vehicles?vehicle=${vehicle.slug}#catalogue`;
  const identity = customItemIdentity(slot);
  return identity ? byIdentity.get(identity)?.href : undefined;
}

/** Resolve prose mentions only when they identify one canonical wiki destination. */
export function resolveWikiItemHref(name: string, sourceId?: string): string | undefined {
  if (sourceId) {
    const identity = customItemIdentity({ name, sourceId });
    if (!identity) return undefined;
    const material = materialByIdentity.get(identity);
    return material ? `/wiki/materials/${material.slug}` : byIdentity.get(identity)?.href;
  }

  const hrefs = new Set<string>();
  const material = materialCatalog.get(name);
  if (material) hrefs.add(`/wiki/materials/${material.slug}`);
  for (const item of byIdentity.values()) {
    if (item.name === name) hrefs.add(item.href);
  }
  return hrefs.size === 1 ? [...hrefs][0] : undefined;
}

/** Exact, unambiguous names available to plain-text prose renderers. */
export function getWikiItemLinkTargets(): ReadonlyArray<{ name: string; href: string }> {
  const names = new Set<string>([...materialCatalog.keys(), ...[...byIdentity.values()].map((item) => item.name)]);
  return [...names]
    .map((name) => ({ name, href: resolveWikiItemHref(name) }))
    .filter((target): target is { name: string; href: string } => Boolean(target.href))
    .sort((a, b) => b.name.length - a.name.length || a.name.localeCompare(b.name));
}
