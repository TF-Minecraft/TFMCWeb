import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // ProvinceSystem root so ../shared/skins constants resolve under turbopack.
  // Docker copies shared → /shared (see frontend/Dockerfile).
  turbopack: {
    root: path.resolve(__dirname, ".."),
  },
  devIndicators: false,
  // The app does not use next/image; disable the image optimizer endpoint
  // as defense in depth against Image Optimization API advisories.
  images: {
    unoptimized: true,
  },
  // Next 16.3's build-time check runs the project's own `tsc` CLI, which checks
  // every file included by tsconfig, including tests. Use tsconfig.build.json
  // to fully type-check shipped application code without requiring test files
  // to type-check for `next build`.
  typescript: {
    tsconfigPath: "tsconfig.build.json",
  },
  async redirects() {
    return [
      // Account became Profile's Linked accounts tab; Next carries the query (sign-in and link notices) across.
      { source: "/account", destination: "/profile?tab=accounts", permanent: false },
      // The character list lives on Profile's Characters tab.
      { source: "/character", destination: "/profile", permanent: false },
      // The in-game /token create drink message sends players to /drinks.
      { source: "/drinks", destination: "/profile?tab=drinks", permanent: false },
      // The Drink Builder guide became a section of the Brewing guide.
      { source: "/wiki/drink-builder", destination: "/wiki/brewing#custom-drinks", permanent: true },
      // Mage weapon parts are paid for at the Magic Station, not crafted as materials.
      {
        source:
          "/wiki/materials/:part((?:basic|petty|heavy)-magical-(?:handle|tome)|(?:iron|steel|abyssalite|mythril)-magical-core)",
        destination: "/wiki/stations/magic-station#recipes",
        permanent: false,
      },
      // Materials that no player can obtain any more.
      {
        source: "/wiki/materials/:gone(bloodmagic-essence|necromancy-essence|smokeless-powder|fossil)",
        destination: "/wiki/materials",
        permanent: false,
      },
      // Potions whose recipes are hidden for now, so they have no item page.
      {
        source: "/wiki/items/:potion((?:major|greater)-(?:health|mana)-potion)",
        destination: "/wiki/stations/alchemy-station#recipes",
        permanent: false,
      },
      // Staff tools that moved into the staff panel.
      { source: "/precedent", destination: "/admin/precedent", permanent: false },
      { source: "/inspect", destination: "/admin/codes", permanent: false },
      // Sitting and Armor Statues were merged into Roleplay Tools.
      // The Trial Rooms closed when the dungeons opened.
      { source: "/wiki/trial-rooms", destination: "/wiki/dungeons", permanent: false },
      { source: "/wiki/sitting", destination: "/wiki/roleplay-tools", permanent: true },
      { source: "/wiki/armor-statues", destination: "/wiki/roleplay-tools#armor-statues", permanent: true },
      // Market Blocks became a section of the money page.
      { source: "/wiki/market-blocks", destination: "/wiki/economy#market-blocks", permanent: false },
      // Crop Harvesting was merged into Farming.
      { source: "/wiki/harvesting", destination: "/wiki/farming#field-crops", permanent: true },
      // Games was renamed Card Games and moved to Society & Economy.
      { source: "/wiki/games", destination: "/wiki/card-games", permanent: true },
    ];
  },
};

export default nextConfig;
