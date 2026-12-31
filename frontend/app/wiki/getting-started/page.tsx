import Link from "next/link";
import { DataTable, RankName, SeeAlso, WikiItemLink, WikiPage, WikiSectionHeading } from "@/app/components/wiki";
import JoinServer from "@/app/components/site/JoinServer";
import { SITE_DISCORD_URL } from "@/lib/site/config";
import { gettingStartedSection } from "../data/getting-started";

const code = "text-[var(--tfmc-accent)]";
const link = "text-[var(--tfmc-accent)] hover:underline";
const body = "text-sm text-[var(--tfmc-mist)]";

const nextGuides = [
  ["Join or found a faction", "/wiki/factions", "Factions"],
  ["Choose your class and skills", "/wiki/classes", "Classes"],
  ["Level your professions and buy perks", "/wiki/professions", "Professions & Perks"],
  ["Forge weapons, armour and tools", "/wiki/advanced-crafting", "Advanced Crafting"],
  ["Find out where an item is made", "/wiki/stations", "Crafting Stations"],
  ["Grow crops", "/wiki/farming", "Farming"],
  ["Catch fish and treasure", "/wiki/fishing", "Fishing"],
  ["Cook food", "/wiki/cooking", "Cooking"],
  ["Learn magic", "/wiki/magic", "Magic"],
  ["Earn and spend money", "/wiki/economy", "Money & Market Blocks"],
  ["Look up a command", "/wiki/commands", "Command Index"],
] as const;

