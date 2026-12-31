import type { WikiCommandSet, WikiSection } from "./types";

export const injuryAndDeathCommands: WikiCommandSet = {
  system: "Injury & Death",
  href: "/wiki/injury-and-death",
  commands: [
    {
      command: "/pvp start",
      description: "Warns everyone within 80 blocks that a fight starts in 10 seconds.",
      notes: "The fight lasts 15 minutes. Losing it can give strikes.",
    },
    {
      command: "/pvp end",
      description: "Ends a fight you started, or cancels it before it begins.",
    },
    {
      command: "/pvp lethal",
      description: "Sets your character's PvP mode to lethal.",
      notes:
        "Confirm within 30 seconds with /pvp lethal confirm. Lasts until you log out, switch character or run /pvp nonlethal.",
    },
    {
      command: "/pvp nonlethal",
      description: "Sets your character's PvP mode back to nonlethal, the default.",
    },
    { command: "/rpcharacter strikes", description: "Shows how many strikes your character has." },
    {
      command: "/duel <player> | accept | decline | cancel | yield",
      description: "Challenges a player to a practice duel. What the duel cost you is given back when it ends.",
      notes: "16-block range, 30 seconds to accept, up to 10 minutes.",
    },
    { command: "/injuries", description: "Lists your character's injuries: healing with the time left, or permanent." },
    {
      command: "/rpcharacter injure <player>",
      description: "Offers another player a roleplay injury. They must accept it.",
      notes: "10-block range, 30 seconds to accept.",
    },
    {
      command: "/grave unlock",
      description: "Unlocks your newest grave so anyone can loot it.",
    },
    {
      command: "/will",
      description: "Names or revokes your character's heir.",
    },
    {
      command: "/estate collect",
      description: "Collects an inheritance for the character you are playing.",
    },
  ],
};

export const injuryAndDeathSection: WikiSection = {
  nav: {
    href: "/wiki/injury-and-death",
    label: "Injury & Death",
    category: "character",
    blurb: "How your character can get hurt or die, and what happens to injuries, graves and wills.",
  },
  commands: injuryAndDeathCommands,
};
