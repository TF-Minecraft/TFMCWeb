import type { WikiCommandSet, WikiSection } from "./types";
export const activityCommands: WikiCommandSet = {
  system: "Activity & Rewards",
  href: "/wiki/activity",
  commands: [
    {
      command: "/activity",
      description: "Opens your daily tasks and weekly activity bar, where you also claim the rewards.",
    },
    {
      command: "/referral",
      aliases: ["/referrals"],
      description: "Opens the referral menu, where you name who invited you and claim referral rewards.",
    },
    {
      command: "/referral invitedby <name>",
      description: "Names the player who invited you. You confirm before it is saved, and it cannot be changed.",
      notes:
        "In the first 14 days of a referral season, anyone can do this. After that, only accounts in their first week on the server can.",
    },
    {
      command: "/vote",
      description: "Lists the sites where you can vote for the server.",
    },
  ],
};
export const activitySection: WikiSection = {
  nav: {
    href: "/wiki/activity",
    label: "Activity & Rewards",
    category: "getting-started",
    blurb: "Earn weekly rewards from daily tasks, catch up after a long break and name the player who invited you.",
  },
  commands: activityCommands,
};
