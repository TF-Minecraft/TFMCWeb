import type { WikiCommandSet, WikiSection } from "./types";

/** Player-facing brewing help and info commands verified against Main's brewing config aliases. */
export const brewingCommands: WikiCommandSet = {
  system: "Brewing",
  href: "/wiki/brewing",
  commands: [
    {
      command: "/brew help [page]",
      aliases: ["/brewery help"],
      description: "Shows the paged command list.",
      notes: "Available to every player.",
    },
    {
      command: "/brew info",
      aliases: ["/brewery info"],
      description: "Shows your current drunkenness percentage and quality.",
      access: "player",
    },
  ],
};

export const brewingSection: WikiSection = {
  nav: {
    href: "/wiki/brewing",
    label: "Brewing",
    category: "food",
    blurb: "Brew, distil and age drinks, or design your own on the website.",
  },
  commands: brewingCommands,
};
