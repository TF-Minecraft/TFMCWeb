import type { WikiSection } from "./types";

// Navigation only. The reward data lives in `rewards.ts`, which imports the item catalogue
// and so can't be part of the registry.

export const miningSection: WikiSection = {
  nav: {
    href: "/wiki/mining",
    label: "Mining",
    category: "gathering",
    blurb: "Pick a pickaxe, level up Crafter and see what extra drops you can find.",
  },
};

export const woodcuttingSection: WikiSection = {
  nav: {
    href: "/wiki/woodcutting",
    label: "Woodcutting",
    category: "gathering",
    blurb: "Pick a hatchet, level up Herborist and see what extra drops trees give.",
  },
};

export const dropsSection: WikiSection = {
  nav: {
    href: "/wiki/drops",
    label: "Drops & Rewards",
    category: "reference",
    blurb: "Look up an item and see where you can get it.",
  },
};
