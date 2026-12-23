import type { WikiCommandSet, WikiSection } from "./types";

// SimpleFactions 4.58.0 with Main's configs. Staff commands (force*, admin, reload and so on),
// coalitions (off on Main) and the Spymaster's private sabotage are left out.

// ---------- Factions ----------

export type FactionTitle = { title: string; formedFrom: string; prestige: string };

/** Main's `tiers.yml`: what each title is formed from and the prestige it adds. */
export const factionTitles: FactionTitle[] = [
  { title: "County", formedFrom: "5 connected provinces outside any title", prestige: "80" },
  { title: "Duchy", formedFrom: "4 connected Counties", prestige: "200" },
  { title: "Kingdom", formedFrom: "4 connected Duchies", prestige: "600" },
  { title: "Empire", formedFrom: "3 connected Kingdoms", prestige: "1,000" },
];

export type FactionRank = { rank: string; prestige: string; share: string };

/** Main's `ranks.yml`: the prestige for each rank and the share of a title's provinces needed to claim it. */
export const factionRanks: FactionRank[] = [
  { rank: "Obscure", prestige: "0", share: "90%" },
  { rank: "Influential", prestige: "350", share: "85%" },
  { rank: "Powerful", prestige: "800", share: "80%" },
  { rank: "Glorious", prestige: "1,500", share: "75%" },
  { rank: "Legendary", prestige: "5,000", share: "60%" },
];

export const factionsCommands: WikiCommandSet = {
  system: "Factions",
  href: "/wiki/factions",
  commands: [
    { command: "/faction menu", description: "Opens your faction: government, laws, diplomacy, titles and more." },
    { command: "/faction list", description: "Lists every faction." },
    {
      command: "/faction create <name>",
      description: "Founds a faction with you as its leader.",
      notes: "Not while you are in a faction.",
    },
    {
      command: "/faction setcapital <name>",
      description: "Claims the province you stand in as your capital. Later, moves or renames the capital.",
      notes: "Leader. Every move after the first costs 100 d from the faction bank.",
    },
    { command: "/faction claim", description: "Claims the province you stand in.", notes: "Leader." },
    {
      command: "/faction unclaim",
      description: "Gives up the province you stand in.",
      notes: "Leader. Not the capital.",
    },
    {
      command: "/faction cede",
      description: "Offers the province you stand in to your overlord, whose leader has 60 seconds to accept.",
      notes:
        "Vassal's leader. The overlord's leader must be online. Not your capital, and not during a civil war. The overlord needs room and prestige for it, and it must connect to their realm. It can't cut off other vassal land or cost you a title.",
    },
    { command: "/faction invite <player>", description: "Invites a player to join.", notes: "Leader." },
    {
      command: "/faction join [name]",
      description: "Accepts an invite. You can also click Accept on the invite.",
    },
    {
      command: "/faction accept",
      aliases: ["/faction decline"],
      description: "Answers a request sent to you, such as an alliance offer or a vehicle handover.",
    },
    {
      command: "/faction leave",
      description: "Leaves your faction.",
      notes:
        "Leave any guild other than the main one first with /guild leave. A leader must hand over or delete the faction first.",
    },
    {
      command: "/faction kick <player>",
      description: "Removes a member.",
      notes:
        "Leader. Works on members of the faction's other guilds too, but not on a guild leader. To remove one, evict the whole guild from its guild menu.",
    },
    {
      command: "/faction setleader <player>",
      description: "Hands the leadership to another member.",
      notes: "Leader. Not when the leader is elected.",
    },
    {
      command: "/faction delete <faction>",
      description: "Disbands your faction.",
      notes:
        "Leader. Not with loans open or while bankrupt. If there is money in the bank, you get a warning first. Confirming loses that money.",
    },
    {
      command: "/faction setbank",
      description: "Makes the chunk you stand in the faction bank.",
      notes: "Leader. It must be in your capital province.",
    },
    {
      command: "/faction deposit <amount>",
      description: "Pays money from your pouch into the faction bank.",
      notes: "At the faction bank.",
    },
    {
      command: "/faction withdraw <amount>",
      description: "Takes money from the faction bank into your pouch.",
      notes: "Leader, at the faction bank.",
    },
    {
      command: "/faction donate <guild id> <amount>",
      description: "Moves money from the faction bank to one of the faction's guilds.",
      notes: "Leader. The guild needs a bank.",
    },
    {
      command: "/faction assign <guild id> <member>",
      description: "Moves a member into one of the faction's guilds, even while they are offline.",
      notes: "Leader. Not yourself or a guild's leader.",
    },
    { command: "/faction rename <name>", description: "Renames the faction.", notes: "Leader." },
    {
      command: "/faction setbanner",
      description: "Uses the banner in your hand as the faction banner.",
      notes: "Leader.",
    },
    {
      command: "/faction setcolour <R,G,B>",
      description: "Sets the faction's colour on the map.",
      notes: "Leader. Each colour can only be used by one faction.",
    },
    {
      command: "/faction setrulertitle <title>",
      aliases: ["/faction setrulingsystem", "/faction setculture", "/faction setreligion"],
      description: "Sets the ruler title, ruling system, culture or religion shown for your faction.",
      notes: "Leader. These are names only and change nothing else.",
    },
    { command: "/faction positions", description: "Shows your faction's offices and who holds them." },
    {
      command: "/faction espionage",
      description: "Opens the Spymaster's office.",
    },
    {
      command: "/faction spymaster <player>",
      aliases: ["/faction spymaster remove"],
      description: "Appoints or removes the Spymaster.",
      notes: "Leader.",
    },
    {
      command: "/faction spymaster share <overlord|vassals|allies> <tier>",
      description:
        "Shares your military with that partner. They see the exact figures for everything a report of the chosen quality (rumours, broad, reliable or detailed) would show. Choose none to stop sharing.",
      notes: "Spymaster.",
    },
    { command: "/ledger", description: "Shows your own money in and out each day: earnings, taxes and upkeep." },
  ],
};

