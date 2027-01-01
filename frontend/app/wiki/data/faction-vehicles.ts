import type { WikiCommandSet, WikiSection } from "./types";

export const factionVehicleCommands: WikiCommandSet = {
  system: "Faction & Guild Vehicles",
  href: "/wiki/faction-vehicles",
  commands: [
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
      description: "Takes a faction vehicle as your own personal vehicle.",
      notes: "Faction leader.",
    },
    {
      command: "/faction vehicle give <player>",
      description: "Gives a faction vehicle to another player as their personal vehicle.",
      notes: "Faction leader. The player must be online and accept with /faction accept.",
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

export const factionVehiclesSection: WikiSection = {
  nav: {
    href: "/wiki/faction-vehicles",
    label: "Faction & Guild Vehicles",
    category: "vehicles",
    blurb: "Park vehicles at your faction's installations, and let a faction or guild pay a member's vehicle upkeep.",
  },
  commands: factionVehicleCommands,
};
