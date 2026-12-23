import Link from "next/link";
import {
  CommandTable,
  DataTable,
  SeeAlso,
  StationLink,
  WikiItemLink,
  WikiItemText,
  WikiPage,
  WikiSectionHeading,
} from "@/app/components/wiki";
import { keyCopies, locksCommands } from "../data/locks";

const link = "text-[var(--tfmc-accent)] hover:underline";
const body = "text-sm text-[var(--tfmc-mist)]";

const lockStates = [
  ["Private", "Only you."],
  ["Guild", "Everyone in your guild."],
  ["Faction", "Every guild in your faction."],
  ["Realm", "Every faction under the same overlord as yours, overlord and vassals alike."],
  ["Public", "Anyone. They can take things out and break it too."],
];

export default function LocksPage() {
  return (
    <WikiPage
      lastModified="2026-12-23"
      title="Locks & Keys"
      intro="Lock your doors with a key and choose who can open your chests. You must be playing a character for any of it."
    >
      <WikiSectionHeading id="doors">Locking a door</WikiSectionHeading>
      <p className={body}>
        Make an <WikiItemLink name="Iron Key" /> at the <StationLink name="Tool Station" /> from 2 Iron Ingots. A
        goldsmith can make a{" "}
        <Link href="/wiki/gem-infusion#goldsmithing" className={link}>
          Golden Key
        </Link>
        , which is harder to pick.
      </p>
      <ul className={`mt-3 list-disc space-y-2 pl-5 ${body}`}>
        <li>Hold the key, sneak and right-click a door, trapdoor or fence gate to lock it. Do it again to unlock.</li>
        <li>Iron doors and iron trapdoors are the only ones that can&apos;t be locked.</li>
        <li>
          A locked door only opens for its key or a copy, though anyone can close a locked door or gate. To break a
          locked door, or the block under it, you must hold the original key, a Copper Key copy or a Key Chain with one
          of them on it.
        </li>
        <li>
          A <WikiItemLink name="Key Chain" /> (Tool Station, 2 Iron Ingots) holds up to 5 keys and opens their doors. It
          can unlock a door too, but to lock one you need the key itself. Click a key onto the chain to add it, and
          right-click the chain in your inventory to take the last key off.
        </li>
      </ul>

      <WikiSectionHeading id="copies">Copying a key</WikiSectionHeading>
      <p className={body}>
        In your inventory, pick up one of the two items in the table and click it onto the other. No station is needed.
      </p>
      <div className="mt-4">
        <DataTable
          columns={[{ header: "Item", nowrap: true }, { header: "Combine with" }, { header: "You get" }]}
          rows={keyCopies.map((c) => [
            <WikiItemText key={`${c.pickUp}-pickup`} text={c.pickUp} />,
            <WikiItemText key={`${c.clickOnto}-target`} text={c.clickOnto} />,
            <WikiItemText key={`${c.result}-result`} text={c.result} />,
          ])}
          caption="You can make one paper copy of the same key every 4 hours."
        />
      </div>

      <WikiSectionHeading id="containers">Chests and displays</WikiSectionHeading>
      <p className={body}>
        Any chest, barrel or other container you place is yours, and so are armour stands, item frames,{" "}
        <WikiItemLink name="Artifact Display">artifact displays</WikiItemLink> and{" "}
        <WikiItemLink name="Pedestal">pedestals</WikiItemLink>. They start out <strong>Private</strong>. Sneak and
        left-click one to open a menu and choose who can use it:
      </p>
      <DataTable
        className="mt-4"
        columns={[{ header: "Setting", nowrap: true }, { header: "Who can use it" }]}
        rows={lockStates}
        minWidth="20rem"
      />
      <ul className={`mt-3 list-disc space-y-2 pl-5 ${body}`}>
        <li>
          Guild and faction mean your{" "}
          <Link href="/wiki/guilds#guilds" className={link}>
            guild
          </Link>{" "}
          and its faction. Your other characters count as strangers.
        </li>
        <li>
          A Guild container belongs to the guild, and a Faction or Realm container belongs to the faction. Everyone it
          is open to can break it or make a chest bigger, but only the guild or faction leader can change its setting.
          It stays with the group if you leave. If the group disbands, it goes back to its owner.
        </li>
        <li>Nobody can break a container they can&apos;t open, or join a chest onto it.</li>
        <li>A container nobody owns becomes yours when you open it, and it starts out Public.</li>
        <li>
          Hoppers move items between containers with the same owner, or between containers of the same guild or faction
          that have the same setting.
        </li>
        <li>
          If you don&apos;t log in for 28 days, your Private containers, displays and locked doors unlock. Playing any
          of your characters keeps them all locked. Containers that belong to a guild or faction stay as they are.
        </li>
        <li>Ender chests are not part of this. Everyone sees only their own.</li>
      </ul>

      <WikiSectionHeading id="thieves">Keeping thieves out</WikiSectionHeading>
      <p className={body}>
        A lock stops most people, but someone with a{" "}
        <Link href="/wiki/thievery" className={link}>
          lockpick
        </Link>{" "}
        can still get in:
      </p>
      <ul className={`mt-3 list-disc space-y-2 pl-5 ${body}`}>
        <li>
          Your locks can only be picked while you, or someone from the guild the lock belongs to, is online, and for a
          short while after.
        </li>
        <li>
          A thief who picks a Faction or Realm lock can carry off much more than from a Private or Guild lock. Realm
          locks are the easiest to rob.
        </li>
        <li>
          Thieves often leave{" "}
          <Link href="/wiki/characters#clues" className={link}>
            clues
          </Link>{" "}
          behind. You can wipe the clues at your own door or container with the command below, though you may want to
          read them first.
        </li>
      </ul>

      <WikiSectionHeading id="commands">Commands</WikiSectionHeading>
      <CommandTable commands={locksCommands.commands} showAliases={false} showNotes={false} />

      <SeeAlso hrefs={["/wiki/thievery", "/wiki/factions", "/wiki/stations"]} />
    </WikiPage>
  );
}
