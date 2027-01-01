import type { WikiCommandSet, WikiSection } from "./types";

// ---------- Trial Rooms (TrialRooms 0.4.0) ----------
//
// The game and its commands still say "dungeon"; the guide says Trial Room. The address stays /wiki/dungeons.
//
// Sources: `dungeons/recipes.yml`, `settings.yml` and `loot.yml`, `messages.yml`, RunManager, RunFinds
// and DungeonCommand (PLAYER_SUBCOMMANDS). The Unknown Key is MMOItems `m.loot.trial_key`, found in
// Arcane Caches, gathering treasure and infestation loot. Gate locations, boss names, drop chances,
// mark prices and enemy multipliers stay off the page.

export const dungeonsCommands: WikiCommandSet = {
  system: "Trial Rooms",
  href: "/wiki/dungeons",
  commands: [
    {
      command: "/tr dungeon name <name>",
      description: "Names your party for the leaderboards.",
      notes: "For the party leader, when the gate asks for a name.",
    },
    {
      command: "/tr dungeon locker",
      description: "Opens your locker: Trial Room gear, loadouts, gems and the Mark shop.",
      notes: "You can only put a loadout on in the entrance room, before the doors open.",
    },
    {
      command: "/tr dungeon supplies",
      description: "Buys supplies with Trial Room marks and packs them for your next run.",
    },
    {
      command: "/tr dungeon ready",
      description: "Says you are ready. The doors open once everyone is, or 2 minutes after the first player.",
      notes: "In the entrance room. If nobody readies, the doors open on their own after 10 minutes.",
    },
    {
      command: "/tr dungeon insure",
      description: "Insures one worn piece of Trial Room gear for marks.",
      notes: "In the entrance room of a Mythic run.",
    },
    {
      command: "/tr dungeon finds",
      description: "Shows what you carry in this run and what is banked.",
    },
    {
      command: "/tr dungeon sets",
      description: "Shows the set bonuses of the Trial Room gear you are wearing.",
    },
    {
      command: "/tr dungeon leave",
      description: "Leaves the Trial Room, or the queue for one.",
    },
    {
      command: "/tr dungeon claim",
      description: "Hands over spoils and trophies that did not fit in your inventory.",
      notes: "Outside the Trial Room.",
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
    label: "Trial Rooms",
    category: "combat",
    blurb: "Open a gate with an Unknown Key, fight through the rooms and win materials, trophies and Trial Room gear.",
  },
  commands: dungeonsCommands,
};
