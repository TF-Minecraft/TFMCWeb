import Link from "next/link";
import {
  CommandTable,
  DataTable,
  SeeAlso,
  StationLink,
  WikiItemLink,
  WikiPage,
  WikiSectionHeading,
} from "@/app/components/wiki";
import { injuryAndDeathCommands } from "../data/injury-and-death";

const code = "text-[var(--tfmc-accent)]";
const link = "text-[var(--tfmc-accent)] hover:underline";
const body = "text-sm text-[var(--tfmc-mist)]";
const subheading = "mt-6 text-sm font-semibold uppercase tracking-wide text-[var(--tfmc-mist)]";

export default function InjuryAndDeathPage() {
  return (
    <WikiPage
      lastModified="2027-01-01"
      title="Injury & Death"
      intro="What happens when your character is beaten, hurt or killed, and who gets their belongings if they die for good."
    >
      <WikiSectionHeading id="injuries-graves">How a character can die</WikiSectionHeading>
      <p className={body}>
        Dying is usually not the end. You respawn and fetch your things from your{" "}
        <a href="#graves" className={link}>
          grave
        </a>
        . But a character can also die for good, which is called <strong>permadeath</strong>. That character is then
        gone, and its{" "}
        <a href="#wills" className={link}>
          will
        </a>{" "}
        decides who inherits. It can happen like this:
      </p>
      <ul className={`mt-3 list-disc space-y-1 pl-5 ${body}`}>
        <li>
          Another player gives your character a strike that kills it. A{" "}
          <a href="#losing-a-fight" className={link}>
            strike
          </a>{" "}
          is a mark for losing an announced fight. The third one kills, and so does any strike during an evil RP
          session, which follows a theft or robbery.
        </li>
        <li>
          Your character dies in a{" "}
          <a href="#permadeath-zones" className={link}>
            permadeath zone
          </a>{" "}
          and is unlucky.
        </li>
        <li>
          You end it yourself with <strong>End character</strong> on the{" "}
          <Link href="/wiki/characters#selection" className={link}>
            selection screen
          </Link>
          .
        </li>
      </ul>
      <p className={`mt-3 ${body}`}>
        Your character can also be injured. A <strong>healing injury</strong> goes away with time, and a{" "}
        <strong>permanent injury</strong> stays for good (see{" "}
        <a href="#injuries" className={link}>
          Injuries
        </a>
        ).
      </p>

      <h3 className={subheading}>Lethal and nonlethal</h3>
      <p className={`mt-1 ${body}`}>
        Your PvP mode decides what happens to the players you beat. Every character is <strong>nonlethal</strong> by
        default. To switch to <strong>lethal</strong>, run <code className={code}>/pvp lethal</code> and confirm. It
        lasts until you log out, switch character or run <code className={code}>/pvp nonlethal</code>.
      </p>
      <p className={`mt-3 ${body}`}>
        What counts is the mode of the player who lands the killing blow, not the victim&apos;s. Lava, mobs and other
        damage are always lethal, and so is every killing blow in a{" "}
        <Link href="/wiki/war#battles" className={link}>
          war battle
        </Link>
        .
      </p>

      <WikiSectionHeading id="outside-a-fight">Outside a started fight</WikiSectionHeading>
      <p className={body}>
        A <strong>started fight</strong> is one somebody announced with <code className={code}>/pvp start</code>. If a
        player beats you without one, you never get a strike:
      </p>
      <ul className={`mt-3 list-disc space-y-1 pl-5 ${body}`}>
        <li>
          A nonlethal player who lands the killing blow knocks you out and blinds you for 30 seconds instead of killing
          you.
        </li>
        <li>
          A kill by a lethal player is an ordinary death, and you leave a{" "}
          <a href="#graves" className={link}>
            grave
          </a>
          .
        </li>
      </ul>

      <WikiSectionHeading id="losing-a-fight">Started fights and strikes</WikiSectionHeading>
      <p className={body}>
        When somebody runs <code className={code}>/pvp start</code>, everyone within 80 blocks is warned that a fight
        begins in 10 seconds, and is part of it. It lasts 15 minutes, or until the player who started it runs{" "}
        <code className={code}>/pvp end</code>.
      </p>
      <p className={`mt-3 ${body}`}>
        A <strong>strike</strong> is a mark your character gets for losing a started fight to another player.
      </p>
      <ul className={`mt-3 list-disc space-y-1 pl-5 ${body}`}>
        <li>The first strike gives you a healing injury.</li>
        <li>The second gives you a permanent injury.</li>
        <li>The third kills your character for good.</li>
      </ul>
      <p className={`mt-3 ${body}`}>
        Strikes never wear off. Check yours with <code className={code}>/rpcharacter strikes</code>. The same player
        must wait 24 hours before striking you again. Deaths with no player to blame give no strike.
      </p>
      <p className={`mt-3 ${body}`}>
        An <strong>evil RP session</strong> is the 30 minutes after your latest lockpick, theft, robbery or looting of
        someone else&apos;s locked grave (see{" "}
        <Link href="/wiki/thievery" className={link}>
          Thievery
        </Link>
        ). Each new one starts the 30 minutes again, and the time keeps counting while you are offline. During a
        session, any strike kills your character.
      </p>

      <h3 className={subheading}>Losing to a nonlethal player</h3>
      <p className={`mt-1 ${body}`}>
        They knock you out. You stay down for up to 5 minutes while they choose <strong>Spare</strong> or{" "}
        <strong>Strike</strong>. You can still talk, but you can&apos;t fight or use items. If they don&apos;t choose,
        you are spared.
      </p>
      <p className={`mt-3 ${body}`}>
        When the strike would kill your character, they choose <strong>Spare</strong>, <strong>Wound</strong>,{" "}
        <strong>Maim</strong> or <strong>Kill</strong> instead. Wound gives you a healing injury and Maim a permanent
        injury. Neither adds a strike.
      </p>

      <h3 className={subheading}>Losing to a lethal player</h3>
      <p className={`mt-1 ${body}`}>
        They give you the strike as soon as they kill you. They can&apos;t spare, wound or maim you. You wake at your
        spawn point with your items, but without the money in your pouch. There are 3 exceptions:
      </p>
      <ul className={`mt-3 list-disc space-y-1 pl-5 ${body}`}>
        <li>
          If your killer is a{" "}
          <Link href="/wiki/thievery#archetypes" className={link}>
            Bandit
          </Link>
          , your items go into a grave they can loot.
        </li>
        <li>
          If you are in an evil RP session and survive the death (for example, because that same killer already struck
          you within the last 24 hours and cannot strike you again), your items go into an unlocked grave that anyone
          can loot.
        </li>
        <li>A strike that kills your character always leaves a grave that only the killer can open.</li>
      </ul>

      <WikiSectionHeading id="permadeath-zones">Permadeath zones</WikiSectionHeading>
      <p className={body}>
        A title tells you when you enter a <strong>permadeath zone</strong>. Dying there can kill your character for
        good, and the more injuries your character already has, the more likely that is. If your character survives, a
        healing injury you already have turns permanent. If you have none, you gain a new healing injury.
      </p>
      <p className={`mt-3 ${body}`}>
        To check your risk, run <code className={code}>/rpcharacter menu</code> and click your character to open
        Character Info. Its Character Traits item shows your injuries, your current permadeath risk and how much each
        injury adds to it.
      </p>
      <p className={`mt-3 ${body}`}>
        Deaths while you fight in a{" "}
        <Link href="/wiki/war#battles" className={link}>
          war battle
        </Link>{" "}
        never kill your character, injure it or give it a strike.
      </p>

      <WikiSectionHeading id="duels">Duels</WikiSectionHeading>
      <p className={body}>
        A duel is a practice fight. <code className={code}>/duel &lt;player&gt;</code> challenges someone within 16
        blocks to a duel of up to 10 minutes. When it ends, you get back the health, hunger, mana and stamina it cost
        you, and duel blows don&apos;t wear your gear. A blow that would kill ends the duel instead.
      </p>
      <ul className={`mt-3 list-disc space-y-1 pl-5 ${body}`}>
        <li>Lava, mobs and other damage can still hurt or kill you.</li>
        <li>
          A hit from a mob or another player interrupts the duel, and so does hitting a mob yourself. Then only the
          health the duel took comes back.
        </li>
        <li>Moving more than 32 blocks apart ends it as a draw.</li>
      </ul>

      <WikiSectionHeading id="injuries">Injuries</WikiSectionHeading>
      <p className={body}>
        A healing injury heals in 72 hours, or 48 hours for Half Blind. The time is counted in real time even while you
        are offline, and the penalties ease as the injury heals. <code className={code}>/injuries</code> lists the
        injuries of the character you are playing: which ones are healing and how long they still need, and which ones
        are permanent.
      </p>
      <div className="mt-4">
        <DataTable
          columns={[
            { header: "Healing injury", nowrap: true },
            { header: "Effects at first" },
            { header: "Permanent form", nowrap: true },
            { header: "Permanent effects" },
          ]}
          rows={[
            [
              "Broken Arm",
              "−4 Strength, −2 Constitution, Weakness, no off hand or two-handed items",
              "One-Handed",
              "−3 Strength, −1 Constitution, Weakness, no off hand or two-handed items",
            ],
            ["Broken Leg", "−4 Dexterity, Slowness", "One-Legged", "−3 Dexterity, Slowness"],
            ["Half Blind", "−1 Dexterity", "Blind", "−4 Dexterity, −2 Wisdom, Blindness"],
          ]}
        />
      </div>
      <p className={`mt-3 ${body}`}>
        With a broken or lost arm you drop whatever is in your off hand and any two-handed item you hold.
      </p>

      <h3 className={subheading}>Getting injured</h3>
      <p className={`mt-1 ${body}`}>Your character can get an injury in these ways:</p>
      <ul className={`mt-2 list-disc space-y-1 pl-5 ${body}`}>
        <li>
          dying in a{" "}
          <a href="#permadeath-zones" className={link}>
            permadeath zone
          </a>{" "}
          and surviving
        </li>
        <li>
          a strike, Wound or Maim in a{" "}
          <a href="#losing-a-fight" className={link}>
            started fight
          </a>
        </li>
        <li>accepting a roleplay injury from another player</li>
        <li>
          adding backstory injuries during{" "}
          <Link href="/wiki/characters#creating" className={link}>
            creation
          </Link>
        </li>
      </ul>
      <p className={`mt-3 ${body}`}>
        To give someone a <strong>roleplay injury</strong> with their agreement, run{" "}
        <code className={code}>/rpcharacter injure &lt;player&gt;</code> within 10 blocks of them and pick the injury
        from a menu. They have 30 seconds to accept it.
      </p>
      <p className={`mt-3 ${body}`}>Each body part has a limit:</p>
      <ul className={`mt-2 list-disc space-y-1 pl-5 ${body}`}>
        <li>Your arms hold at most 2 of Broken Arm, One-Handed and an arm prosthetic.</li>
        <li>Your legs hold at most 2 of Broken Leg, One-Legged and a leg prosthetic.</li>
        <li>Your eyes hold 1 injury, Half Blind or Blind.</li>
      </ul>
      <p className={`mt-3 ${body}`}>
        When a full body part takes a permanent injury, it replaces that part&apos;s healing injury instead of adding a
        new one, so Half Blind becomes Blind.
      </p>

      <h3 className={subheading}>Getting treated</h3>
      <p className={`mt-1 ${body}`}>
        A physician can cure a healing injury with{" "}
        <Link href="/wiki/medicine" className={link}>
          surgery
        </Link>
        . A{" "}
        <a href="#prosthetics" className={link}>
          prosthetic
        </a>{" "}
        can replace a lost arm or leg, but nothing replaces lost sight.
      </p>

      <WikiSectionHeading id="blind">Getting around while Blind</WikiSectionHeading>
      <p className={body}>Any Blind character gets 2 kinds of help:</p>
      <ul className={`mt-2 list-disc space-y-2 pl-5 ${body}`}>
        <li>
          You can hear creatures moving near you. They glow for you alone, as long as nothing stands between you and
          them. Anything standing still, sneaking or invisible stays hidden.
        </li>
        <li>
          A sound and a line above your hotbar warn you when the ground falls away ahead, or when something dangerous is
          just ahead.
        </li>
      </ul>
      <p className={`mt-3 ${body}`}>
        A <WikiItemLink name="Walking Cane" />, made at the <StationLink name="Tool Station" />, adds 2 more while you
        hold it:
      </p>
      <ul className={`mt-2 list-disc space-y-2 pl-5 ${body}`}>
        <li>
          <strong>Stride:</strong> with the cane in either hand, hold sprint while walking forward. It is faster than
          walking but slower than a sprint. It uses hunger like sprinting, so you need enough food, and it doesn&apos;t
          work while you sneak, swim or ride.
        </li>
        <li>
          <strong>Tap:</strong> right-click with the cane. For a moment it outlines the hazards, ledges you could fall
          from, doors, gates and walls around you. Only you see the outlines, and there is a short wait between taps.
        </li>
      </ul>
      <p className={`mt-3 ${body}`}>
        The Canes category in{" "}
        <Link href="/wiki/armour-shop" className={link}>
          /armourshop
        </Link>{" "}
        has free looks for it, including the old Forearm Crutch and Slim Forearm Crutch. A cane with one of those looks
        still works as a cane.
      </p>

      <WikiSectionHeading id="prosthetics">Prosthetics</WikiSectionHeading>
      <p className={body}>
        A prosthetic is an artificial arm or leg. Physicians craft them at the <StationLink name="Medicine Station" />{" "}
        (see{" "}
        <Link href="/wiki/medicine#prosthetics" className={link}>
          Medicine &amp; Surgery
        </Link>
        ). If your character is One-Handed or One-Legged, right-click the matching prosthetic to fit it. It replaces the
        injury and the item is used up. If you already have a prosthetic on that limb, a menu asks first, because the
        old one is destroyed.
      </p>
      <div className="mt-4">
        <DataTable
          columns={[{ header: "Item", nowrap: true }, { header: "Becomes", nowrap: true }, { header: "Effects" }]}
          rows={[
            ["Wood Claw Arm", "Wooden Claw Arm", "−2 Strength, −1 Constitution, no off hand or two-handed items"],
            ["Iron Claw Arm", "Basic Prosthetic Arm", "−2 Strength"],
            ["Arcane Claw Arm", "Arcane Prosthetic Arm", "−1 Strength. Depowered: −3 Strength, −1 Constitution"],
            ["Wood Claw Leg", "Pegleg", "−2 Dexterity, Slowness"],
            ["Iron Claw Leg", "Basic Prosthetic Leg", "−2 Dexterity"],
            ["Arcane Claw Leg", "Arcane Prosthetic Leg", "−1 Dexterity. Depowered: −3 Dexterity, Slowness"],
          ]}
        />
      </div>
      <p className={`mt-3 ${body}`}>
        Arcane limbs run on <WikiItemLink name="Arcane Fuel" />, made at the <StationLink name="Engineer Station" />. A
        new arcane limb starts full, and you right-click Arcane Fuel to refill it. 1 Arcane Fuel lasts about 50 hours of
        playing that character, and it only burns while you play them. While it has fuel, an arcane limb has the
        lightest penalty of any prosthetic. When it runs out, the limb becomes <strong>Depowered</strong> and its
        penalties get heavier.
      </p>

      <WikiSectionHeading id="graves">Graves</WikiSectionHeading>
      <p className={body}>
        After most deaths, your belongings go into a grave chest where you died. A hologram above it shows your
        killer&apos;s alias and how long the grave has left. Right-click the grave to take your things back. After 40
        minutes it disappears and drops whatever is left on the ground.
      </p>
      <p className={`mt-3 ${body}`}>
        When another player kills you, the money in your pouch drops as{" "}
        <Link href="/wiki/economy#coins" className={link}>
          coins
        </Link>{" "}
        where you died. In a war battle you keep it.
      </p>
      <p className={`mt-3 ${body}`}>
        Only you can open your grave, unless you run <code className={code}>/grave unlock</code>, which lets anyone loot
        your newest one. Some graves work differently:
      </p>
      <ul className={`mt-3 list-disc space-y-1 pl-5 ${body}`}>
        <li>
          A Bandit who killed your character can{" "}
          <Link href="/wiki/thievery#graves" className={link}>
            rob your grave
          </Link>{" "}
          while it is locked.
        </li>
        <li>A grave from a strike that killed your character opens only for the killer and can&apos;t be unlocked.</li>
        <li>
          If your character dies for good and no player killed them, members of your guild and faction can open the
          grave too.
        </li>
      </ul>
      <p className={`mt-3 ${body}`}>
        Right-click a <WikiItemLink name="Grave Insurance" /> ticket from anywhere to get your items back from your
        character&apos;s newest grave. Any ticket works, even one you got after you died. The ticket is used up, and it
        can&apos;t open a grave that only your killer can open.
      </p>

      <WikiSectionHeading id="wills">Wills and inheritance</WikiSectionHeading>
      <p className={body}>
        <code className={code}>/will</code> names one living character as your character&apos;s heir, who inherits if
        your character dies for good. Your own other characters count, and nobody is told. You can also change your will
        on your website{" "}
        <Link href="/profile" className={link}>
          profile
        </Link>
        .
      </p>
      <p className={`mt-3 ${body}`}>
        The will is fixed when your character dies for good. 24 hours later, your money, property, pets and pending
        letters pass to the heir automatically. Any items left in your character&apos;s inventory, armour, off hand or
        ender chest (such as after using End character, or items not put into a grave) are collected by the heir with{" "}
        <code className={code}>/estate collect</code>.
      </p>
      <ul className={`mt-3 list-disc space-y-2 pl-5 ${body}`}>
        <li>
          <strong>Property:</strong> Private and Public locks, doors, personal vehicles, shops and Research stations
          follow the heir.{" "}
          <Link href="/wiki/locks#containers" className={link}>
            Containers
          </Link>{" "}
          set to Guild, Faction or Realm are the exception. They stay with the guild or faction they belong to.
        </li>
        <li>
          <strong>No living heir:</strong> your money goes to your guild and your property to its leader. With no guild
          either, the estate waits 7 days and is then held by staff.
        </li>
        <li>
          <strong>Leadership:</strong> leading a guild or realm does not pass by will. The one exception is when your
          character was the last member of their realm. The heir then becomes its leader 24 hours after the death, as
          long as they are alive and in no other faction. An heir who is still in another faction has a week from the
          death to leave it.
        </li>
      </ul>

      <WikiSectionHeading id="commands">Commands</WikiSectionHeading>
      <CommandTable commands={injuryAndDeathCommands.commands} showAliases={false} />

      <SeeAlso hrefs={["/wiki/characters", "/wiki/medicine", "/wiki/thievery", "/wiki/war"]} />
    </WikiPage>
  );
}
