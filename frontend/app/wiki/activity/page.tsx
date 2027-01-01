import Link from "next/link";
import {
  CommandTable,
  DataTable,
  RankName,
  SeeAlso,
  WikiItemLink,
  WikiPage,
  WikiSectionHeading,
} from "@/app/components/wiki";
import { activitySection, activityCommands } from "../data/activity";
const code = "text-[var(--tfmc-accent)]";
const link = "text-[var(--tfmc-accent)] hover:underline";
const body = "text-sm text-[var(--tfmc-mist)]";

export default function ActivityPage() {
  return (
    <WikiPage
      lastModified="2027-01-01"
      title={activitySection.nav.label}
      intro={
        "Your daily tasks earn points towards weekly rewards. There are also rewards for coming back after a long break and for bringing new players to the server."
      }
    >
      <WikiSectionHeading id="activity">Daily tasks</WikiSectionHeading>
      <p className={body}>
        <code className={code}>/activity</code> opens your activity menu. You get 8 tasks a day, and finished tasks give
        points. Voting, Time Played and Roleplay Chat are there every day. The others change, such as mining ores,
        chopping logs, harvesting crops, catching fish or cooking, and one can follow your character&apos;s professions.
        Tasks track themselves from the moment you get them, so you don&apos;t have to open the menu first.
      </p>
      <p className={`mt-3 ${body}`}>Some points come just from playing and voting:</p>
      <ul className={`mt-3 list-disc space-y-2 pl-5 ${body}`}>
        <li>Your first 10 minutes of active play each day give 1 point, on top of your tasks.</li>
        <li>Time Played gives 1 point for every 15 minutes of active play, up to 6 a day. Idle time does not count.</li>
        <li>
          Voting gives 1 point per vote, up to 5 a day. It is the one task you have to click: vote on the sites that{" "}
          <code className={code}>/vote</code> lists, then click the Voting card in{" "}
          <code className={code}>/activity</code> to be paid for that day&apos;s votes.
        </li>
      </ul>
      <p className={`mt-3 ${body}`}>
        Points fill your weekly bar, up to 20 a day. The <strong>Daily Activity</strong> bar shows the points you have
        earned today, and the menu tells you once you have reached today&apos;s 20.
      </p>
      <p className={`mt-3 ${body}`}>
        The weekly bar holds 50 points and gives a reward at 5, 10, 15, 20, 30, 40 and 50. Click it to claim them. The
        bar starts again every Monday, but rewards you haven&apos;t claimed are kept, and you can still collect them by
        clicking the bar.
      </p>
      <p className={`mt-3 ${body}`}>
        The first four rewards, up to 20 points, are materials for the{" "}
        <Link href="/wiki/classes#acts" className={link}>
          current story act
        </Link>{" "}
        (currently Act 1). Each milestone gives you <WikiItemLink name="Ignitium" />, iron and coal for making steel,
        along with some copper, <WikiItemLink name="Tin" /> and{" "}
        <WikiItemLink name="Abyssalite Fragment">Abyssalite Fragments</WikiItemLink>. On top of that, each milestone
        rolls one of these bonuses at random:
      </p>
      <ul className={`mt-3 list-disc space-y-2 pl-5 ${body}`}>
        <li>More Ignitium, iron and coal.</li>
        <li>
          <Link href="/wiki/gem-infusion" className={link}>
            Gemstone pouches
          </Link>
          .
        </li>
        <li>
          <WikiItemLink name="Enchanted Dust" />, <WikiItemLink name="Niter" /> and{" "}
          <WikiItemLink name="Arcane Crystal">Arcane Crystals</WikiItemLink>.
        </li>
        <li>
          <Link href="/wiki/advanced-crafting#repair" className={link}>
            Repair kits
          </Link>{" "}
          for your gear and tools.
        </li>
      </ul>
      <p className={`mt-3 ${body}`}>
        The rewards at 30, 40 and 50 points are{" "}
        <Link href="/wiki/armour-shop#scrolls" className={link}>
          Skin Scrolls
        </Link>{" "}
        for changing how your gear looks. Hover the weekly bar to see every reward you could get, later milestones
        included.
      </p>
      <p className={`mt-3 ${body}`}>
        With <RankName rank="Noble" /> rank or above, you also get a daily Skin Scroll once you click that day&apos;s
        Voting card. With <RankName rank="Ascended" /> rank or above, you can reroll your daily tasks once a day, as
        long as no task other than Voting, Time Played and Roleplay Chat has earned you points yet. A reroll only swaps
        the tasks you haven&apos;t started, and you keep your points.
      </p>

      <WikiSectionHeading id="return-week">Coming back after a break</WikiSectionHeading>
      <p className={body}>
        If you were away for 28 days or more, you get a <strong>Return Week</strong>: 7 days to catch up. Accounts that
        first joined since 25 October 2026 also need 10 hours of play from before they left. Start it in{" "}
        <code className={code}>/activity</code>, or let it start by itself after 30 minutes of active play. You can have
        one every 90 days.
      </p>
      <p className={`mt-3 ${body}`}>
        During that week, progress on daily tasks counts double, except for Voting and Time Played. The daily and weekly
        limits stay the same. You also get 5 goals with their own rewards:
      </p>
      <DataTable
        className="mt-4"
        columns={[{ header: "Goal" }, { header: "Reward" }]}
        rows={[
          ["Play for 60 minutes", "50 denars"],
          ["Finish 3 different daily tasks, not counting Voting and Time Played", "Current-act material bundle"],
          ["Play on 3 days, at least 20 minutes each", "Current-act material bundle"],
          ["Earn 20 activity points", "1 Skin Scroll"],
          ["Reach all 4 goals above", "2 current-act material bundles"],
        ]}
      />
      <p className={`mt-3 ${body}`}>
        Idle time does not count here either. You can still claim the rewards for 7 days after the week ends.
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
        Referrals run in seasons. When a new season starts, previous links and counted playtime reset. During the first
        14 days of a season, any player can name an inviter. After that, only accounts in their first 7 days on the
        server can. Your playtime this season counts even before you name anyone.
      </p>
      <p className={`mt-3 ${body}`}>
        Rewards unlock at 1, 4, 12 and 24 hours of the invited player&apos;s playtime, without idle time. You both claim
        them in the referral menu, and each reward goes to the character you are playing when you claim it.
      </p>
      <ul className={`mt-3 list-disc space-y-2 pl-5 ${body}`}>
        <li>
          <strong>Invited player:</strong> steel tools, rations and denars first, then metals of the current act and
          other resources.
        </li>
        <li>
          <strong>Inviter:</strong> denars, metals of the current act and other resources for each player they invited.
        </li>
        <li>
          <strong>Rare track:</strong> pays inviters Tin and Abyssalite Fragments. Its first step opens once 2 of the
          players you invited have reached 24 hours, and the later steps at 4, 6, 8 and 10 players.
        </li>
      </ul>

      <WikiSectionHeading id="commands">Commands</WikiSectionHeading>
      <CommandTable commands={activityCommands.commands} />
      <SeeAlso hrefs={["/wiki/getting-started", "/wiki/characters", "/wiki/armour-shop"]} />
    </WikiPage>
  );
}
