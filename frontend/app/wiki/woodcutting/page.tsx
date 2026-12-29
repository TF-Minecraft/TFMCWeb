import Link from "next/link";
import { SeeAlso, WikiPage, WikiSectionHeading } from "@/app/components/wiki";
import { getRewardActivity, rewardLinks } from "../data/rewards";
import RewardGuide from "../drops/RewardGuide";

const activity = getRewardActivity("Woodcutting");

export default function WoodcuttingPage() {
  return (
    <WikiPage
      lastModified="2026-12-29"
      title="Woodcutting"
      width="lg"
      intro="Naturally grown trees can drop something extra when you chop them, on top of the log."
    >
      <WikiSectionHeading id="finds">What you can find</WikiSectionHeading>
      <p className="text-sm text-[var(--tfmc-mist)]">
        Pick your Fortune level to see what can drop. Almost every tree gives the same, as long as it grew naturally.
        The perks Tree Gatherer I to IV belong to the{" "}
        <Link href="/wiki/classes#professions" className="text-[var(--tfmc-accent)] hover:underline">
          Herborist
        </Link>{" "}
        profession. Buy them with Herborist points in <code>/profession</code>. Each one keeps what the ones before it
        gave you.
      </p>
      <RewardGuide activity={activity} links={rewardLinks(activity)}>
        <p>
          Naturally grown logs and wood count, but placed logs, stripped logs and Nether stems don’t. Fortune raises
          your chances, and Fortune II is the highest you can get for now.
        </p>
      </RewardGuide>
      <SeeAlso hrefs={["/wiki/drops", "/wiki/mining", "/wiki/woodworking", "/wiki/dowsing"]} />
    </WikiPage>
  );
}
