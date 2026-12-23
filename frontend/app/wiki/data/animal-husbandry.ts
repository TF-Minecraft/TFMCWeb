import type { WikiCommandSet, WikiSection } from "./types";

export const animalHusbandryCommands: WikiCommandSet = {
  system: "Animal Husbandry",
  href: "/wiki/animal-husbandry",
  commands: [
    {
      command: "/animals",
      aliases: ["/livestock"],
      description: "Lists the animals your current character owns or shares, and where each was last seen.",
      notes:
        "Shows each animal's name and kind, whether it is still growing, and whether it is happy, hungry or dirty, plus how many of your account's 15 animal places and your guild's places are used. Click the coordinates to copy them. If an animal shows no location, visit it once.",
    },
    { command: "/animals guild", description: "Lists the animals your guild shares." },
    {
      command: "/animals donate",
      description: "Gives your animal to your guild.",
      notes: "Its co-owners keep their access.",
    },
    {
      command: "/animals transfer <player>",
      description: "Gives your animal to another player.",
      notes: "They accept within 15 seconds with the command chat shows them. Co-owners keep their access.",
    },
    {
      command: "/animals assign <player>",
      description: "Gives a guild animal to a member as their own.",
      notes: "Guild leader. The member accepts within 15 seconds with the command chat shows them.",
    },
    { command: "/animals unshare <player>", description: "Takes a co-owner off your animal." },
    {
      command: "/animals release",
      description: "Gives up your animal, which leaves it unclaimed.",
      notes:
        "Take its co-owners off first. A horse, donkey, mule or camel stays where it is. Any other animal is gone the next time someone comes back to the area.",
    },
  ],
};

export const animalHusbandrySection: WikiSection = {
  nav: {
    href: "/wiki/animal-husbandry",
    label: "Animal Husbandry",
    category: "food",
    blurb: "Claim farm animals, care for them and breed them for better meat, milk and materials.",
  },
  commands: animalHusbandryCommands,
};
