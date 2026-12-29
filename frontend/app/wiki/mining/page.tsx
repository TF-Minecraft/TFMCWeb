import Link from "next/link";
import { DataTable, SeeAlso, StationLink, WikiItemLink, WikiPage, WikiSectionHeading } from "@/app/components/wiki";
import { getRewardActivity, rewardLinks } from "../data/rewards";
import RewardGuide from "../drops/RewardGuide";

const activity = getRewardActivity("Mining");
const body = "text-sm text-[var(--tfmc-mist)]";
const link = "text-[var(--tfmc-accent)] hover:underline";

const perks = [
  ["Pickaxe Maker I", "1", "None", "You can make Steel Pickaxes."],
  ["Pickaxe Maker II", "2", "Pickaxe Maker I", "You can make Abyssalite Pickaxes."],
  ["Lucky Miner I", "2", "None", "Every ore except coal can drop rare materials."],
  ["Gemstone Miner I", "1", "None", "Every ore can drop basic gemstones."],
  ["Gemstone Miner II", "2", "Gemstone Miner I", "Adds polished gemstones."],
  ["Gemstone Miner III", "3", "Gemstone Miner II", "Adds radiant gemstones."],
  ["Gemstone Miner IV", "4", "Gemstone Miner III", "Adds mythical gemstones."],
  ["Gold Digger", "2", "Goldsmith (2 points)", "Gold ore drops goldsmithing gold far more often."],
];

export default function MiningPage() {
  return (
    <WikiPage
      lastModified="2026-12-29"
      title="Mining"
      width="lg"
      intro="Stone and ore give more here than in normal Minecraft. They can drop coins, rare materials and gemstones, and mining them levels up your Crafter profession."
    >
      <WikiSectionHeading id="start">First steps</WikiSectionHeading>
      <ol className={`mt-3 list-decimal space-y-2 pl-5 ${body}`}>
        <li>
          Make a wooden pickaxe at a crafting table, mine some stone with it and make a stone pickaxe, as in normal
          Minecraft. A wooden one can&apos;t mine iron.
        </li>
        <li>Mine some iron ore and smelt 2 Iron Ingots.</li>
        <li>
          Sneak and right-click a crafting table to open the <StationLink name="Tool Station" />, and make an{" "}
          <WikiItemLink name="Iron Pickaxe" />. The normal crafting menu can&apos;t make iron tools.
        </li>
        <li>
          Mine any ore you find. Each Crafter level gives you 1 point to spend on perks in <code>/profession</code>.
        </li>
      </ol>

      <WikiSectionHeading id="pickaxes">Pickaxes</WikiSectionHeading>
      <p className={body}>
        A better pickaxe digs faster, reaches a little further and lasts longer. Steel and abyssalite ones also come
        with Fortune, which raises the chance of every extra drop on this page.
      </p>
      <DataTable
        className="mt-4"
        columns={[
          { header: "Pickaxe" },
          { header: "Made from" },
          { header: "Perk to make it" },
          { header: "Durability", align: "right" },
          { header: "Fortune", align: "center" },
        ]}
        rows={[
          [<WikiItemLink key="iron" name="Iron Pickaxe" />, "2 Iron Ingots, 2 Sticks", "None", "600", "None"],
          [
            <WikiItemLink key="steel" name="Steel Pickaxe" />,
            <span key="steel-cost">
              1 <WikiItemLink name="Steel Ingot" />, 2 Sticks
            </span>,
            "Pickaxe Maker I",
            "1,200",
            "I",
          ],
          [
            <WikiItemLink key="abyssalite" name="Abyssalite Pickaxe" />,
            <span key="abyssalite-cost">
              1 <WikiItemLink name="Abyssalite Ingot" />, 2 Sticks
            </span>,
            "Pickaxe Maker II",
            "2,400",
            "II",
          ],
        ]}
      />
      <p className={`mt-3 ${body}`}>
        The perk is only for making the pickaxe. Anyone can use one, so you can also buy it from another player. When it
        wears down, fix it with a{" "}
        <Link href="/wiki/advanced-crafting#repair" className={link}>
          Tool Repair Kit
        </Link>
        . An anvil won&apos;t work.
      </p>

      <WikiSectionHeading id="exp">Crafter EXP and coins</WikiSectionHeading>
      <ul className={`mt-3 list-disc space-y-2 pl-5 ${body}`}>
        <li>
          Every ore gives Crafter EXP. Gold, lapis, diamond and emerald ore give the most. Stone, andesite, diorite,
          granite and deepslate give very little.
        </li>
        <li>
          Smelting gives Crafter EXP too. The{" "}
          <Link href="/wiki/classes#profession-crafter" className={link}>
            full list
          </Link>{" "}
          is on the Classes &amp; Professions page.
        </li>
        <li>
          Stone, andesite, diorite, granite, tuff and deepslate sometimes drop{" "}
          <Link href="/wiki/economy#coins" className={link}>
            coins
          </Link>
          . Stone you placed yourself doesn&apos;t, and ores never do.
        </li>
      </ul>

      <WikiSectionHeading id="perks">Useful perks</WikiSectionHeading>
      <p className={body}>
        These perks belong to the{" "}
        <Link href="/wiki/classes#professions" className={link}>
          Crafter
        </Link>{" "}
        profession.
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
          <WikiItemLink name="Stone Core" />: the <StationLink name="Block Station" /> turns it into stacks of stone
          blocks.
        </li>
        <li>
          <WikiItemLink name="Rough Gold" />, <WikiItemLink name="Moldable Gold" /> and{" "}
          <WikiItemLink name="Shiny Gold" />: a goldsmith makes{" "}
          <Link href="/wiki/gem-infusion" className={link}>
            jewellery
          </Link>{" "}
          from them.
        </li>
        <li>
          Gemstones: infuse them with a stat, then put them in your gear. See{" "}
          <Link href="/wiki/gem-infusion" className={link}>
            Gem Infusion
          </Link>
          .
        </li>
        <li>
          <WikiItemLink name="Ignitium" /> is needed for steel, <WikiItemLink name="Tin" /> for bronze, and{" "}
          <WikiItemLink name="Abyssalite Fragment" /> for abyssalite.
        </li>
        <li>
          <WikiItemLink name="Salt" /> goes into{" "}
          <Link href="/wiki/cooking" className={link}>
            cooking
          </Link>
          .
        </li>
      </ul>

      <WikiSectionHeading id="finds">What you can find</WikiSectionHeading>
      <p className={body}>
        Pick a block and your Fortune level to see what can drop. Some drops need a perk, and the list shows which one.
      </p>
      <RewardGuide activity={activity} links={rewardLinks(activity)}>
        <p>
          These drops come on top of what the block normally gives, and deepslate ores work the same as normal ones.
          Fortune II is the highest you can get for now. Gold Digger replaces the basic gold chances with better ones.
        </p>
      </RewardGuide>
      <SeeAlso hrefs={["/wiki/drops", "/wiki/woodcutting", "/wiki/gem-infusion", "/wiki/dowsing"]} />
    </WikiPage>
  );
}
