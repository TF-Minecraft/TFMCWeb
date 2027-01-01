import Link from "next/link";
import {
  Callout,
  CommandTable,
  DataTable,
  RankName,
  SeeAlso,
  WikiItemLink,
  WikiPage,
  WikiSectionHeading,
} from "@/app/components/wiki";
import { charactersCommands } from "../data/characters";

const code = "text-[var(--tfmc-accent)]";
const link = "text-[var(--tfmc-accent)] hover:underline";
const body = "text-sm text-[var(--tfmc-mist)]";

export default function CharactersPage() {
  return (
    <WikiPage
      lastModified="2027-01-01"
      title="Characters"
      intro={
        <>
          Everything you do on the server, you do as a character. Your character is the one who speaks in chat, gets
          injured and can die for good (see{" "}
          <Link href="/wiki/injury-and-death" className={link}>
            Injury &amp; Death
          </Link>
          ).
        </>
      }
    >
      <Callout variant="warning">
        Until you pick a character on the selection screen, you cannot chat or use commands. The only ones that work
        there are <code className={code}>/linkdiscord</code> and <code className={code}>/rpcharacter menu</code>, which
        reopens the screen.
      </Callout>

      <WikiSectionHeading id="selection">Choosing a character</WikiSectionHeading>
      <p className={body}>
        Each time you join, you arrive at the character selection screen. It shows your living characters one at a time:
        use the arrows to look through them, then click <strong>Play</strong> to enter the world where that character
        left off. Each character keeps its own inventory, ender chest, position, health and experience levels.
        Profession levels are shared between them (see{" "}
        <Link href="/wiki/professions" className={link}>
          Professions
        </Link>
        ). You must link your Discord account before you can play (see{" "}
        <Link href="/wiki/getting-started" className={link}>
          Getting Started
        </Link>
        ).
      </p>
      <p className={`mt-3 ${body}`}>
        The same screen lets you create a <strong>New character</strong>, read a character&apos;s background and clues,
        and visit <strong>Memorials</strong> for characters who have died or gone missing.{" "}
        <strong>End character</strong> kills a character for good and cannot be undone.
      </p>
      <p className={`mt-3 ${body}`}>
        To get back to the selection screen while playing, run <code className={code}>/rpcharacter menu</code> and stand
        still for 5 seconds. This does not work while you are dead, falling, riding, duelling or in a fight.
      </p>
      <p className={`mt-3 ${body}`}>
        Switching to a different character has a cooldown that depends on your{" "}
        <a href="#rank-benefits" className={link}>
          rank
        </a>
        . It counts from the last time you switched, and it also applies to creating a new character while you have a
        living one. You can always go back to the character you were last playing. When playing a character would start
        the cooldown, the selection screen asks you to confirm first.
      </p>
      <p className={`mt-3 ${body}`}>
        You cannot switch at all during an{" "}
        <Link href="/wiki/injury-and-death#losing-a-fight" className={link}>
          evil RP session
        </Link>
        , which follows a theft or robbery, or while a player who knocked you out is still deciding your fate.
      </p>

      <WikiSectionHeading id="creating" intro="The creator takes a while, so set aside some time.">
        Creating a character
      </WikiSectionHeading>
      <p className={body}>
        On the selection screen, choose <strong>New character</strong>, then <strong>Create character</strong>. You need
        a free slot for a living character. The creator is a series of screens with <strong>Next</strong> and{" "}
        <strong>Back</strong> buttons. <strong>Cancel creation</strong> asks whether you want to{" "}
        <strong>Keep creating</strong> or <strong>Discard draft</strong>.
      </p>
      <ol className={`mt-3 list-decimal space-y-1 pl-5 ${body}`}>
        <li>
          On your first character only, say whether you are 18 or older in real life. This decides whether you can join
          age-restricted roleplay.
        </li>
        <li>
          Type your character&apos;s real name, 3 to 24 characters with no colour codes. It stays hidden from other
          players until you share it in roleplay. <RankName rank="Noble" /> rank and above can colour the name here with{" "}
          <strong>Preview name</strong> and <strong>Edit colours</strong>.
        </li>
        <li>
          Choose an alias. This is the name other players see in place of your real name in the TAB list, in chat, on
          your character card and in <code className={code}>/faction list</code>.
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>
              Type a nickname or title, or type <code className={code}>same</code> to show your real name. Typing your
              real name again counts as <code className={code}>same</code>, and you can&apos;t leave it empty.
            </li>
            <li>
              An alias is 3 to 24 characters. It can use letters, spaces, full stops, commas, hyphens, apostrophes and á
              é í ó ú, but no digits or colour codes.
            </li>
          </ul>
        </li>
        <li>
          Choose a{" "}
          <Link href="/wiki/classes" className={link}>
            class
          </Link>{" "}
          and a race: Human, Elf, Orc, Goblin, Dwarf, Dryad or Oseni. Every race starts with the same attributes; your
          race sets your maximum age and your automatic race clue.
        </li>
        <li>
          Set your character&apos;s age. Characters must be at least 18, up to your race&apos;s age cap (90 for Orc and
          Goblin, 110 for Human, 160 for Dwarf and Oseni, 210 for Elf and Dryad).
        </li>
        <li>
          Pick background traits: homeland, cataclysm, reclamation, motivation, gift (pick 2), virtue, combat, physical
          (pick 1 to 3) and celestial. Except for homeland, these traits add attribute points, and cataclysm,
          reclamation, motivation and physical traits also add profession EXP bonuses. The creator shows each
          trait&apos;s bonuses as you pick.
        </li>
        <li>
          Spend all 12{" "}
          <Link href="/wiki/classes#attributes" className={link}>
            attribute
          </Link>{" "}
          points. Every race starts with 4 in each attribute before your background traits are added. Each point you add
          to an attribute costs double the one before: 1, then 2, then 4. The <strong>Reset</strong> and{" "}
          <strong>Balanced</strong> buttons help.
        </li>
        <li>
          Pick 3 to 5 personality traits. A callous, cynical, deceitful, greedy or spiteful personality can also take up
          to 2{" "}
          <Link href="/wiki/thievery#archetypes" className={link}>
            evil archetypes
          </Link>{" "}
          once your account is at least 24 hours old.
        </li>
        <li>
          If you want, add backstory injuries (as many as you like) and 1{" "}
          <Link href="/wiki/injury-and-death#prosthetics" className={link}>
            prosthetic
          </Link>
          .
        </li>
        <li>
          Write a description of 32 to 256 characters: how your character looks, sounds and comes across. You can also
          set <strong>Gender (optional)</strong> on this screen.
        </li>
        <li>
          Write your{" "}
          <a href="#clues" className={link}>
            clues
          </a>
          : at least 2, or 4 for an evil character, each 12 to 48 characters long.
        </li>
        <li>
          Check the review screen. Every step has an <strong>[Edit]</strong> link, and the alias reads &quot;Same as the
          real name&quot; if you set none. Confirm with <strong>Create character</strong>.
        </li>
      </ol>
      <p className={`mt-3 ${body}`}>
        If you close the creator partway, <code className={code}>/rpcharacter menu</code> reopens it.
      </p>
      <p className={`mt-3 ${body}`}>
        You can also create characters on the website with the same steps. Run{" "}
        <code className={code}>/token create profile</code> in game, sign in on your{" "}
        <Link href="/profile" className={link}>
          profile
        </Link>{" "}
        and choose <strong>New character</strong>. There you can also leave the alias blank to use your real name.
      </p>

      <WikiSectionHeading id="starter-kit">Starter kit</WikiSectionHeading>
      <p className={body}>
        Once you are playing, <code className={code}>/rpcharacter kit starter</code> gives you an{" "}
        <WikiItemLink name="Iron Hunting Knife" />, 32{" "}
        <Link href="/wiki/economy#coins" className={link}>
          Gold Denars
        </Link>
        , 32 dry rations, a writable book, a bundle and a brown bed. Each character can claim it once, and you must wait
        48 hours between claims on different characters.
      </p>
      <p className={`mt-3 ${body}`}>
        On your website profile you can give the kit&apos;s knife and book your own look. If you do, you can&apos;t
        claim the kit until staff approve the look and it reaches the resource pack, which takes up to a day after
        approval.
      </p>

      <WikiSectionHeading id="editing">Changing your choices</WikiSectionHeading>
      <p className={body}>
        <code className={code}>/rpcharacter edit</code> reopens your choices and shows how long you have before each one
        locks.
      </p>
      <ul className={`mt-2 list-disc space-y-1 pl-5 ${body}`}>
        <li>Race, backstory injuries and prosthetic lock after 24 hours.</li>
        <li>
          Class, age, background traits and attributes lock after 5 days. After that you can still change class for a
          fee (see{" "}
          <Link href="/wiki/classes" className={link}>
            Classes
          </Link>
          ).
        </li>
        <li>Personality and evil archetypes never lock.</li>
      </ul>

      <WikiSectionHeading id="persona">Customising your character</WikiSectionHeading>
      <p className={body}>
        While playing, you can change your character&apos;s alias, gender, description, birthday and name colour with
        the <code className={code}>/rpcharacter</code>{" "}
        <a href="#commands" className={link}>
          commands
        </a>{" "}
        below.
      </p>
      <p className={`mt-3 ${body}`}>
        The alias isn&apos;t in the <code className={code}>/rpcharacter edit</code> menu. Change it with{" "}
        <code className={code}>/rpcharacter alias &lt;name&gt;</code> or remove it with{" "}
        <code className={code}>/rpcharacter alias clear</code>. You must wait 10 seconds between changes.
      </p>
      <p className={`mt-3 ${body}`}>
        <RankName rank="Noble" /> rank and above can use colour codes in their description. Colour codes in chat are for{" "}
        <RankName rank="Ascended" /> and <RankName rank="Legacy" />.
      </p>

      <WikiSectionHeading id="skins">Skins</WikiSectionHeading>
      <p className={body}>
        Skins are optional. Upload them on the website under your character&apos;s Wardrobe, then swap between them in
        game with <code className={code}>/rpcharacter wardrobe</code>. How many each character can wear depends on your{" "}
        <a href="#rank-benefits" className={link}>
          rank
        </a>
        .
      </p>
      <p className={`mt-3 ${body}`}>
        Each skin can carry its own description, which others read while you wear it. Shift-click the skin in{" "}
        <code className={code}>/rpcharacter wardrobe</code> and type it in chat, or fill in{" "}
        <strong>Description while worn</strong> on the website. The base skin uses your character description.
      </p>

      <WikiSectionHeading id="looking-at-someone">Reading a character card</WikiSectionHeading>
      <p className={body}>
        Sneak and right-click another player with an empty hand to see their character card. It shows their alias, or
        their real name if they set no alias, then their gender, age, birthday, race and description.{" "}
        <code className={code}>/rpcharacter profile &lt;player&gt;</code> shows the same card.
      </p>
      <p className={`mt-3 ${body}`}>
        A player wearing a mask hides their identity. In-character chat shows them as <strong>Masked</strong> instead of
        their alias, and their card cannot be read in either of these ways. <code className={code}>/tfmc masks</code>{" "}
        gives you one (see{" "}
        <Link href="/wiki/roleplay-tools#masks" className={link}>
          Roleplay Tools
        </Link>
        ).
      </p>
      <p className={`mt-3 ${body}`}>
        <code className={code}>/players</code>, or <strong>Who&apos;s online</strong> in Minecraft&apos;s Quick Actions
        menu (press the G key), lists everyone online. Hover a name to see the account, rank and ping, and click it to
        open their character card. The list is out of character, so masks do not hide cards there. The Quick Actions
        menu also has a <strong>Playtime leaderboard</strong>.
      </p>

      <WikiSectionHeading id="clues">Clues</WikiSectionHeading>
      <p className={body}>
        The clues you write describe your character: visual features, smells, home, habits. Every character also has an
        automatic clue that gives away their race. Low-effort or false clues can be punished.
      </p>
      <p className={`mt-3 ${body}`}>
        <code className={code}>/rpcharacter clues</code> opens your list. Click <strong>Add Clue</strong> to type a new
        one in chat, up to 10 in all, or click a clue to remove it. If you drop below the minimum (2, or 4 for an evil
        character), you are frozen until you add more.
      </p>
      <p className={`mt-3 ${body}`}>Clues end up in the world in 2 ways:</p>
      <ul className={`mt-2 list-disc space-y-2 pl-5 ${body}`}>
        <li>
          A thief can drop one of their clues at a door, display or chest they pick or rob (see{" "}
          <Link href="/wiki/thievery#clues" className={link}>
            Thievery
          </Link>
          ).
        </li>
        <li>
          You can place one yourself. Run <code className={code}>/rpcharacter placeclue &lt;clue&gt;</code> with a clue
          of 12 to 48 characters, then right-click the block where you want it within 30 seconds. It is anonymous.{" "}
          <code className={code}>/rpcharacter removeclue</code> removes the clues you placed within 10 blocks of you.
        </li>
      </ul>
      <p className={`mt-3 ${body}`}>
        Characters within a few blocks of a clue can notice it over time, and Wisdom and Intelligence help. All clues
        fade. An old clue is harder to read than a fresh one, and each disappears within 2 days.
      </p>

      <WikiSectionHeading id="chat">Chat channels</WikiSectionHeading>
      <p className={body}>
        Anything you type without a command goes to your <strong>default channel</strong>, which starts as in-character
        speech, your character talking (<code className={code}>rp</code>). Change it with{" "}
        <code className={code}>/channel &lt;id&gt;</code>, or run <code className={code}>/channel</code> alone to see
        your current one. <code className={code}>/channeltoggle &lt;id&gt;</code> hides or shows an out-of-character
        (OOC) channel, where you talk as yourself, in your own chat.
      </p>
      <div className="mt-4">
        <DataTable
          columns={[
            { header: "Channel", nowrap: true },
            { header: "ID", nowrap: true },
            { header: "Command" },
            { header: "Who hears it" },
            { header: "What it's for" },
          ]}
          rows={[
            ["In-character speech", "rp", "/rp", "Within 15 blocks", "Normal talking as your character"],
            ["Shout", "shout", "/shout", "Within 24 blocks", "A raised voice"],
            ["Yell", "yell", "/yell (/y)", "Within 48 blocks", "Your loudest shout, in bold red"],
            ["Whisper", "whisper", "/whisper (/wh)", "Within 2 blocks", "Quiet words for someone right beside you"],
            ["Action", "action", "/me", "Within 20 blocks", "Emotes and actions, shown as narration"],
            ["Scene", "scene", "/scene", "Within 20 blocks", "Describing the scene, with no speech bubble"],
            ["Local OOC", "looc", "/looc", "Within 20 blocks", "Out-of-character talk with people nearby"],
            ["Global OOC", "ooc", "/ooc", "Everyone online", "Server-wide out-of-character chat"],
            ["Guild OOC", "gooc", "/gooc", "Your guild", "Out-of-character talk with your guild"],
            ["Faction OOC", "fooc", "/fooc", "Your faction", "Out-of-character talk with your faction"],
            ["Realm OOC", "rooc", "/rooc", "Your whole realm", "Includes your overlord and subject factions"],
            [
              "Party OOC",
              "pooc",
              "/pooc",
              "Your RP party",
              "Out-of-character talk with the party you made with /party",
            ],
          ]}
        />
      </div>
      <p className={`mt-3 ${body}`}>
        <code className={code}>/channel &lt;id&gt;</code> accepts <code className={code}>rp</code>,{" "}
        <code className={code}>ooc</code>, <code className={code}>looc</code>, <code className={code}>whisper</code>,{" "}
        <code className={code}>shout</code>, <code className={code}>yell</code> and <code className={code}>action</code>
        . <code className={code}>/channeltoggle &lt;id&gt;</code> accepts <code className={code}>looc</code>,{" "}
        <code className={code}>ooc</code>, <code className={code}>gooc</code>, <code className={code}>fooc</code> and{" "}
        <code className={code}>pooc</code>.
      </p>
      <Callout className="mt-4">
        Walls and distance affect in-character speech. A speaker who is partly blocked or near the edge of range comes
        through with cut-off words. If you can barely hear them, their name shows as <code className={code}>???</code>,
        and at the very edge you only get <em>*muffled voices*</em>. Glass and leaves block very little sound, obsidian
        a lot. A listener with more Charisma makes out more of a muffled speaker&apos;s words.
      </Callout>

      <WikiSectionHeading id="parties">Parties</WikiSectionHeading>
      <p className={body}>
        Use <code className={code}>/party</code> (a shortcut for <code className={code}>/rpcharacter party</code>) to
        group up with other players for <code className={code}>/pooc</code> party chat and{" "}
        <Link href="/wiki/dungeons#party" className={link}>
          Trial Rooms
        </Link>
        . Run <code className={code}>/party create &lt;name&gt;</code> to start one, then{" "}
        <code className={code}>/party invite &lt;player&gt;</code>. Invites expire after 60 seconds, and the invited
        player accepts with <code className={code}>/party join</code>.
      </p>
      <p className={`mt-3 ${body}`}>
        <code className={code}>/party info</code> lists your party members,{" "}
        <code className={code}>/party kick &lt;player&gt;</code> removes someone and{" "}
        <code className={code}>/party leave</code> leaves. Members stay in the party when they log out, and the party
        ends when its leader leaves.
      </p>

      <WikiSectionHeading id="rolling">Rolling dice</WikiSectionHeading>
      <p className={body}>
        <code className={code}>/roll</code> rolls from 1 to 200. <code className={code}>/roll &lt;max&gt;</code> rolls
        from 1 to your own maximum, and you can add a modifier such as <code className={code}>/roll 20 +3</code>.{" "}
        <code className={code}>/roll &lt;attribute&gt;</code> rolls 1 to 20 and adds that attribute&apos;s modifier,
        from −5 at 0 or 1 points to +5 at 20 points (10 or 11 points give +0). You and everyone within 20 blocks see the
        result.
      </p>

      <WikiSectionHeading id="armour">Putting on armour</WikiSectionHeading>
      <p className={body}>
        Armour takes time to fasten: a helmet 1 second, a chestplate 4, leggings 3 and boots 2. Pieces go on one at a
        time, and you are slowed while you fasten them. Taking or dealing damage, sprinting, dying or logging out stops
        it. Masks and heads go on at once.
      </p>

      <WikiSectionHeading id="rank-benefits">Rank benefits</WikiSectionHeading>
      <DataTable
        columns={[
          { header: "Rank" },
          { header: "Switch cooldown" },
          { header: "Living characters" },
          { header: "Name colours" },
          { header: "Wardrobe slots" },
        ]}
        rows={[
          [<RankName key="commoner" rank="Commoner" />, "7 days", 3, 0, 1],
          [<RankName key="noble" rank="Noble" />, "5 days", 3, 1, 2],
          [<RankName key="gilded" rank="Gilded" />, "4 days", 4, 2, 3],
          [<RankName key="ascended" rank="Ascended" />, "3 days", 5, 20, 5],
          [<RankName key="legacy" rank="Legacy" />, "2 days", 5, 20, 5],
        ]}
      />
      <p className={`mt-3 ${body}`}>
        <strong>Name colours</strong> is how many colours your character&apos;s name can blend into a gradient. With 0,
        your name stays white. <strong>Wardrobe slots</strong> is how many skins each character can wear, base skin
        included.
      </p>
      <p className={`mt-3 ${body}`}>
        If your rank drops, the skins in slots it no longer unlocks stay saved and come back when you regain the rank.
        If you have more living characters than your new rank allows, you are frozen until you end one in{" "}
        <code className={code}>/rpcharacter menu</code>.
      </p>
      <p className={`mt-3 ${body}`}>
        <RankName rank="Gilded" /> and above can also run <code className={code}>/plushie &lt;character&gt; [1-5]</code>{" "}
        to get a plushie of any character, dressed in one of their wardrobe outfits.
      </p>

      <WikiSectionHeading id="commands">Commands</WikiSectionHeading>
      <CommandTable commands={charactersCommands.commands} showAliases={false} />

      <SeeAlso
        hrefs={[
          "/wiki/getting-started",
          "/wiki/injury-and-death",
          "/wiki/classes",
          "/wiki/thievery",
          "/wiki/roleplay-tools",
        ]}
      />
    </WikiPage>
  );
}