export const factionsSection: WikiSection = {
  nav: {
    href: "/wiki/factions",
    label: "Factions",
    category: "social",
    blurb: "Join or found a faction, claim provinces, earn prestige and titles, and run its government.",
  },
  commands: factionsCommands,
};

// ---------- Guilds & Trade ----------

export type InstallationInfo = { type: string; upkeepPerDay: string; buildTime: string; slots: string };

/** Level-1 figures from Main's `installations.yml`. Train station levels 2 and 3 are on the page. */
export const installations: InstallationInfo[] = [
  {
    type: "Fort",
    upkeepPerDay: "30 d",
    buildTime: "5 days",
    slots: "8 emplacements (Anti-Air Turrets, Anti-Air, Fixed Artillery) and 2 land vehicles (carts, Small Cars)",
  },
  { type: "Port", upkeepPerDay: "15 d", buildTime: "3 days", slots: "8 ships" },
  { type: "Airport", upkeepPerDay: "20 d", buildTime: "3 days", slots: "10 aircraft and airships" },
  { type: "Train station", upkeepPerDay: "5 d", buildTime: "3 days", slots: "2 emplacements (more after upgrades)" },
];

export const guildsCommands: WikiCommandSet = {
  system: "Guilds & Trade",
  href: "/wiki/guilds",
  commands: [
    { command: "/guild menu", description: "Opens your guild." },
    { command: "/guild list", description: "Lists guilds." },
    {
      command: "/guild create <name>",
      description: "Founds a guild inside your faction, with you as its leader.",
      notes: "Not for the faction leader, or if you already lead or belong to another guild.",
    },
    {
      command: "/guild invite <player>",
      description: "Invites a player to your guild.",
      notes: "Guild leader. Under Open Borders you can invite players from outside the faction.",
    },
    { command: "/guild join <name>", description: "Accepts a guild invite." },
    {
      command: "/guild leave",
      description: "Leaves your guild and puts you back in your faction's main guild.",
      notes: "A guild leader must delete the guild first. To leave the faction, use /faction leave.",
    },
    {
      command: "/guild decline <guild>",
      description: "Turns down a guild invite, or an offer to lead a guild.",
    },
    {
      command: "/guild kick <player>",
      description: "Removes a member, who goes back to your faction's main guild.",
      notes: "Guild leader.",
    },
    {
      command: "/guild appoint <guild> <character>",
      description: "Offers a guild whose leader has died to a living member of your faction.",
      notes: "Faction leader.",
    },
    { command: "/guild lead <guild>", description: "Accepts an offer to lead a guild." },
    { command: "/guild setleader <player>", description: "Hands the guild to another member.", notes: "Guild leader." },
    {
      command: "/guild delete <guild>",
      description: "Disbands your guild. Its members return to the faction's main guild.",
      notes:
        "Guild leader. Not with loans open, while bankrupt or while the guild has upkeep-only vehicles. If there is money in the bank, you get a warning first. Confirming loses that money.",
    },
    {
      command: "/guild setcapital [name]",
      description: "Makes the province you stand in the guild's capital, where its trade starts.",
      notes: "Guild leader, in your faction's land. Give a name if the province has no settlement yet.",
    },
    {
      command: "/guild setbank",
      description: "Makes the chunk you stand in the guild bank.",
      notes: "Guild leader. It must be in the guild's capital province.",
    },
    {
      command: "/guild deposit <amount>",
      description: "Pays money from your pouch into the guild bank.",
      notes: "At the guild bank.",
    },
    {
      command: "/guild withdraw <amount>",
      description: "Takes money from the guild bank into your pouch.",
      notes: "Guild leader, at the guild bank.",
    },
    {
      command: "/guild rename <name>",
      aliases: ["/guild setbanner", "/guild setcolour <R,G,B>"],
      description: "Renames the guild, or sets its banner from your hand or its colour.",
      notes: "Guild leader.",
    },
    {
      command: "/faction construct <fort|port|airport|train_station> <name>",
      description: "Starts building an installation in the province you stand in.",
      notes: "Faction leader. Starts at once, with no confirmation.",
    },
    {
      command: "/faction upgrade <installation>",
      description: "Starts building the next level of a train station.",
      notes: "Faction leader.",
    },
    {
      command: "/faction deconstruct [installation]",
      description: "Demolishes an installation, or cancels one being built.",
      notes: "Faction leader.",
    },
    {
      command: "/faction vehicle transfer <installation id|pool>",
      description: "Berths a vehicle at an installation, or gives it to the faction's vehicle pool.",
      notes: "Faction leader. The owner must be close by and accept.",
    },
    {
      command: "/faction vehicle transfer upkeep",
      description:
        "Run it, then right-click a vehicle owned by a member of the faction to make it an upkeep-only faction vehicle. The faction pays its upkeep, and it can't be used in battles.",
      notes: "Faction leader. Another owner's vehicle waits for that owner to be close by and accept.",
    },
    {
      command: "/faction vehicle upkeep [request|approve <id>|deny <id>|give <member>]",
      description:
        "With nothing after it, lists the faction's upkeep-only vehicles. request asks the leader to take your vehicle in, approve and deny answer a request, and give hands a vehicle to a member.",
      notes: "Approve, deny and give: faction leader. After request or give, right-click the vehicle.",
    },
    {
      command: "/guild vehicle transfer upkeep",
      description:
        "Run it, then right-click a guild member's vehicle to make it an upkeep-only guild vehicle, paid from the guild bank.",
      notes: "Guild leader. Another owner's vehicle waits for that owner to be close by and accept.",
    },
    {
      command: "/guild vehicle upkeep [request|approve <id>|deny <id>|give <member>]",
      description: "The same as /faction vehicle upkeep, for your guild's upkeep-only vehicles.",
      notes: "Approve, deny and give: guild leader. A member accepts a given vehicle with /faction accept.",
    },
    {
      command: "/guild vehicle disable",
      description: "Cancels a /guild vehicle command that is waiting for you to click a vehicle.",
    },
    {
      command: "/faction vehicle take",
      aliases: ["/faction vehicle give <player>"],
      description: "Takes a faction vehicle as your own, or gives it to a player.",
      notes: "Faction leader.",
    },
    {
      command: "/faction vehicle handover <player>",
      description: "Offers one of your own vehicles to another player.",
    },
    {
      command: "/faction vehicle maintenance pay [bank]",
      description: "Run it, then right-click an unpaid vehicle to pay one day of its upkeep.",
      notes: "Anyone can use bank to pay from their own bank. Without bank, faction leaders pay from their pouch.",
    },
    {
      command: "/faction vehicle disable",
      aliases: ["/faction vehicle cancel"],
      description:
        "Cancels a /faction vehicle command that is waiting for you to click a vehicle (transfer, take, give, handover or maintenance pay).",
    },
    {
      command: "/faction findvehicles <pool|personal|installation id>",
      description:
        "Lists vehicles and where they are: pool for the faction pool, personal for your own, or an installation id for the vehicles berthed there.",
      notes: "Anyone can use personal. Pool and installation ids: faction leader.",
    },
  ],
};

