import { wikiSections } from "./registry";
import type { WikiCategory, WikiCategoryKey, WikiNavItem } from "./types";

/** The overview page. Not a registered section. It is the index of all of them. */
export const overviewNavItem: WikiNavItem = {
  href: "/wiki",
  label: "Overview",
  category: "getting-started",
  blurb: "Every section of the guide, grouped by topic.",
};

/**
 * Category definitions, keyed by `WikiCategoryKey`. Typed as a full `Record`, so
 * adding a key to `WikiCategoryKey` without defining it here is a compile error.
 */
const CATEGORY_DEFS: Record<WikiCategoryKey, Omit<WikiCategory, "key">> = {
  "getting-started": {
    label: "Getting Started",
    blurb: "Start here if you are new to the server.",
    order: 1,
  },
  character: {
    label: "Character & Identity",
    blurb:
      "Your character, class, injuries and death, chat, roleplay tools, medicine, pets, letters, jewellery slots and your account.",
    order: 2,
  },
  professions: {
    label: "Professions & Crafting",
    blurb: "Forging, goldsmithing, woodworking, furniture and recycling.",
    order: 3,
  },
  gathering: {
    label: "Gathering & Farming",
    blurb: "Crops, fishing, guild resource nodes and searching the land with /gather.",
    order: 4,
  },
  food: {
    label: "Food & Drink",
    blurb: "Livestock, cooking, brewing and drinks you design yourself.",
    order: 5,
  },
  magic: {
    label: "Magic & Knowledge",
    blurb: "Magic and mage weapons, research, the Codex, archaeology and Arcane Caches.",
    order: 6,
  },
  combat: {
    label: "Combat & Danger",
    blurb: "Guns, infestations, locks, thievery and Trial Rooms.",
    order: 7,
  },
  vehicles: {
    label: "Vehicles & Machines",
    blurb: "Building, driving and arming vehicles.",
    order: 8,
  },
  social: {
    label: "Society & Economy",
    blurb: "Money, factions, guilds, war, card games, skins and music.",
    order: 9,
  },
  reference: {
    label: "Reference",
    blurb: "Materials, crafting stations and the command index.",
    order: 10,
  },
};

/** All categories, in display order. */
export const wikiCategories: readonly WikiCategory[] = (
  Object.entries(CATEGORY_DEFS) as Array<[WikiCategoryKey, Omit<WikiCategory, "key">]>
)
  .map(([key, def]) => ({ key, ...def }))
  .sort((a, b) => a.order - b.order);

/**
 * Every content page's nav entry, derived from the section registry. There is no
 * hand-maintained copy of this list and no separate blurb map: a page appears
 * here (and therefore in the sidebar and on the overview) purely by being
 * registered in `registry.ts`.
 */
export const navItems: readonly WikiNavItem[] = wikiSections.map((s) => s.nav);

/** Nav items for one category, in registration order. */
export function navItemsForCategory(key: WikiCategoryKey): WikiNavItem[] {
  return navItems.filter((item) => item.category === key);
}

/** Categories that actually have at least one page, in display order. */
export function populatedCategories(): WikiCategory[] {
  return wikiCategories.filter((c) => navItems.some((item) => item.category === c.key));
}

export function getNavItemByHref(href: string): WikiNavItem | undefined {
  if (href === overviewNavItem.href) return overviewNavItem;
  return navItems.find((item) => item.href === href);
}
