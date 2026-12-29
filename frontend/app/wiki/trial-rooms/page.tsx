import Link from "next/link";
import { Callout, SeeAlso, WikiPage, WikiSectionHeading } from "@/app/components/wiki";
import { getRewardActivity, rewardLinks } from "../data/rewards";
import RewardGuide from "../drops/RewardGuide";

const link = "text-[var(--tfmc-accent)] hover:underline";
const body = "text-sm text-[var(--tfmc-mist)]";

const rewards = getRewardActivity("Trial Rooms");

export default function TrialRoomsPage() {
  return (
    <WikiPage
      lastModified="2026-12-29"
      title="Trial Rooms"
      intro="Trial Rooms are a series of guarded rooms. Use an Unknown Key to get in, fight the monsters that guard each room and open chests with the keys they leave behind."
    >
      <WikiSectionHeading id="key">The Unknown Key</WikiSectionHeading>
      <p className={body}>
        You need an <strong>Unknown Key</strong> to get in. Unknown Keys come from Arcane Caches found with an{" "}
        <Link href="/wiki/arcane-trace-detector" className={link}>
          Arcane Trace Detector
        </Link>
        , from{" "}
        <Link href="/wiki/gathering#treasure" className={link}>
          treasure at gathering spots
        </Link>{" "}
        and from{" "}
        <Link href="/wiki/infestations#loot" className={link}>
          infestation monsters
        </Link>
        , including the reward for winning a Lure fight. Finding the entrance is up to you.
      </p>

      <WikiSectionHeading id="entering">Getting in</WikiSectionHeading>
      <p className={body}>
        The entrance is a lodestone with a green ring of particles around it. Stand in the ring, hold the Unknown Key in
        your main hand and right-click. The key is used up and you are taken inside. Each key lets one person in, so
        everyone in your group needs their own.
      </p>

      <WikiSectionHeading id="inside">Inside</WikiSectionHeading>
      <ul className={`mt-3 list-disc space-y-2 pl-5 ${body}`}>
        <li>
          Bring potions or other ways to heal, because a full stomach does not heal you (see{" "}
          <Link href="/wiki/cooking#eating" className={link}>
            Eating
          </Link>
          ).
        </li>
        <li>Players inside can&apos;t hit each other in melee.</li>
      </ul>

      <WikiSectionHeading id="spawners">Spawners</WikiSectionHeading>
      <p className={body}>
        Each room is guarded by a spawner with its level shown above it. Walk close and it wakes up. Doors seal the area
        and it releases its monsters. Higher levels mean tougher monsters that hit harder. Kill them all and the doors
        open, and the spawner drops a key.
      </p>
      <ul className={`mt-3 list-disc space-y-2 pl-5 ${body}`}>
        <li>Monsters from a spawner can drop a key of their own when they die.</li>
        <li>A cleared spawner rests for an hour before it can be fought again.</li>
        <li>
          If everyone walks away during the fight, the monsters vanish and the spawner rests without dropping a key.
        </li>
      </ul>

      <WikiSectionHeading id="chests">Chests</WikiSectionHeading>
      <p className={body}>
        Some chests are always there. Others belong to a spawner. They appear when it is cleared and disappear again
        when its hour of rest is over, so open them in time. Hold a key and right-click a chest. The key is used up, the
        chest vanishes and its loot pops out onto the ground. Any key opens any chest. Each key has a rarity, and its
        description lists what it can give.
      </p>

      <WikiSectionHeading id="rewards">Keys and loot</WikiSectionHeading>
      <p className={body}>Pick a spawner level to see its keys, or a chest to see what it can hold.</p>
      <RewardGuide activity={rewards} links={rewardLinks(rewards)}>
        <p>
          The chance of a monster dropping a key depends on the spawner’s level. The spawner drops its own key every
          time you clear it. All keys drop on the ground, where anyone can take them.
        </p>
        <p>Chest loot depends on the key you use, and a rarer key gives more.</p>
      </RewardGuide>

      <WikiSectionHeading id="leaving">Leaving</WikiSectionHeading>
      <p className={body}>Walk into the red ring of particles at the exit to return to the entrance.</p>
      <Callout className="mt-4" title="Trial potions turn into money">
        Some potions you find inside say in their description that they convert to denars on exit. Any of those you
        still carry when you leave are taken and paid out in denars. Drink them inside if you would rather use them.
        Dying with them also loses them.
      </Callout>

      <SeeAlso hrefs={["/wiki/arcane-trace-detector", "/wiki/gathering", "/wiki/infestations", "/wiki/materials"]} />
    </WikiPage>
  );
}
