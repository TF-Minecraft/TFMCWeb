import Link from "next/link";
import { CommandTable, DataTable, SeeAlso, WikiItemLink, WikiPage, WikiSectionHeading } from "@/app/components/wiki";
import { dungeonsCommands } from "../data/dungeons";

const code = "text-[var(--tfmc-accent)]";
const link = "text-[var(--tfmc-accent)] hover:underline";
const body = "text-sm text-[var(--tfmc-mist)]";
const list = `mt-3 list-disc space-y-2 pl-5 ${body}`;

export default function DungeonsPage() {
  return (
    <WikiPage
      lastModified="2027-01-04"
      title="Dungeons"
      intro="A dungeon is a chain of rooms full of enemies, with a boss at the end. Beat the boss and step into the vault behind it to win the run."
    >
      <WikiSectionHeading id="key">The Unknown Key</WikiSectionHeading>
      <p className={body}>
        Opening a gate costs one <strong>Unknown Key</strong> for your whole party.
      </p>
      <p className={`mt-3 ${body}`}>
        Look for keys in Arcane Caches with an{" "}
        <Link href="/wiki/arcane-trace-detector" className={link}>
          Arcane Trace Detector
        </Link>
        . They also come from{" "}
        <Link href="/wiki/gathering#treasure" className={link}>
          treasure at gathering spots
        </Link>
        , from{" "}
        <Link href="/wiki/infestations#loot" className={link}>
          infestation monsters
        </Link>{" "}
        and from winning a{" "}
        <Link href="/wiki/infestations#lure" className={link}>
          Lure
        </Link>
        .
      </p>

      <WikiSectionHeading id="entering">Choosing a gate</WikiSectionHeading>
      <p className={body}>
        Dungeons are entered through gates. Finding them is up to you. Each one leads to one size of dungeon:
      </p>
      <DataTable
        className="mt-4"
        columns={[{ header: "Size" }, { header: "Players" }, { header: "Shared lives" }]}
        rows={[
          ["Delve", "1 to 3", "3"],
          ["Dungeon", "3 to 5", "5"],
          ["Warband", "6 to 10", "8"],
        ]}
      />
      <p className={`mt-3 ${body}`}>
        Shared lives belong to the whole party. Bigger dungeons are longer and have a tougher boss. More players means
        more enemies, and tougher ones.
      </p>
      <p className={`mt-3 ${body}`}>
        Only the party leader can open the gate, by right-clicking it with the key in hand. Party members within 8
        blocks come along. You can do a Delve alone. The leader is asked for a party name for the leaderboards. If every
        dungeon is taken, your party waits in line and is told when one is free.
      </p>
      <p className={`mt-3 ${body}`}>
        You choose the difficulty at the gate. Above Normal, the leader must have won the one before it in that same
        dungeon. Dungeon gear is gear you win in dungeons, and it never leaves them.
      </p>
      <DataTable
        className="mt-4"
        columns={[{ header: "Difficulty" }, { header: "Made for" }, { header: "Weekly effects" }]}
        rows={[
          ["Normal", "This act's normal gear", "None"],
          ["Hard", "Rare dungeon gear", "1"],
          ["Nightmare", "Epic and Legendary dungeon gear", "2"],
          ["Mythic", "The best geared players", "2"],
        ]}
      />
      <p className={`mt-3 ${body}`}>
        Weekly effects make the enemies harder and change every Monday. The gate shows this week&apos;s. Each difficulty
        also has a par time. Reach the vault faster than that for a better vault.
      </p>

      <WikiSectionHeading id="ready">Getting ready</WikiSectionHeading>
      <p className={body}>You start in an entrance room with its doors shut. Click these in chat:</p>
      <ul className={list}>
        <li>
          <strong>[Locker]</strong>: your dungeon gear is kept here. Put on a loadout (a set of dungeon gear) or keep
          your own gear.
        </li>
        <li>
          <strong>[Supplies]</strong>: buy supplies and pack them in your pouch. They cost dungeon marks, which you earn
          in dungeons.
        </li>
        <li>
          <strong>[Ready]</strong>: the doors open when everyone is ready, or 2 minutes after the first player is.
        </li>
      </ul>
      <p className={`mt-3 ${body}`}>
        Nothing heals on its own in a dungeon. Golden apples and potions from outside don&apos;t work. Healers and
        lifesteal do. You can also pack these supplies:
      </p>
      <ul className={list}>
        <li>
          <strong>Health Potion</strong> and <strong>Mana Potion</strong> give you health and mana.
        </li>
        <li>
          <strong>Field Bandage</strong> heals you, but not during a fight.
        </li>
        <li>
          <strong>Smelling Salts</strong> bring back an ally who has dropped to zero health.
        </li>
        <li>
          <strong>Frost Draught</strong> stops the next effect that would slow or freeze you.
        </li>
      </ul>
      <p className={`mt-3 ${body}`}>
        Your pouch has 4 slots. You sometimes find more on the way, and leftovers go back to your locker.
      </p>

      <WikiSectionHeading id="inside">Inside</WikiSectionHeading>
      <p className={body}>
        The rooms are put together anew for every run. Once your party is in a fight room, the doors seal until all the
        enemies are dead. Players can&apos;t hurt each other.
      </p>
      <p className={`mt-3 ${body}`}>
        Some enemies lead a pack and have a special trait, which chat tells you about. When an enemy glows, the colour
        tells you what to do:
      </p>
      <ul className={list}>
        <li>
          <strong>Orange</strong>: dodge its attack.
        </li>
        <li>
          <strong>Red</strong>: get out of the area it is about to hit.
        </li>
        <li>
          <strong>Blue</strong>: break its spell by hitting it hard enough, or by stunning or silencing it.
        </li>
        <li>
          <strong>White</strong>: it is open and takes extra damage.
        </li>
      </ul>
      <p className={`mt-3 ${body}`}>
        Some rooms have a task. To light the cold braziers, right-click each one and stay beside it. Other rooms have
        you hold out for a time, or right-click rune stones in the order they light up.
      </p>
      <p className={`mt-3 ${body}`}>
        Side paths end in treasure rooms. Before the boss there is a rest room with a campfire. Crouch next to it for 3
        seconds, once per run, to get back all your health and mana on Normal or half on harder difficulties.
      </p>

      <WikiSectionHeading id="down">When you go down</WikiSectionHeading>
      <p className={body}>
        At zero health you are down, not dead. A dungeon can&apos;t kill your character or injure it.
      </p>
      <p className={`mt-3 ${body}`}>
        A party member can get you up by crouching beside you for 3 seconds. If you are the last one left, with every
        other party member out or offline, crouch for 5 seconds to get up yourself. That works once per fight.
      </p>
      <p className={`mt-3 ${body}`}>
        After 30 seconds down you bleed out, or after 10 if you are the last one left and have already got up by
        yourself in that fight. This uses a shared life and puts you back in the fight, or in the last safe room if the
        fight is over. With no lives left, you are out and can only watch. The run fails when no lives are left and
        nobody can get up any more.
      </p>

      <WikiSectionHeading id="finds">Keeping what you find</WikiSectionHeading>
      <p className={body}>
        What you find is carried at first. If you bleed out, or the run fails, you lose what you carry. Banked finds are
        safe when you bleed out. If you are online when someone in the party steps into the vault, everything you still
        carry or have banked comes home. If you are offline, only your banked finds do.
      </p>
      <ul className={list}>
        <li>
          <strong>Normal</strong>: finds are banked after every second fight you clear, in treasure rooms and at the
          rest room. If the run fails, you keep all that was banked.
        </li>
        <li>
          <strong>Hard</strong>: finds are banked only in treasure rooms and at the rest room. If the run fails, you can
          lose some or all of that.
        </li>
        <li>
          <strong>Nightmare</strong>: nothing is ever banked.
        </li>
        <li>
          <strong>Mythic</strong>: nothing is banked either, but marks and item chances are doubled. Bleeding out
          destroys the dungeon gear you wear. In the entrance room you can pay marks to insure one piece.
        </li>
      </ul>
      <p className={`mt-3 ${body}`}>
        Some treasure rooms have a way out. Right-click it to leave alone with part of your finds. On Nightmare and
        Mythic, that is the only way to bring something home without winning.
      </p>

      <WikiSectionHeading id="rewards">Rewards</WikiSectionHeading>
      <p className={body}>
        <strong>Dungeon gear</strong> is for your own class: weapons, armour and jewellery. It comes in Uncommon, Rare,
        Epic and Legendary, and it never breaks. Several pieces of one set give a bonus. Dungeon gems fit its sockets.
      </p>
      <p className={`mt-3 ${body}`}>
        <strong>Dungeon marks</strong> also buy the Rare or Epic item you want in the locker&apos;s{" "}
        <strong>Mark shop</strong>. There is a weekly limit on marks.
      </p>
      <p className={`mt-3 ${body}`}>
        <strong>Spoils</strong> are for your normal life outside. You can find some after each fight you clear. They are
        carried and banked like your other finds, and you get them once you are out. They are{" "}
        <WikiItemLink name="Ignitium" />, iron, denars and{" "}
        <Link href="/wiki/gem-infusion" className={link}>
          gemstone pouches
        </Link>
        , and now and then <WikiItemLink name="Tin" />,{" "}
        <WikiItemLink name="Abyssalite Fragment">Abyssalite Fragments</WikiItemLink> or{" "}
        <WikiItemLink name="Enchanted Dust" />.
      </p>
      <p className={`mt-3 ${body}`}>
        <strong>Trophies</strong> for your home come from bosses. Your first win over a boss on each difficulty gives a
        banner. On Hard and above, the vault can also unlock{" "}
        <Link href="/wiki/armour-shop" className={link}>
          Armour Shop
        </Link>{" "}
        looks for your own gear.
      </p>
      <p className={`mt-3 ${body}`}>
        Each week, only your first 3 runs of each dungeon can give gear, gems, trophies and looks. Later runs still pay
        marks and spoils.
      </p>

      <WikiSectionHeading id="leaving">Leaving</WikiSectionHeading>
      <p className={body}>
        You can leave at any time with <code className={code}>/tr dungeon leave</code>. Until someone steps into the
        vault, that counts as a failed run for you, even if the boss is already dead. On Mythic, leaving while you are
        down or in the middle of a fight also destroys the dungeon gear you wear.
      </p>
      <p className={`mt-3 ${body}`}>
        If you log out or lose connection, your place is held for 5 minutes. If it happens in the middle of a fight or
        while you are down, you lose what you carry, and on Mythic the dungeon gear you wear. While you are down it also
        uses a shared life.
      </p>
      <p className={`mt-3 ${body}`}>If the server restarts during a run, you get the key back.</p>

      <WikiSectionHeading id="commands">Commands</WikiSectionHeading>
      <CommandTable commands={dungeonsCommands.commands} />

      <SeeAlso hrefs={["/wiki/arcane-trace-detector", "/wiki/infestations", "/wiki/gathering"]} />
    </WikiPage>
  );
}
