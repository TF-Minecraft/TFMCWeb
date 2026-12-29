import Link from "next/link";
import { SeeAlso, WikiPage, WikiSectionHeading } from "@/app/components/wiki";
import { getRewardActivity, rewardLinks } from "../data/rewards";
import RewardGuide from "../drops/RewardGuide";

const activity = getRewardActivity("Mining");

export default function MiningPage() {
  return (
    <WikiPage
      lastModified="2026-12-29"
      title="Mining"
      width="lg"
      intro="Blocks you mine can drop something extra on top of what they normally give."
    >
      <WikiSectionHeading id="finds">What you can find</WikiSectionHeading>
      <p className="text-sm text-[var(--tfmc-mist)]">
        Pick a block and your Fortune level to see what can drop. Some drops need a perk, and the list shows which one.
        Mining perks belong to the{" "}
        <Link href="/wiki/classes#professions" className="text-[var(--tfmc-accent)] hover:underline">
          Crafter
        </Link>{" "}
        profession. Buy them with Crafter points in <code>/profession</code>.
      </p>
      <RewardGuide activity={activity} links={rewardLinks(activity)}>
        <p>
          These drops come on top of what the block normally gives, and deepslate ores work the same as normal ones.
          Fortune raises your chances, and Fortune II is the highest you can get for now. Gold Digger replaces the basic
          gold chances with better ones.
        </p>
      </RewardGuide>
      <SeeAlso hrefs={["/wiki/drops", "/wiki/woodcutting", "/wiki/gem-infusion", "/wiki/dowsing"]} />
    </WikiPage>
  );
}
