import type { WikiCommandSet, WikiSection } from "./types";

// The perks themselves live in `perks.ts`, generated from Main.

export type ProfessionActivityGroup = { label: string; items: string[] };

export type ProfessionInfo = {
  id: string;
  displayName: string;
  howItLevels: string;
  /** What counts towards the profession, from `plugins/MMOCore/professions/<id>.yml`. */
  activities: ProfessionActivityGroup[];
};

/** Three professions, shared by all of an account's characters (`MMOCore/professions/<id>.yml` on Main). */
export const professions: ProfessionInfo[] = [
  {
    id: "crafter",
    displayName: "Crafter",
    howItLevels: "Smelt stone, metals, glass and other materials; mine ores and stone; repair tools.",
    activities: [
      {
        label: "Smelting",
        items: [
          "Stone",
          "Deepslate",
          "Smooth Stone",
          "Charcoal",
          "Terracotta",
          "Smooth Sandstone",
          "Smooth Red Sandstone",
          "Smooth Basalt",
          "Smooth Quartz",
          "Sponge",
          "Brick",
          "Nether Brick",
          "Glass",
          "Copper Ingot",
          "Iron Ingot",
          "Gold Ingot",
        ],
      },
      {
        label: "Mining",
        items: [
          "Stone",
          "Andesite",
          "Granite",
          "Diorite",
          "Deepslate",
          "Coal Ore",
          "Iron Ore",
          "Copper Ore",
          "Redstone Ore",
          "Gold Ore",
          "Lapis Ore",
          "Diamond Ore",
          "Emerald Ore",
        ],
      },
      { label: "Repairing", items: ["Swords", "Pickaxes"] },
    ],
  },
  {
    id: "forager",
    displayName: "Forager",
    howItLevels: "Harvest crops that you grow, fish, look after livestock, and kill or breed farm animals.",
    activities: [
      { label: "Animals", items: ["Cow", "Chicken", "Pig", "Sheep", "Rabbit"] },
      {
        label: "Crops",
        items: ["Wheat", "Beetroots", "Carrots", "Potatoes", "Cocoa", "Melon", "Pumpkin", "Sugar Cane", "Cactus"],
      },
      { label: "Mushrooms", items: ["Red Mushroom", "Brown Mushroom"] },
      { label: "Fishing", items: ["Anything you catch"] },
      { label: "Livestock", items: ["Feeding", "Cleaning", "Any animal you breed"] },
    ],
  },
  {
    id: "herborist",
    displayName: "Herborist",
    howItLevels: "Gather Nether fungi and chop logs, stripped logs, wood and mangrove roots.",
    activities: [
      { label: "Nether plants", items: ["Nether Wart", "Crimson Fungus", "Warped Fungus"] },
      {
        label: "Logs and wood (including stripped)",
        items: [
          "Oak",
          "Spruce",
          "Birch",
          "Jungle",
          "Acacia",
          "Dark Oak",
          "Cherry",
          "Mangrove",
          "Pale Oak",
          "Mangrove Roots",
        ],
      },
    ],
  },
];

export const professionsCommands: WikiCommandSet = {
  system: "Professions",
  href: "/wiki/professions",
  commands: [
    {
      command: "/profession",
      description: "Opens the profession menu (Crafter, Forager, Herborist).",
    },
    {
      command: "/profession top <profession>",
      description: "Shows the leaderboard for one profession.",
    },
    {
      command: "/profession confirm",
      description: "Confirms removing the perk you just clicked in the profession menu.",
      notes: "Within 60 seconds. The points are not refunded.",
    },
  ],
};

export const professionsSection: WikiSection = {
  nav: {
    href: "/wiki/professions",
    label: "Professions & Perks",
    category: "professions",
    blurb: "Level Crafter, Forager and Herborist, and look up every perk you can buy with your points.",
  },
  commands: professionsCommands,
};
