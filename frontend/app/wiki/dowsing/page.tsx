import Link from "next/link";

import { DataTable, SeeAlso, WikiPage, WikiSectionHeading } from "@/app/components/wiki";
import CraftingGrid from "@/app/components/wiki/CraftingGrid";
import StationModelViewer from "@/app/components/wiki/StationModelViewer";
import { generalNodeModel, generalNodeRecipe, nodeLevels, nodeTypes } from "../data/dowsing";
import { getRewardActivity, rewardLinks } from "../data/rewards";
import RewardGuide from "../drops/RewardGuide";

const body = "text-sm text-[var(--tfmc-mist)]";
const link = "text-[var(--tfmc-accent)] hover:underline";

const rewards = getRewardActivity("Resource Nodes");

export default function DowsingPage() {
  return (
    <WikiPage
      lastModified="2027-01-01"
      title="Resource Nodes"
      intro="A node is a guild's mine, farm, forestry or quarry. Your guild stocks it with tools and other fittings, and it keeps producing resources for as long as it stays active."
      width="lg"
    >
      <WikiSectionHeading id="node">The General Node</WikiSectionHeading>
      <p className={body}>
        Anyone can craft a General Node at a crafting table, but only a member of a{" "}
        <Link href="/wiki/guilds#guilds" className={link}>
          guild
        </Link>{" "}
        can set one up. A guild with 1 member is enough. Each guild can run 1 node, and each chunk can hold 1 node.
      </p>
      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <CraftingGrid recipe={generalNodeRecipe} />
        <StationModelViewer modelUrl={generalNodeModel.url} textureUrls={generalNodeModel.textures} />
      </div>

      <WikiSectionHeading id="setup">Setting up a node</WikiSectionHeading>
      <ol className={`mt-3 list-decimal space-y-2 pl-5 ${body}`}>
        <li>Place the node on the floor and right-click it to open its menu.</li>
        <li>
          Pick a node type, then choose a production focus and fittings (such as tool tier, a refinery, light or
          irrigation) inside the menu. Fittings are menu settings, not crafted tools you drop into the barrel.
        </li>
        <li>
          Put a barrel directly under the node and stock it with the materials your chosen focus and fittings ask for
          (the node&apos;s menu lists each item and daily amount, such as Cobblestone and Sticks for stone tools, Iron
          Ingots for iron tools, or Enchanted Dust for an Artifact Mine). Put a hopper directly above the node to
          collect what it produces. The node will not start without both.
        </li>
        <li>Activate the node. The guild bank must hold at least one day&apos;s upkeep.</li>
      </ol>
      <p className={`mt-3 ${body}`}>
        The node takes its fitting materials from the barrel when you activate it and again every 24 hours. If the
        barrel, hopper or materials are missing at that point, the node shuts off. Output goes into the hopper. Once the
        hopper is full, the rest drops on top of it, where it can be lost.
      </p>
      <p className={`mt-3 ${body}`}>
        A node keeps working when nobody is near it. Its chunk only loads briefly when the node drops output or draws
        materials from the barrel, so extra hoppers or sorting lines around it only run during those short windows.
      </p>
      <p className={`mt-3 ${body}`}>
        The node must be inactive before you change its type, focus or fittings, change its level, or delete it.
        Deactivating refunds the barrel materials taken since the last output, as long as the barrel and hopper are both
        still there.
      </p>

      <WikiSectionHeading id="types">Node types</WikiSectionHeading>
      <p className={body}>
        A cycle is the time the node takes to produce one batch. Its menu shows the time until the next output. The node
        takes materials from the barrel on a separate 24-hour timer. How long a cycle takes depends on your fittings and
        is listed under{" "}
        <a href="#output" className={link}>
          What a node produces
        </a>
        .
      </p>
      <DataTable
        className="mt-4"
        columns={[{ header: "Type" }, { header: "Production focus" }, { header: "Fittings" }]}
        rows={nodeTypes.map((type) => [type.name, type.focuses.join(", "), type.fittings.join(", ")])}
      />
      <p className={`mt-3 ${body}`}>
        The focus decides what the node produces. Fittings mostly change how long a cycle takes, and better fittings are
        faster. Only steel, abyssalite and mythril tools raise the yield (mythril tools are not available in Act 1),
        while stone and iron tools sometimes produce nothing. Some choices need another one first:
      </p>
      <ul className={`mt-3 list-disc space-y-1 pl-5 ${body}`}>
        <li>
          Gemstone and Artifact mines need diamond tools or better, and Rare Wood Forestry needs diamond axes or better.
        </li>
        <li>Fruit orchards and spice plantations need basic irrigation or better.</li>
        <li>Advanced Fertilizer needs steam-powered irrigation.</li>
        <li>
          Steam-powered irrigation needs iron hoes or better on a farm or plantation, and iron axes or better in a
          forestry.
        </li>
        <li>
          Arcane irrigation needs diamond hoes or better on a farm or plantation, and diamond axes or better in a
          forestry.
        </li>
      </ul>

      <WikiSectionHeading id="output">What a node produces</WikiSectionHeading>
      <p className={body}>
        Each cycle produces a fixed number of items, and each of those items is picked separately. Pick a production
        focus and your tools to see how many you get and what they can be. The node&apos;s menu shows the same for your
        own node, as <strong>Yield</strong> and <strong>Time</strong>.
      </p>
      <RewardGuide activity={rewards} links={rewardLinks(rewards)}>
        <p>
          The cycle times are for a node at 100%{" "}
          <Link href="#efficiency" className={link}>
            efficiency
          </Link>
          . At 50%, where every new node starts, a cycle takes 2.5 times as long. Levels and fittings make it shorter,
          but in Act 1 only steel and abyssalite tools make more items.
        </p>
        <p>
          The percentage is the chance for each single item in a cycle. With stone and iron tools some of the items come
          out as nothing, and the averages below already count that.
        </p>
        <p>An Artifact Mine always makes 1 artifact per cycle, whichever tools you use.</p>
      </RewardGuide>

      <WikiSectionHeading id="efficiency">Efficiency</WikiSectionHeading>
      <p className={body}>
        Efficiency, shown in the node&apos;s menu, changes the cycle length too: at 0% a cycle takes 4 times as long as
        at 100%. A new node starts at 50%. Each active guild member adds 0.1% an hour (1% an hour at most for the whole
        guild), capped at 25% per active member. A 1-member guild is therefore capped at 25% efficiency, 2 active
        members can hold a new node at 50%, and 4 active members can reach 100%. Changing the node type takes 40% off.
      </p>
      <p className={`mt-3 ${body}`}>
        A member whose player hasn&apos;t logged in for 4 weeks is{" "}
        <Link href="/wiki/factions#inactivity" className={link}>
          removed from the guild
        </Link>{" "}
        and no longer counts.
      </p>

      <WikiSectionHeading id="levels">Levels and upkeep</WikiSectionHeading>
      <p className={body}>
        Upgrades are paid in denars from the guild bank, and each level shortens the cycle and adds faction prestige.
        Downgrading refunds 80% of that level&apos;s cost. The figures below are the cost of reaching each level from
        the one before.
      </p>
      <ol className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {nodeLevels.map((row) => (
          <li
            key={row.level}
            className="rounded-md border border-[color-mix(in_srgb,var(--tfmc-cream)_12%,transparent)] bg-[color-mix(in_srgb,var(--tfmc-forest-deep)_55%,transparent)] px-3 py-2.5 text-center"
          >
            <p className="text-xs uppercase tracking-wide text-[var(--tfmc-mist)]">Level {row.level}</p>
            <p className="mt-1 text-base font-semibold tabular-nums text-[var(--tfmc-cream)]">
              {row.level === 1 ? "Starting level" : row.cost}
            </p>
          </li>
        ))}
      </ol>
      <p className={`mt-3 ${body}`}>
        An active node also costs upkeep, taken from the guild bank at the start of each new day. Upkeep is 4 denars a
        day per level, plus extra for the focus and fittings. If the guild bank cannot cover a day&apos;s upkeep, the
        node cannot run and shows <strong>Lacking upkeep</strong> until the bank is topped up.
      </p>

      <WikiSectionHeading id="manage">Transferring or deleting</WikiSectionHeading>
      <p className={body}>
        Only members of the owning guild can change a node. <strong>Transfer Node</strong> makes it claimable: the next
        guild leader who uses it takes it over, if their guild has no node yet. <strong>Delete Node</strong> cannot be
        undone. You get the node block back and any output it was holding, but its level and fittings are lost.
      </p>

      <SeeAlso hrefs={["/wiki/factions", "/wiki/economy", "/wiki/farming", "/wiki/woodworking"]} />
    </WikiPage>
  );
}
