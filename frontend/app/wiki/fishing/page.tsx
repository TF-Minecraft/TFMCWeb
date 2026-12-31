import Link from "next/link";
import { PerkLink, SeeAlso, WikiItemLink, WikiPage, WikiSectionHeading } from "@/app/components/wiki";
import CraftingGrid from "@/app/components/wiki/CraftingGrid";
import { rodRecipes } from "../data/fishing";
import { perkPoints } from "../data/perks";
import { getRewardActivity, rewardLinks } from "../data/rewards";
import RewardGuide from "../drops/RewardGuide";

const body = "text-sm text-[var(--tfmc-mist)]";
const link = "text-[var(--tfmc-accent)] hover:underline";
const rewards = getRewardActivity("Fishing");
const gear = [
  { tier: "Iron", game: "Easy", stars: "1–2", durability: "500", uses: "250", wait: "×1.2" },
  { tier: "Steel", game: "Normal", stars: "2–3", durability: "1,000", uses: "500", wait: "×0.5" },
  { tier: "Abyssalite", game: "Hard", stars: "3–4", durability: "2,000", uses: "1,000", wait: "×0.25" },
];

export default function FishingPage() {
  return (
    <WikiPage
      lastModified="2026-12-31"
      title="Fishing"
      width="lg"
      intro="Your rod and the biome you fish in decide what you can catch."
    >
      <WikiSectionHeading id="catching">Catching something</WikiSectionHeading>
      <p className={body}>
        Right-click with your rod to cast into water, then right-click again when you get a bite. Some catches start a
        short game. Win it to keep the catch. If you lose, it gets away. Fishing earns XP for the{" "}
        <Link href="/wiki/professions" className={link}>
          Forager
        </Link>{" "}
        profession.
      </p>
      <WikiSectionHeading id="where">What you can catch</WikiSectionHeading>
      <p className={body}>
        Each type of ocean has its own fish and music discs. Rivers and beaches share the same catches. In inland ponds
        you can get local blocks, mob drops, ore fragments and pottery sherds. Follow the{" "}
        <Link href="/wiki/materials" className={link}>
          material
        </Link>{" "}
        links below to see where else to find them.
      </p>
      <RewardGuide activity={rewards} links={rewardLinks(rewards)}>
        <p>
          This is your chance each time you get a bite. For catches marked <strong>Game</strong>, you still have to win
          the game.
        </p>
        <p>
          A plain Minecraft fishing rod counts as an Iron Rod. A hook shortens the wait without changing what bites.
        </p>
      </RewardGuide>
      <WikiSectionHeading id="minigames">Fishing games</WikiSectionHeading>
      <ul className={`list-disc space-y-2 pl-5 ${body}`}>
        <li>
          <strong>Timed reeling.</strong> Right-click when the pointer reaches the target.
        </li>
        <li>
          <strong>Pointer.</strong> Hold Sneak to move the pointer up. Let go to let it fall. Keep it inside the target.
        </li>
        <li>
          <strong>Tension.</strong> Hold Sneak to pull the fish in. Let go when it struggles, before the tension bar
          fills.
        </li>
        <li>
          <strong>Dance.</strong> Follow the arrows in order. Left means left-click and right means right-click. Jump
          for up and Sneak for down.
        </li>
      </ul>
      <WikiSectionHeading id="tiers">Rods and hooks</WikiSectionHeading>
      <p className={body}>
        Better rods make the games harder, but the seafood you catch for{" "}
        <Link href="/wiki/cooking" className={link}>
          Cooking
        </Link>{" "}
        starts at a higher quality.
      </p>
      <details className={`my-3 ${body}`}>
        <summary className={`cursor-pointer ${link}`}>Which perk do I need?</summary>
        <p className="mt-2">
          You can make an Iron Rod at the{" "}
          <Link href="/wiki/stations/fishing-station" className={link}>
            Fishing Station
          </Link>{" "}
          without a perk. To craft a Steel Rod, an Abyssalite Rod or any hook there, buy <PerkLink name="Fisher" /> in{" "}
          <code>/profession</code>. It costs {perkPoints("Fisher")} from Forager.
        </p>
      </details>
      <div className={`grid gap-3 md:grid-cols-3 ${body}`}>
        {gear.map(({ tier, game, stars, durability, uses, wait }) => (
          <div key={tier} className="rounded-lg border border-[var(--tfmc-border)] p-3">
            <h3 className="font-semibold">
              <WikiItemLink name={tier + " Rod"} />
            </h3>
            <p>{durability} durability</p>
            <p>{game} games</p>
            <p>Seafood base quality {stars} stars</p>
            <p className="mt-3">
              <WikiItemLink name={tier + " Hook"} /> · {uses} uses
            </p>
            <p>Bite wait with both {wait}</p>
          </div>
        ))}
      </div>
      <p className={`mt-3 ${body}`}>
        A bite normally takes 5 to 30 seconds. Multiply that wait by the number shown for a matching rod and hook. The
        wait never drops below 2 seconds. Rods made at the station can’t be repaired.
      </p>
      <p className={`mt-3 ${body}`}>
        Any hook fits any rod. Pick up the hook in your inventory and right-click the rod to fit it. Right-click the rod
        again to take it off. The rod’s description shows how many uses the hook has left.
      </p>
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        {rodRecipes.map((recipe) => (
          <CraftingGrid key={recipe.key} recipe={recipe} />
        ))}
      </div>
      <SeeAlso hrefs={["/wiki/cooking", "/wiki/materials", "/wiki/stations"]} />
    </WikiPage>
  );
}
