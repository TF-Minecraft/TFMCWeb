import Link from "next/link";
import {
  DataTable,
  PerkLink,
  PerkTable,
  SeeAlso,
  StationLink,
  WikiItemLink,
  WikiPage,
  WikiSectionHeading,
} from "@/app/components/wiki";
import { getRewardActivity, rewardLinks } from "../data/rewards";
import RewardGuide from "../drops/RewardGuide";

const activity = getRewardActivity("Woodcutting");
const body = "text-sm text-[var(--tfmc-mist)]";
const link = "text-[var(--tfmc-accent)] hover:underline";

const perks = [
  "Axe Maker I",
  "Axe Maker II",
  "Tree Gatherer I",
  "Tree Gatherer II",
  "Tree Gatherer III",
  "Tree Gatherer IV",
  "Tree Crafter",
];

export default function WoodcuttingPage() {
  return (
    <WikiPage
      lastModified="2026-12-29"
      title="Woodcutting"
      width="lg"
      intro="Trees give more than logs here. They can drop Bark, coins, rare wood and even gemstones, and chopping them levels up your Herborist profession."
    >
      <WikiSectionHeading id="start">First steps</WikiSectionHeading>
      <ol className={`mt-3 list-decimal space-y-2 pl-5 ${body}`}>
        <li>Make a wooden or stone hatchet at a crafting table. It is the normal Minecraft axe under another name.</li>
        <li>
          Once you have 2 Iron Ingots, sneak and right-click the crafting table to open the{" "}
          <StationLink name="Tool Station" />, and make an <WikiItemLink name="Iron Hatchet" />. The normal crafting
          menu can&apos;t make iron tools.
        </li>
        <li>
          Chop trees that grew naturally. Each Herborist level you gain gives you 1 point to spend on perks in{" "}
          <code>/profession</code>.
        </li>
      </ol>

      <WikiSectionHeading id="hatchets">Hatchets</WikiSectionHeading>
      <p className={body}>
        A better hatchet chops faster, reaches a little further and lasts longer. Steel and abyssalite ones also come
        with Fortune, which raises the chance of every extra drop on this page.
      </p>
      <DataTable
        className="mt-4"
        columns={[
          { header: "Hatchet" },
          { header: "Made from" },
          { header: "Perk to make it" },
          { header: "Durability", align: "right" },
          { header: "Fortune", align: "center" },
        ]}
        rows={[
          [<WikiItemLink key="iron" name="Iron Hatchet" />, "2 Iron Ingots, 2 Sticks", "None", "600", "None"],
          [
            <WikiItemLink key="steel" name="Steel Hatchet" />,
            <span key="steel-cost">
              1 <WikiItemLink name="Steel Ingot" />, 2 Sticks
            </span>,
            <PerkLink key="perk" name="Axe Maker I" />,
            "1,200",
            "I",
          ],
          [
            <WikiItemLink key="abyssalite" name="Abyssalite Hatchet" />,
            <span key="abyssalite-cost">
              1 <WikiItemLink name="Abyssalite Ingot" />, 2 Sticks
            </span>,
            <PerkLink key="perk" name="Axe Maker II" />,
            "2,400",
            "II",
          ],
        ]}
      />
      <p className={`mt-3 ${body}`}>
        The perk is only for making the hatchet. Anyone can use one, so you can also buy it from another player. When it
        wears down, fix it with a{" "}
        <Link href="/wiki/advanced-crafting#repair" className={link}>
          Tool Repair Kit
        </Link>
        . An anvil won&apos;t work.
      </p>

      <WikiSectionHeading id="exp">Herborist EXP and coins</WikiSectionHeading>
      <ul className={`mt-3 list-disc space-y-2 pl-5 ${body}`}>
        <li>
          Logs and wood blocks of every tree give Herborist EXP, stripped ones too. The{" "}
          <Link href="/wiki/professions#profession-herborist" className={link}>
            full list
          </Link>{" "}
          is on the Professions &amp; Perks page.
        </li>
        <li>
          Trees sometimes drop{" "}
          <Link href="/wiki/economy#coins" className={link}>
            coins
          </Link>
          . Pale oak is the only one that never does.
        </li>
      </ul>

      <WikiSectionHeading id="perks">Useful perks</WikiSectionHeading>
      <p className={body}>
        These perks belong to the{" "}
        <Link href="/wiki/professions#perks" className={link}>
          Herborist
        </Link>{" "}
        profession. Each Tree Gatherer perk keeps what the ones before it gave you.
      </p>
      <PerkTable names={perks} />

      <WikiSectionHeading id="uses">What the drops are for</WikiSectionHeading>
      <ul className={`mt-3 list-disc space-y-2 pl-5 ${body}`}>
        <li>
          <WikiItemLink name="Bark" />: pressed with an ingot, it becomes the wood used in{" "}
          <Link href="/wiki/advanced-crafting" className={link}>
            forging
          </Link>
          .
        </li>
        <li>
          <WikiItemLink name="Wood Core" /> and <WikiItemLink name="Flower Core" />: with{" "}
          <PerkLink name="Tree Crafter" />, the <StationLink name="Forester Station" /> turns them into stacks of logs,
          plants, dyes and wool.
        </li>
        <li>
          <WikiItemLink name="Valewood" />, <WikiItemLink name="Runebark" />, <WikiItemLink name="Amberpine" />,{" "}
          <WikiItemLink name="Goldmaple" /> and <WikiItemLink name="Silk" />: used to carve furniture in{" "}
          <Link href="/wiki/woodworking" className={link}>
            Woodworking
          </Link>
          .
        </li>
        <li>
          Gemstones: infuse them with a stat, then put them in your gear. See{" "}
          <Link href="/wiki/gem-infusion" className={link}>
            Gem Infusion
          </Link>
          .
        </li>
      </ul>

      <WikiSectionHeading id="finds">What you can find</WikiSectionHeading>
      <p className={body}>
        Pick your Fortune level to see what can drop. Every tree gives the same, except that pale oak never drops coins.
        Some drops need a perk, and the list shows which one.
      </p>
      <RewardGuide activity={activity} links={rewardLinks(activity)}>
        <p>
          Trees count when they grew by themselves, also from a sapling you planted. Logs and wood that a player placed
          give no coins and none of these drops, and neither do stripped logs and Nether stems. Fortune II is the
          highest you can get for now.
        </p>
        <p>
          <PerkLink name="Tree Gatherer IV" /> replaces the basic Bark chance with a higher one.
        </p>
      </RewardGuide>
      <SeeAlso hrefs={["/wiki/drops", "/wiki/mining", "/wiki/woodworking", "/wiki/dowsing"]} />
    </WikiPage>
  );
}
