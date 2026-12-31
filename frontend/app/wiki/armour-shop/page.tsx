import Link from "next/link";
import {
  DataTable,
  CommandTable,
  RankName,
  RankText,
  SeeAlso,
  WikiItemLink,
  WikiPage,
  WikiSectionHeading,
} from "@/app/components/wiki";
import ItemGallery from "@/app/components/wiki/ItemGallery";
import { armourShopCommands, customSkinRanks, skinScrolls } from "../data/armour-shop";

const link = "text-[var(--tfmc-accent)] hover:underline";
const body = "text-sm text-[var(--tfmc-mist)]";
const code = "text-[var(--tfmc-accent)]";

export default function ArmourShopPage() {
  return (
    <WikiPage
      lastModified="2026-12-23"
      title="Armour Shop"
      intro={
        <>The Armour Shop changes how your armour, weapons and tools look. A skin never changes an item&apos;s stats.</>
      }
    >
      <WikiSectionHeading id="applying" intro="Open the shop anywhere with /armourshop.">
        Applying a skin
      </WikiSectionHeading>
      <ol className={`mt-3 list-decimal space-y-2 pl-5 ${body}`}>
        <li>
          Run <code className={code}>/armourshop</code> and choose Armour or Items, then a category. Besides weapons,
          Items has categories for tools (hatchets, hoes, knives, pickaxes and shovels), instruments and books. Its
          Canes category has free looks for the Walking Cane, and a cane with one of them still works as a Blind
          character&apos;s cane (see{" "}
          <Link href="/wiki/injury-and-death#blind" className={link}>
            Getting around while Blind
          </Link>
          ).
        </li>
        <li>
          Armour skins are shown piece by piece: helmet, chestplate, leggings and boots. Each skin&apos;s tooltip shows
          the Skin Scroll it costs and the kind of item it fits, such as medium steel armour or swords.
        </li>
        <li>
          Click a piece. The shop skins the first item that fits. A paid skin uses up one scroll of that exact tier, and
          a free one costs nothing. It checks your hotbar first, then the rest of your inventory, then what you wear. If
          you carry an item you don&apos;t want skinned, move it out of the way first. A full armour set of paid skins
          takes 4 clicks and 4 scrolls.
        </li>
      </ol>
      <p className={`mt-3 ${body}`}>
        If you don&apos;t have the right scroll, or nothing you carry fits, nothing is used up. Armour you forged in{" "}
        <Link href="/wiki/advanced-crafting" className={link}>
          Advanced Crafting
        </Link>{" "}
        only takes skins made for its metal. Forged weapons take any skin of their type.
      </p>
      <p className={`mt-3 ${body}`}>
        To take a skin off, click <strong>Reset to Default</strong> in the first menu. It shows the skinned items you
        carry and wear. Click one to give it back its own look and name, for free. You don&apos;t get the scroll back.
      </p>

      <WikiSectionHeading id="scrolls" intro="Each skin costs one scroll of a set tier. Some skins are free.">
        Skin Scrolls
      </WikiSectionHeading>
      <ItemGallery centeredSelectors selectorColumns={2} widePreview items={skinScrolls} />
      <p className={`mt-4 ${body}`}>
        You earn scrolls from the higher weekly activity rewards and from{" "}
        <Link href="/wiki/trial-rooms" className={link}>
          Trial Room
        </Link>{" "}
        loot. <RankName rank="Noble" /> rank and above also get one a day for clicking that day&apos;s Voting card in{" "}
        <code className={code}>/activity</code>. A higher tier never stands in for a lower one.
      </p>

      <WikiSectionHeading
        id="custom-skins"
        intro={
          <>
            Supporters (<RankName rank="Noble" /> rank and above) can design their own skins on the website. Any player
            with a linked profile can test textures and 3D models first in the{" "}
            <Link href="/profile?tab=skins&skin=preview" className={link}>
              skin previewer
            </Link>{" "}
            without using a token.
          </>
        }
      >
        Your own skins
      </WikiSectionHeading>
      <ol className={`mt-3 list-decimal space-y-2 pl-5 ${body}`}>
        <li>
          Get a code with <code className={code}>/token create skin</code>, or start a new skin from the Skins tab of
          your website profile. Skins and drinks share one cooldown. It starts when you submit, and a denied skin gives
          it back. How long it lasts{" "}
          <Link href="/wiki/server-features#uploads" className={link}>
            depends on your rank
          </Link>
          .
        </li>
        <li>Upload your textures and name the skin. You can choose to rename the item to the skin&apos;s name.</li>
        <li>
          Once staff approve it, it appears after the next daily update in the shop&apos;s Player Armor or Player Items
          category. Only you can see it, and applying it costs no scroll. A vehicle skin goes on with{" "}
          <WikiItemLink name="Vehicle Paint" /> instead (see{" "}
          <Link href="/wiki/vehicles#skins" className={link}>
            Vehicles
          </Link>
          ).
        </li>
      </ol>
      <DataTable
        columns={[{ header: "Rank", nowrap: true }, { header: "What you can upload" }]}
        rows={customSkinRanks.map((r) => [
          <RankName key={r.rank} rank={r.rank} />,
          <RankText key="kinds" text={r.kinds} />,
        ])}
      />

      <WikiSectionHeading id="commands">Commands</WikiSectionHeading>
      <CommandTable commands={armourShopCommands.commands} />

      <SeeAlso hrefs={["/wiki/advanced-crafting", "/wiki/server-features", "/wiki/commands"]} />
    </WikiPage>
  );
}