export default function GettingStartedPage() {
  return (
    <WikiPage
      lastModified="2026-12-29"
      title={gettingStartedSection.nav.label}
      intro="How to get from the server address to your first day as a character. Each step links to the page with the details."
    >
      <WikiSectionHeading id="join">Joining the server</WikiSectionHeading>
      <p className={body}>Connect with Minecraft: Java Edition to this address. You arrive in the Lobby.</p>
      <div className="mt-4 w-fit" data-wiki-search-exclude>
        <JoinServer />
      </div>
      <p className={`mt-4 ${body}`}>
        Join the{" "}
        <a href={SITE_DISCORD_URL} className={link}>
          TFMC Discord
        </a>{" "}
        as well. You need it to link your account, and it has the server rules, the lore and announcements.
      </p>

      <WikiSectionHeading id="lobby">The Lobby and the rules quiz</WikiSectionHeading>
      <p className={body}>
        Read the server rules in the Discord, then type <code className={code}>/rulequiz</code> in the Lobby. The
        questions appear in chat one at a time, and you answer by typing in chat. If you make too many mistakes, you
        have to wait before you can try again. Passing makes you a <RankName rank="Commoner" />.
      </p>
      <p className={`mt-3 ${body}`}>
        Then right-click the <strong>TFMC Roleplay</strong> figure to queue for the main server. Next to it,{" "}
        <strong>TFMC Tutorial</strong> takes you to the Tutorial world at any time, even before the quiz. It explains
        the server&apos;s features and lets you try them out. Characters and items from the Tutorial do not carry over
        to the main server.
      </p>

      <WikiSectionHeading id="discord">Linking Discord</WikiSectionHeading>
      <p className={body}>
        You need to link your Discord account before you can play. You can already do it in the Lobby, and the character
        screen on the main server has a <strong>Link Discord to play</strong> button. You can create a character before
        you link, but you cannot play one until you have.{" "}
        <Link href="/wiki/server-features#website-link" className={link}>
          How to link
        </Link>
      </p>

      <WikiSectionHeading id="character">Creating your character</WikiSectionHeading>
      <p className={body}>
        When you reach the main server, Minecraft asks you to accept its resource pack. Accept it, and the character
        screen opens once the pack has loaded. If it does not load, set <strong>Server Resource Packs</strong> to
        Enabled for the server in your multiplayer list (select it and click Edit), then join again.
      </p>
      <p className={`mt-3 ${body}`}>
        The character screen opens every time you join. With no character yet, it offers{" "}
        <strong>Create character</strong>. The creator has several screens, from your character&apos;s real name and
        alias (the name other players see) to class, race, a short description and clues, so set aside some time. When
        you finish, click <strong>Play</strong>.{" "}
        <Link href="/wiki/characters#creating" className={link}>
          Creating a character
        </Link>
      </p>

      <WikiSectionHeading id="first-steps">Your first steps</WikiSectionHeading>
      <ul className={`list-disc space-y-2 pl-5 ${body}`}>
        <li>
          <code className={code}>/rpcharacter kit starter</code> gives each new character a starter kit.{" "}
          <Link href="/wiki/characters#creating" className={link}>
            What it holds
          </Link>
        </li>
        <li>
          By default, what you type is spoken by your character, and only people nearby hear it. Use{" "}
          <code className={code}>/ooc &lt;message&gt;</code> to talk out of character to everyone online.{" "}
          <Link href="/wiki/characters#chat" className={link}>
            Chat channels
          </Link>
        </li>
        <li>
          Some regions are permadeath zones, and you are warned when you enter one. Read how death works before you
          travel far.{" "}
          <Link href="/wiki/injury-and-death#permadeath-zones" className={link}>
            Permadeath zones
          </Link>
        </li>
        <li>
          The world has an edge, and crossing it can kill you.{" "}
          <a href="#world-border" className={link}>
            What to do at the border
          </a>
        </li>
        <li>
          <code className={code}>/guide</code> lists this guide&apos;s topics in chat as links you can click.{" "}
          <code className={code}>/guide &lt;topic&gt;</code> sends you the link to one of them, and any other words
          search the whole guide, such as <code className={code}>/guide broken leg</code>. If you ask a question in
          out-of-character chat or <code className={code}>/helpop</code>, you may get a link to the answer that only you
          can see.
        </li>
        <li>
          <code className={code}>/helpop &lt;message&gt;</code> reaches the staff and helpers who are online. For
          anything else, open a ticket in the Discord. Tips show up in chat now and then, and{" "}
          <code className={code}>/tfmc tips disable</code> turns them off.
        </li>
      </ul>

      <WikiSectionHeading id="world-border">The world border</WikiSectionHeading>
      <p className={body}>
        When you come close to the edge of the world, chat warns you to turn back. In a vehicle the warning comes
        earlier, and in an aircraft earlier still.
      </p>
      <p className={`mt-3 ${body}`}>
        If you cross the border, you have 5 seconds before it starts to hurt. A line above your hotbar counts them down
        and shows how many blocks away safety is and in which direction. Follow it. While you are heading back, the
        damage holds off for a short while. If you stay out, it gets worse the longer you are there, and much farther
        out you die at once.
      </p>
      <WikiSectionHeading id="activity">Daily tasks</WikiSectionHeading>
      <p className={body}>
        <code className={code}>/activity</code> opens your activity menu. Each day you get a set of tasks, such as
        cooking dishes or spending time playing, and some follow your character&apos;s professions. Tasks track
        themselves from the moment you get them, so you don&apos;t have to open the menu first. Idle time does not count
        as playing.
      </p>
      <p className={`mt-3 ${body}`}>
        Finished tasks give points, and points fill your weekly bar. The bar holds 50 points and gives a reward at 10,
        20, 30, 40 and 50. Claim each reward in the same menu. The bar starts again every Monday.
      </p>
      <p className={`mt-3 ${body}`}>
        At most 10 points a day count towards the weekly bar. The <strong>Daily Activity</strong> bar shows the points
        you have earned today, and the menu tells you once you have reached today&apos;s 10.
      </p>
      <p className={`mt-3 ${body}`}>
        Voting is the one task you have to click. Vote on the sites that <code className={code}>/vote</code> lists, then
        click the Voting card in <code className={code}>/activity</code> to be paid for that day&apos;s votes.
      </p>

      <p className={`mt-3 ${body}`}>
        The first rewards each week give metals of the current act (
        <WikiItemLink name="Ignitium" />, <WikiItemLink name="Tin" /> or{" "}
        <WikiItemLink name="Abyssalite Fragment">Abyssalite Fragments</WikiItemLink>) along with other resources. The
        later ones give{" "}
        <Link href="/wiki/armour-shop#scrolls" className={link}>
          Skin Scrolls
        </Link>{" "}
        for changing how your gear looks. Hover the weekly bar to see every reward you could get, later milestones
        included.
      </p>
      <p className={`mt-3 ${body}`}>
        <RankName rank="Noble" /> rank and above also get a daily Skin Scroll once they have clicked that day&apos;s
        Voting card. <RankName rank="Ascended" /> rank and above can reroll their daily tasks once a day, as long as no
        task other than Voting and playtime has earned them points yet. A reroll only swaps the tasks they haven&apos;t
        started, and they keep their points.
      </p>

      <WikiSectionHeading id="return-week">Coming back after a break</WikiSectionHeading>
      <p className={body}>
        If you were away for 28 days or more, you get a <strong>Return Week</strong>: 7 days to catch up. Accounts that
        first joined since 25 October 2026 also need 10 hours of play from before they left. Start it in{" "}
        <code className={code}>/activity</code>, or let it start by itself after 30 minutes of active play. You can have
        one every 90 days.
      </p>
      <p className={`mt-3 ${body}`}>
        During that week, progress on daily tasks counts double, except for Voting and Time Played. The normal daily and
        weekly limits stay the same. There are also 5 goals with their own rewards:
      </p>
      <DataTable
        className="mt-4"
        columns={[{ header: "Goal" }, { header: "Reward" }]}
        rows={[
          ["Play for 60 minutes", "50 denars"],
          ["Finish 3 different daily tasks", "Metals of the current act and other resources"],
          ["Play on 3 days, at least 20 minutes each", "Metals of the current act and other resources"],
          ["Earn 20 activity points", "1 Skin Scroll"],
          ["Reach all 4 goals above", "Metals of the current act and other resources, twice"],
        ]}
      />
      <p className={`mt-3 ${body}`}>
        Idle time does not count, and neither do Voting and Time Played for the 3 tasks. You can still claim the rewards
        for 7 days after the week ends.
      </p>
      <WikiSectionHeading id="referrals">Referrals</WikiSectionHeading>
      <p className={body}>
        If someone invited you to the server, name them as your inviter and you both get rewards as you play. Open{" "}
        <code className={code}>/referral</code>, or click the <strong>Referrals</strong> head in{" "}
        <code className={code}>/activity</code>, then click <strong>Who invited you?</strong> and pick the player. You
        can also type <code className={code}>/referral invitedby &lt;name&gt;</code>. Either way you confirm the choice
        before it is saved. You can only name one inviter, and you cannot change them later.
      </p>
      <p className={`mt-3 ${body}`}>
        Referrals run in seasons. During the first 14 days of a season, any player can name an inviter. After that, only
        accounts in their first week on the server can. Your playtime this season counts even before you name anyone.
      </p>
      <p className={`mt-3 ${body}`}>
        Rewards unlock at 1, 4, 12 and 24 hours of the invited player&apos;s playtime, and both of you claim them in the
        same menu. Idle time does not count. The invited player&apos;s first reward is steel tools, rations and denars,
        and the later ones add metals of the current act and other resources. The inviter gets denars, act metals and
        other resources for each player they invited. Inviters also have a <strong>rare track</strong> that pays Tin and
        Abyssalite Fragments. Its first step opens once 2 of the players you invited have reached 24 hours, and the
        later steps at 4, 6, 8 and 10 players. Claim each reward while playing a character, because it goes to the
        character you are playing.
      </p>

      <WikiSectionHeading id="choose-path">Where to go next</WikiSectionHeading>
      <DataTable
        columns={[{ header: "If you want to…" }, { header: "Read" }]}
        rows={nextGuides.map(([goal, href, label]) => [
          goal,
          <Link key={href} href={href} className={link}>
            {label}
          </Link>,
        ])}
      />

      <SeeAlso hrefs={["/wiki/characters", "/wiki/injury-and-death", "/wiki/server-features", "/wiki/classes"]} />
    </WikiPage>
  );
}
