import type { WikiCommandSet, WikiSection } from "./types";

// ---------- TFMCWeb account links and TFMCCore player commands ----------

export const serverFeaturesCommands: WikiCommandSet = {
  system: "Account & Website",
  href: "/wiki/server-features",
  commands: [
    {
      command: "/linkdiscord",
      description: "Gives you a code to link your Discord account. Run /linkdiscord <code> in the Discord server.",
      notes: "You cannot play on the main server until you are linked.",
    },
    {
      command: "/unlinkdiscord",
      description: "Removes your Discord link.",
      notes: "You will need to link again to play on the main server.",
    },
    {
      command: "/token create profile",
      description: "Gives you a one-time code to sign in to your profile on the website.",
    },
    {
      command: "/token create <skin|drink>",
      description: "Gives you a one-time code to upload your own skin or drink on the website.",
      notes: "Noble rank and above. Skins and drinks share one cooldown, started when you submit one.",
    },
    {
      command: "/patreon [unlink]",
      description: "Links your Patreon account, shows your supporter status or removes the link.",
    },
    {
      command: "/tfmc patreon",
      description: "Shows the link to the server's Patreon page.",
    },
    {
      command: "/tfmc tips <enable|disable>",
      description: "Turns the tips shown in chat on or off.",
    },
    {
      command: "/tfmc pack",
      description: "Loads the server resource pack again, for example when textures are missing.",
    },
    {
      command: "/tfmc drinks",
      description: "Gives you the link to design your own drinks on the website.",
      notes: "Noble rank and above.",
    },
    {
      command: "/tfmc map",
      description: "Gives you the link to the nations map on the website.",
    },
    {
      command: "/tfmc date",
      description: "Shows today's weekday and month in the world's own calendar.",
    },
    {
      command: "/tcore stats <advancedcrafting|factions|rpcharacters|skills|vehicles>",
      description: "Shows your own statistics for that part of the game.",
    },
    {
      command: "/tfmc booster",
      description: "Starts a 1-hour profession EXP booster for everyone on the server.",
      notes: "Ascended rank and above, once every 3 days.",
    },
  ],
};

export const serverFeaturesSection: WikiSection = {
  nav: {
    href: "/wiki/server-features",
    label: "Account & Website",
    category: "character",
    blurb: "Link Discord, sign in to the website, support the server and find handy account commands.",
  },
  commands: serverFeaturesCommands,
};
