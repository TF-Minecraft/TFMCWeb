import type { WikiCommandSet, WikiSection } from "./types";

// ---------- Lobby RuleQuiz, TFMCCore /guide and Essentials /helpop ----------

export const gettingStartedCommands: WikiCommandSet = {
  system: "Getting Started",
  href: "/wiki/getting-started",
  commands: [
    {
      command: "/rulequiz",
      description: "Starts the rules quiz. Answer each question by typing in chat.",
      notes: "In the Lobby. You need to pass it to join the main server.",
    },
    {
      command: "/guide [topic or words]",
      description:
        "Lists this guide's topics in chat as links you can click, or sends you the link to one topic. Any other words search the guide.",
    },
    {
      command: "/helpop <message>",
      description: "Sends your message to the staff and helpers who are online.",
    },
  ],
};

export const gettingStartedSection: WikiSection = {
  nav: {
    href: "/wiki/getting-started",
    label: "Getting Started",
    category: "getting-started",
    blurb: "Join the server, pass the rules quiz, link Discord and create your first character.",
  },
  commands: gettingStartedCommands,
};