export const guildsSection: WikiSection = {
  nav: {
    href: "/wiki/guilds",
    label: "Guilds & Trade",
    category: "social",
    blurb: "Run a guild inside your faction, bank its money, build installations and pay vehicle upkeep.",
  },
  commands: guildsCommands,
};

// ---------- War & Mercenaries ----------

export type Regiment = { unit: string; upkeep: string; note: string };

/** Main's `regiments.yml`: upkeep is per slot per day. */
export const regiments: Regiment[] = [
  { unit: "Professional Army", upkeep: "6 d", note: "Attacks and defends." },
  {
    unit: "Field Artillery",
    upkeep: "6 d",
    note: "Each slot keeps one artillery piece in the faction's vehicle pool.",
  },
  { unit: "Militia", upkeep: "2 d", note: "Defends only." },
  { unit: "Levies", upkeep: "None", note: "Raised from your subjects." },
];

export const warCommands: WikiCommandSet = {
  system: "War & Mercenaries",
  href: "/wiki/war",
  commands: [
    { command: "/war list", description: "Shows the wars going on." },
    {
      command: "/war vote <war id>",
      description: "Opens the war's availability grid, where you mark the dates and start times you can fight.",
    },
    {
      command: "/war installations <war id>",
      description: "Opens the installation choices for the faction you lead in that war.",
      notes: "Faction leader.",
    },
    { command: "/war calls", description: "Lists your open calls to arms." },
    {
      command: "/war call accept <war id>",
      aliases: ["/war call decline <war id>"],
      description: "Answers a call to arms.",
      notes: "Faction leader. Declining costs your faction stability.",
    },
    { command: "/warband list", description: "Lists warbands, including your side's war warband." },
    {
      command: "/warband join <warband>",
      description: "Joins a warband. On a battle day, this is how you sign up to fight.",
      notes: "War warbands open at 20:00 on battle day.",
    },
    { command: "/warband leave", description: "Leaves your warband." },
    {
      command: "/raid join <raid>",
      description: "Joins a raid while it musters.",
      notes: "Attackers only, within 60 seconds, and not while you are in a warband.",
    },
    {
      command: "/warband retreat",
      description: "Retreats from the battle, which counts as a loss.",
      notes: "Warband leader, after the first 20 minutes.",
    },
    { command: "/warband create <name>", description: "Creates your own warband for staff-run battles." },
    {
      command: "/warband invite <player>",
      aliases: ["/warband kick <player>", "/warband setleader <player>", "/warband toggleopen"],
      description: "Manages your warband: invites, removals, leader and whether anyone can join.",
      notes: "Warband leader.",
    },
    { command: "/warband delete <warband>", description: "Disbands your warband.", notes: "Warband leader." },
    {
      command: "/battle list",
      aliases: ["/battle join <battle> <side>"],
      description: "Lists staff-run battles, or enters your warband into one.",
      notes: "Warband leader.",
    },
    { command: "/battle stats", description: "Opens your battle stats: your record, your battles and your wars." },
    {
      command: "/company found <name>",
      description: "Founds a mercenary company for your guild.",
      notes: "Guild leader with the Mercenary trait. Costs 100 d from the guild bank.",
    },
    {
      command: "/company invite <player>",
      aliases: ["/company kick <player>", "/company expand"],
      description: "Offers someone a place, dismisses a mercenary, or adds a place.",
      notes: "Company leader.",
    },
    {
      command: "/company accept",
      aliases: ["/company decline"],
      description: "Answers an offer to join a company.",
    },
    {
      command: "/company draft",
      description: "Gives you a contract book to fill in and sign.",
      notes: "Company leader.",
    },
    {
      command: "/company offer <faction>",
      description: "Sends the signed contract to a faction.",
      notes: "Company leader, holding the contract.",
    },
    { command: "/company contracts", description: "Shows your company's contracts." },
    { command: "/mercenaries", description: "Opens the mercenary market." },
    { command: "/mercenaries list", description: "Lists mercenary companies, best reputation first." },
    {
      command: "/mercenaries hire <company>",
      description:
        "Checks whether you can sign that company's contract where you are standing. Contracts are signed in the province of the company's guild capital.",
    },
  ],
};

export const warSection: WikiSection = {
  nav: {
    href: "/wiki/war",
    label: "War & Mercenaries",
    category: "social",
    blurb: "Declare war, fight scheduled battles and raids, keep regiments and hire or run a mercenary company.",
  },
  commands: warCommands,
};
