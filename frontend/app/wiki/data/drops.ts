import type { WikiSection } from "./types";

// Navigation only. The reward data lives in `rewards.ts`, which imports the item catalogue
// and so can't be part of the registry.

export const miningSection: WikiSection = {
  nav: {
    href: "/wiki/mining",
    label: "Mining",
    category: "gathering",
    blurb: "See what extra drops you can get while mining.",
  },
};

export const woodcuttingSection: WikiSection = {
  nav: {
    href: "/wiki/woodcutting",
    label: "Woodcutting",
    category: "gathering",
    blurb: "See what extra drops you can get while chopping trees.",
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
