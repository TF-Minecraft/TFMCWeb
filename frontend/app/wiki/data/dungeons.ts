import type { WikiCommandSet, WikiSection } from "./types";

// ---------- Dungeons (TrialRooms 0.4.0) ----------
//
// Sources: `dungeons/recipes.yml`, `settings.yml` and `loot.yml`, `messages.yml`, RunManager, RunFinds
// and DungeonCommand (PLAYER_SUBCOMMANDS). The Unknown Key is MMOItems `m.loot.trial_key`, found in
// Arcane Caches, gathering treasure and infestation loot. Gate locations, boss names, drop chances,
// mark prices and enemy multipliers stay off the page.

export const dungeonsCommands: WikiCommandSet = {
  system: "Dungeons",
  href: "/wiki/dungeons",
  commands: [
    {
      command: "/tr dungeon locker",
      description: "Opens your dungeon locker: gear, loadouts, gems and the Mark shop.",
      notes: "You can only put a loadout on in the entrance room, before the doors open.",
    },
    {
      command: "/tr dungeon supplies",
      description: "Buys supplies with dungeon marks and packs them for your next run.",
    },
    {
      command: "/tr dungeon ready",
      description: "Says you are ready. The doors open once everyone is.",
      notes: "In the entrance room.",
    },
    {
      command: "/tr dungeon insure",
      description: "Insures one worn piece of dungeon gear for marks.",
      notes: "In the entrance room of a Mythic run.",
    },
    {
      command: "/tr dungeon finds",
      description: "Shows what you carry in this run and what is banked.",
    },
    {
      command: "/tr dungeon sets",
      description: "Shows the bonuses of the dungeon gear you are wearing.",
    },
    {
      command: "/tr dungeon leave",
      description: "Leaves the dungeon, or the line for one.",
    },
    {
      command: "/tr dungeon claim",
      description: "Hands over spoils and trophies that had no room in your bags.",
      notes: "Outside the dungeon.",
    },
    {
      command: "/tr dungeon top <dungeon> [difficulty] [week]",
      description: "Shows the fastest parties.",
    },
    {
      command: "/tr dungeon stats",
      description: "Shows this character's runs, wins, kills and falls.",
    },
  ],
};

export const dungeonsSection: WikiSection = {
  nav: {
    href: "/wiki/dungeons",
    label: "Dungeons",
    category: "combat",
    blurb:
      "Open a gate with an Unknown Key, fight through its rooms and bring home materials, trophies and dungeon gear.",
  },
  commands: dungeonsCommands,
};
