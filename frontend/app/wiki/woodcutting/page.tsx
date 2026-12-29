import Link from "next/link";
import { DataTable, SeeAlso, StationLink, WikiItemLink, WikiPage, WikiSectionHeading } from "@/app/components/wiki";
import { getRewardActivity, rewardLinks } from "../data/rewards";
import RewardGuide from "../drops/RewardGuide";

const activity = getRewardActivity("Woodcutting");
const body = "text-sm text-[var(--tfmc-mist)]";
const link = "text-[var(--tfmc-accent)] hover:underline";

const perks = [
  ["Axe Maker I", "1", "None", "You can make Steel Hatchets."],
  ["Axe Maker II", "2", "Axe Maker I", "You can make Abyssalite Hatchets."],
  ["Tree Gatherer I", "1", "None", "Trees can drop Wood Cores and basic gemstones."],
  ["Tree Gatherer II", "2", "Tree Gatherer I", "Adds Flower Cores and polished gemstones."],
  ["Tree Gatherer III", "3", "Tree Gatherer II", "Adds rare carving woods, Silk and radiant gemstones."],
  ["Tree Gatherer IV", "4", "Tree Gatherer III", "Adds rare materials, mythical gemstones and more Bark."],
  ["Tree Crafter", "2", "None", "You can turn Wood Cores and Flower Cores into blocks and plants."],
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
          Chop trees that grew naturally. Each Herborist level gives you 1 point to spend on perks in{" "}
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
            "Axe Maker I",
            "1,200",
            "I",
          ],
          [
            <WikiItemLink key="abyssalite" name="Abyssalite Hatchet" />,
            <span key="abyssalite-cost">
              1 <WikiItemLink name="Abyssalite Ingot" />, 2 Sticks
            </span>,
            "Axe Maker II",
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
          Every log you chop gives Herborist EXP, whatever the tree. The{" "}
          <Link href="/wiki/classes#profession-herborist" className={link}>
            full list
          </Link>{" "}
          is on the Classes &amp; Professions page.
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
        <Link href="/wiki/classes#professions" className={link}>
          Herborist
        </Link>{" "}
        profession. Each Tree Gatherer perk keeps what the ones before it gave you.
      </p>
      <DataTable
        className="mt-4"
        columns={[
          { header: "Perk" },
          { header: "Points", align: "center" },
          { header: "Needs first" },
          { header: "What it does" },
        ]}
        rows={perks}
      />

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
          <WikiItemLink name="Wood Core" /> and <WikiItemLink name="Flower Core" />: with Tree Crafter, the{" "}
          <StationLink name="Forester Station" /> turns them into stacks of logs, plants, dyes and wool.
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
        Pick your Fortune level to see what can drop. Almost every tree gives the same. Some drops need a perk, and the
        list shows which one.
      </p>
      <RewardGuide activity={activity} links={rewardLinks(activity)}>
        <p>
          Naturally grown logs and wood count, but placed logs, stripped logs and Nether stems don’t. Fortune II is the
          highest you can get for now.
        </p>
      </RewardGuide>
      <SeeAlso hrefs={["/wiki/drops", "/wiki/mining", "/wiki/woodworking", "/wiki/dowsing"]} />
    </WikiPage>
  );
}
