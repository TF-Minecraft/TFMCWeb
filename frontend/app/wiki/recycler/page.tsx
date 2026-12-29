import Link from "next/link";
import { DataTable, SeeAlso, StationLink, WikiPage, WikiSectionHeading } from "@/app/components/wiki";
import CraftingGrid from "@/app/components/wiki/CraftingGrid";
import { recyclingStationRecipe } from "../data/recycler";
import { getRewardActivity, itemsOf } from "../data/rewards";
import { chanceText } from "../drops/rewardUi";

const link = "text-[var(--tfmc-accent)] hover:underline";
const body = "text-sm text-[var(--tfmc-mist)]";

const returns = [
  [
    <Link key="ac" href="/wiki/advanced-crafting" className={link}>
      Forged weapons and armour
    </Link>,
    <span key="ac-returns">
      Up to half the materials. An alloy comes back as its base metal or wood and its crystals. Take socketed gems and
      runes out first with an{" "}
      <Link href="/wiki/gem-infusion#socketing" className={link}>
        Unsocket Tool
      </Link>
      , or recycling destroys them.
    </span>,
  ],
  [
    "Guns",
    <span key="gun-returns">
      Up to half the materials the gun was made from. Broken guns can&apos;t be recycled, and guns given by staff return
      nothing. Guns built before each part had its own material are taken apart automatically instead (see{" "}
      <Link href="/wiki/guns#old-guns" className={link}>
        Old guns
      </Link>
      ).
    </span>,
  ],
  [
    <Link key="magic" href="/wiki/mage-weapons" className={link}>
      Mage weapons
    </Link>,
    "Up to half the materials paid to craft it. Take any runes out first. Broken ones can't be recycled.",
  ],
  [
    <Link key="gold" href="/wiki/gem-infusion" className={link}>
      Gold jewellery
    </Link>,
    "Up to half the gold. The gem is not returned.",
  ],
  ["Spell runes", "2, 4, 6 or 8 Enchanted Dust (Minor to Ascendant)."],
  ["Armour runes", "4, 8, 12 or 16 Enchanted Dust (Minor to Ascendant)."],
  ["Artifacts", "Enchanted Dust by rarity: 4, 8, 12, 16 or 28 (Common to Legendary). Any stored aura is lost."],
  ["Spent husks", "Half an artifact's dust: 2, 4, 6, 8 or 14."],
  ["Unusable Scrap", "Each material in it has a chance to come back. The scrap is used up either way."],
];

// The table above already lists the fixed Enchanted Dust returns.
const scrap = getRewardActivity("Recycling")
  .rows.filter((row) => row.places.includes(0))
  .sort((a, b) => Number(a.chance) - Number(b.chance));

export default function RecyclerPage() {
  return (
    <WikiPage
      lastModified="2026-12-29"
      title="Recycling"
      intro={
        <>
          The <StationLink name="Recycling Station" /> breaks crafted gear back down into some of the materials that
          made it.
        </>
      }
    >
      <WikiSectionHeading id="loop">Recycling an item</WikiSectionHeading>
      <ol className={`mt-3 list-decimal space-y-2 pl-5 ${body}`}>
        <li>Right-click the station to open it.</li>
        <li>
          Click the item in your inventory to move it in. Click it again in the station to take it back. Items that
          can&apos;t be recycled, or that are unbreakable, are refused.
        </li>
        <li>The right side of the menu shows what you would get back.</li>
        <li>
          Click the confirm button in the top-left corner. The materials pop out of the station, and anyone nearby can
          grab them.
        </li>
      </ol>
      <p className={`mt-3 ${body}`}>
        Gear gives back at most half of what went into it, and less the more worn it is. Each material is rounded down,
        so a material that went in only once won&apos;t come back, and fully broken gear gives nothing. If nothing would
        come back, confirming tells you so and you keep the item. If you close the menu with an item still in it, you
        get the item back. With a full inventory, it waits for your character until you have room.
      </p>

      <WikiSectionHeading id="what-recycles">What you get back</WikiSectionHeading>
      <DataTable columns={[{ header: "Item" }, { header: "Returns" }]} rows={returns} />
      <p className={`mt-3 ${body}`}>Ordinary Minecraft items can&apos;t be recycled.</p>

      <WikiSectionHeading id="scrap">Chances from scrap</WikiSectionHeading>
      <p className={body}>
        Each material in Unusable Scrap gets its own try to come back. The higher the grade of a gemstone, the better
        its chance. Ingredients other than base metal, wood and gemstones don&apos;t come back.
      </p>
      <DataTable
        className="mt-4"
        minWidth="0"
        columns={[{ header: "Material in the scrap" }, { header: "Chance to come back", align: "right" }]}
        rows={scrap.map((row) => [
          <span key={row.item}>
            {row.item}
            {row.covers && <span className="block text-xs text-[var(--tfmc-mist)]">{itemsOf(row).join(", ")}</span>}
          </span>,
          chanceText(Number(row.chance)),
        ])}
      />

      <WikiSectionHeading id="building">Building the station</WikiSectionHeading>
      <p className={body}>Craft it at a crafting table and place it on the floor.</p>
      <div className="mt-4">
        <CraftingGrid recipe={recyclingStationRecipe} />
      </div>

      <SeeAlso hrefs={["/wiki/advanced-crafting", "/wiki/mage-weapons", "/wiki/materials", "/wiki/stations"]} />
    </WikiPage>
  );
}
