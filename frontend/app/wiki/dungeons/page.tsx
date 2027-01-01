import Link from "next/link";
import {
  Callout,
  CommandTable,
  DataTable,
  SeeAlso,
  WikiItemLink,
  WikiPage,
  WikiSectionHeading,
} from "@/app/components/wiki";
import { dungeonsCommands } from "../data/dungeons";

const code = "text-[var(--tfmc-accent)]";
const link = "text-[var(--tfmc-accent)] hover:underline";
const body = "text-sm text-[var(--tfmc-mist)]";
const list = `mt-3 list-disc space-y-2 pl-5 ${body}`;
const steps = `mt-3 list-decimal space-y-2 pl-5 ${body}`;

export default function DungeonsPage() {
  return (
    <WikiPage
      lastModified="2027-01-01"
      title="Trial Rooms"
      intro="A Trial Room is a chain of rooms full of enemies, with a boss and a vault at the end. Beat the boss and step into the vault to win."
    >
      <WikiSectionHeading id="run">How a run works</WikiSectionHeading>
      <ol className={steps}>
        <li>
          Find an{" "}
          <a href="#key" className={link}>
            Unknown Key
          </a>
          .
        </li>
        <li>
          <a href="#party" className={link}>
            Form a party
          </a>
          , or go alone if the gate leads to a Delve.
        </li>
        <li>
          <a href="#entering" className={link}>
            Open a gate
          </a>{" "}
          with the key and choose a difficulty.
        </li>
        <li>
          <a href="#ready" className={link}>
            Get ready
          </a>{" "}
          in the entrance room: choose your gear and pack supplies.
        </li>
        <li>Fight through the rooms and beat the boss.</li>
        <li>Step into the vault. That wins the run, and what you found comes home with you.</li>
      </ol>
      <p className={`mt-3 ${body}`}>
        In game, chat and menus call a Trial Room a dungeon, and its commands start with{" "}
        <code className={code}>/tr dungeon</code>.
      </p>

      <WikiSectionHeading id="party">Form a party</WikiSectionHeading>
      <p className={body}>There are 3 sizes of Trial Room, and each gate leads to one of them:</p>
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
        The whole party uses the same lives. Bigger sizes are longer and have a tougher boss. The more players you
        bring, the more enemies there are, and they get tougher too.
      </p>
      <p className={`mt-3 ${body}`}>
        You don&apos;t need a party to do a Delve alone. To go with others, one of you makes a party and becomes its
        leader:
      </p>
      <DataTable
        className="mt-4"
        columns={[{ header: "Command" }, { header: "What it does" }]}
        rows={[
          ["/party create <name>", "Makes a party with you as its leader."],
          ["/party invite <player>", "Invites a player. The invite expires after 60 seconds."],
          ["/party join", "Accepts an invite."],
          ["/party info", "Shows who is in your party."],
          ["/party leave", "Leaves the party. If the leader leaves, the party ends."],
          ["/party kick <player>", "Removes a player from your party."],
        ].map(([command, what]) => [
          <code key={command} className={code}>
            {command}
          </code>,
          what,
        ])}
      />

      <WikiSectionHeading id="key">Find an Unknown Key</WikiSectionHeading>
      <p className={body}>
        Opening a gate uses up one <strong>Unknown Key</strong>, which covers the whole party. You can get keys from:
      </p>
      <ul className={list}>
        <li>
          Arcane Caches, which you find with an{" "}
          <Link href="/wiki/arcane-trace-detector" className={link}>
            Arcane Trace Detector
          </Link>
          .
        </li>
        <li>
          <Link href="/wiki/gathering#treasure" className={link}>
            Treasure
          </Link>{" "}
          at gathering spots.
        </li>
        <li>
          <Link href="/wiki/infestations#loot" className={link}>
            Infestation monsters
          </Link>
          .
        </li>
        <li>
          Winning a{" "}
          <Link href="/wiki/infestations#lure" className={link}>
            Lure
          </Link>
          .
        </li>
      </ul>

      <WikiSectionHeading id="entering">Open a gate</WikiSectionHeading>
      <p className={body}>Where the gates are is for you to find out. Once you have found one:</p>
      <ol className={steps}>
        <li>Gather your party at the gate. Only members within 8 blocks of it come along.</li>
        <li>The party leader right-clicks the gate with the Unknown Key in hand. Nobody else can open it.</li>
        <li>
          The leader names the party for the leaderboards with{" "}
          <code className={code}>/tr dungeon name &lt;name&gt;</code>, or clicks the last name in chat to use it again.
          Typing <code className={code}>cancel</code> steps back from the gate.
        </li>
        <li>The leader chooses a difficulty.</li>
      </ol>
      <DataTable
        className="mt-4"
        columns={[{ header: "Difficulty" }, { header: "Made for" }, { header: "Weekly effects" }]}
        rows={[
          ["Normal", "This act's normal gear", "None"],
          ["Hard", "Rare Trial Room gear", "1"],
          ["Nightmare", "Epic and Legendary Trial Room gear", "2"],
          ["Mythic", "The best geared players. The Trial Room gear you wear is at risk", "2"],
        ]}
      />
      <p className={`mt-3 ${body}`}>
        Everyone starts on Normal. To open a higher difficulty, the leader must have won the one below it in that same
        Trial Room.
      </p>
      <p className={`mt-3 ${body}`}>
        Weekly effects make the enemies harder. They change every Monday, and the gate shows the current ones. Each
        difficulty also has a par time. If you reach the vault within it, you get a better vault.
      </p>
      <p className={`mt-3 ${body}`}>
        When every Trial Room is in use, your party joins a queue. Chat tells you when one is free. The leader then has
        60 seconds to open the gate again, or the spot goes to the next party.
      </p>

      <WikiSectionHeading id="ready">Get ready</WikiSectionHeading>
      <p className={body}>You start in an entrance room with its doors shut. Click these in chat:</p>
      <ul className={list}>
        <li>
          <strong>[Locker]</strong> holds your Trial Room gear, your gems and the Mark shop. Put on a loadout (a saved
          set of Trial Room gear) or keep your own gear. You can only put on a loadout before the doors open.
        </li>
        <li>
          <strong>[Supplies]</strong> is where you buy supplies and pack them in your pouch, which has 4 slots. They
          cost Trial Room marks, which you earn in runs.
        </li>
        <li>
          <strong>[Ready]</strong> tells the party you are ready. The doors open when everyone is, or 2 minutes after
          the first player. If nobody clicks it, they open on their own after 10 minutes.
        </li>
      </ul>
      <Callout className="mt-4">
        Your own main-world gear is never lost in a Trial Room, even on Mythic, and you don&apos;t need insurance
        tickets. If you put on a Trial Room loadout, your own gear is kept safe and returned when the run ends. If you
        fight in your own gear, going down never drops it.
      </Callout>
      <p className={`mt-3 ${body}`}>
        Your health doesn&apos;t come back on its own during a run, and the Recovery skill is paused. Potions and other
        healing or mana items from outside don&apos;t work either. You heal with healers, lifesteal, the campfire before
        the boss and the supplies you pack:
      </p>
      <DataTable
        className="mt-4"
        columns={[{ header: "Supply", nowrap: true }, { header: "What it does" }]}
        rows={[
          ["Health Potion", "Gives you health."],
          ["Mana Potion", "Gives you mana."],
          ["Field Bandage", "Heals you outside a fight. Taking damage stops it."],
          ["Smelling Salts", "Gets a downed ally back up."],
          ["Frost Draught", "Blocks the next effect that would slow or freeze you."],
        ]}
      />
      <p className={`mt-3 ${body}`}>
        You are handed the supplies packed in your pouch when the doors open. Right-click one to use it. You may find
        more during the run, and any supplies you don&apos;t use go back to your locker when the run ends.
      </p>

      <WikiSectionHeading id="inside">Inside the rooms</WikiSectionHeading>
      <p className={body}>
        The layout is different every run. When your party enters a fight room, its doors close until all the enemies
        are dead. Players can&apos;t hurt each other.
      </p>
      <p className={`mt-3 ${body}`}>
        Some enemies lead a pack and have a special trait, which chat tells you about. When an enemy glows, its colour
        tells you what to do:
      </p>
      <DataTable
        className="mt-4"
        columns={[{ header: "Glow", nowrap: true }, { header: "What to do" }]}
        rows={[
          ["Orange", "Dodge its attack."],
          ["Red", "Get out of the area it is about to hit."],
          ["Blue", "Stop its spell with heavy damage, a stun or a silence."],
          ["White", "Attack it now. It is open and takes extra damage."],
        ]}
      />
      <p className={`mt-4 ${body}`}>Some rooms also give you a task:</p>
      <ul className={list}>
        <li>Light the cold braziers. Right-click each one and stay beside it until it burns.</li>
        <li>Hold out against the enemies for a set time.</li>
        <li>Watch the order in which rune stones light up, then right-click them in that order.</li>
      </ul>
      <p className={`mt-3 ${body}`}>
        Side paths end in treasure rooms. Just before the boss there is a rest room with a campfire. Crouch next to it
        for 3 seconds to get your health and mana back: all of it on Normal, half on the other difficulties. You can do
        this once per run.
      </p>

      <WikiSectionHeading id="down">When you go down</WikiSectionHeading>
      <p className={body}>
        At zero health you are downed, not dead. Your character can&apos;t die or get injured in a Trial Room.
      </p>
      <ul className={list}>
        <li>A party member can get you up by crouching beside you for 3 seconds.</li>
        <li>If everyone else is out or offline, crouch for 5 seconds to get yourself up. This works once per fight.</li>
        <li>
          If nobody gets you up within 30 seconds, you bleed out. When you are alone and have already got yourself up in
          that fight, it takes 10 seconds.
        </li>
      </ul>
      <p className={`mt-3 ${body}`}>
        Bleeding out uses one shared life. You come back in the fight, or in the last safe room if the fight is over.
        With no lives left you can only watch. The run fails when the lives are gone and nobody can get back up.
      </p>

      <WikiSectionHeading id="finds">Keep what you find</WikiSectionHeading>
      <p className={body}>You find 3 kinds of things in a Trial Room:</p>
      <ul className={list}>
        <li>
          <strong>Trial Room gear and gems</strong> go to your locker. You only use them in Trial Rooms, and they never
          enter your normal inventory.
        </li>
        <li>
          <strong>Trial Room marks</strong> are spent on supplies and in the locker&apos;s Mark shop.
        </li>
        <li>
          <strong>Spoils and trophies</strong> are yours to take home and use in the normal world.
        </li>
      </ul>
      <p className={`mt-3 ${body}`}>
        Everything you find is <strong>carried</strong> at first. You lose what you carry if you bleed out or the run
        fails. <strong>Banked</strong> finds are safe when you bleed out.{" "}
        <code className={code}>/tr dungeon finds</code> shows which is which.
      </p>
      <p className={`mt-3 ${body}`}>
        When anyone in the party steps into the vault, every member who is online keeps all they have carried and
        banked. A member who is offline keeps only what was banked.
      </p>
      <DataTable
        className="mt-4"
        columns={[{ header: "Difficulty" }, { header: "When finds are banked" }, { header: "If the run fails" }]}
        rows={[
          [
            "Normal",
            "After every second fight you clear, in treasure rooms and at the rest room",
            "You keep everything that was banked",
          ],
          ["Hard", "In treasure rooms and at the rest room", "You can lose some or all of what was banked"],
          ["Nightmare", "Never", "You lose everything you found"],
          ["Mythic", "Never", "You lose everything you found"],
        ]}
      />
      <p className={`mt-3 ${body}`}>
        Mythic has higher rewards, but bleeding out there destroys the Trial Room gear you are wearing. Your own
        main-world gear is never affected. In the entrance room you can pay Trial Room marks to insure one worn piece of
        Trial Room gear with <code className={code}>/tr dungeon insure</code> (no insurance tickets needed).
      </p>
      <p className={`mt-3 ${body}`}>
        Some treasure rooms have an early way out. Right-click it to leave alone with part of your finds. On Nightmare
        and Mythic this is the only way to bring something home without winning.
      </p>

      <WikiSectionHeading id="rewards">Rewards</WikiSectionHeading>
      <p className={body}>
        <strong>Trial Room gear</strong> is weapons, armour and jewellery for your own class. It comes in Uncommon,
        Rare, Epic and Legendary, and it never loses durability. Wearing several pieces of one set gives a bonus, and
        Trial Room gems fit its sockets.
      </p>
      <p className={`mt-3 ${body}`}>
        <strong>Trial Room marks</strong> let you buy the Rare or Epic piece you want in the locker&apos;s Mark shop.
        There is a weekly limit on marks.
      </p>
      <p className={`mt-3 ${body}`}>
        <strong>Spoils</strong> come from the fights you clear, and you get them once you are out. They are{" "}
        <WikiItemLink name="Ignitium" />, iron, denars and{" "}
        <Link href="/wiki/gem-infusion" className={link}>
          gemstone pouches
        </Link>
        . Now and then there is also <WikiItemLink name="Tin" />,{" "}
        <WikiItemLink name="Abyssalite Fragment">Abyssalite Fragments</WikiItemLink> or{" "}
        <WikiItemLink name="Enchanted Dust" />.
      </p>
      <p className={`mt-3 ${body}`}>
        <strong>Trophies</strong> come from bosses and go in your home. Your first win over a boss on each difficulty
        gives a banner. On Hard and above, the vault can also unlock{" "}
        <Link href="/wiki/armour-shop" className={link}>
          Armour Shop
        </Link>{" "}
        looks for your normal gear.
      </p>
      <p className={`mt-3 ${body}`}>
        Each week, only your first 3 runs of each Trial Room can give gear, gems, trophies and looks. After that you
        still get marks and spoils.
      </p>

      <WikiSectionHeading id="leaving">Leaving and losing connection</WikiSectionHeading>
      <p className={body}>
        <code className={code}>/tr dungeon leave</code> takes you out at any time, or out of the queue. If you leave
        before someone steps into the vault, the run counts as failed for you, even if the boss is already dead. On
        Mythic, leaving while you are downed or in the middle of a fight also destroys the Trial Room gear you are
        wearing.
      </p>
      <p className={`mt-3 ${body}`}>
        If you log out or lose connection, your place is held for 5 minutes. In the middle of a fight or while downed,
        disconnecting loses what you carry, and on Mythic the Trial Room gear you are wearing. Doing it while downed
        also uses a shared life.
      </p>
      <p className={`mt-3 ${body}`}>If the server restarts during a run, you get the key back.</p>
      <p className={`mt-3 ${body}`}>
        If your inventory is too full for your spoils and trophies, make room once you are outside and run{" "}
        <code className={code}>/tr dungeon claim</code>.
      </p>

      <WikiSectionHeading id="commands">Commands</WikiSectionHeading>
      <CommandTable commands={dungeonsCommands.commands} />

      <SeeAlso hrefs={["/wiki/arcane-trace-detector", "/wiki/infestations", "/wiki/gathering", "/wiki/classes"]} />
    </WikiPage>
  );
}
