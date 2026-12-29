import { Suspense } from "react";
import { SeeAlso, WikiPage } from "@/app/components/wiki";
import { resolveWikiItemHref } from "../data/items";
import { perkLinks, rewardActivities, rewardItems } from "../data/rewards";
import RewardSearch, { LinkedRewardSearch } from "./RewardSearch";

export default function DropsPage() {
  const links = perkLinks(rewardActivities);
  for (const name of rewardItems) {
    const href = resolveWikiItemHref(name);
    if (href) links[name] = href;
  }
  const data = { activities: rewardActivities, items: rewardItems, links };
  return (
    <WikiPage
      lastModified="2026-12-29"
      title="Drops & Rewards"
      width="lg"
      intro="Look up an item to see where you can get it and what your chances are. Pick an activity to choose your equipment and perks. All chances are for Act 1."
    >
      <Suspense fallback={<RewardSearch {...data} />}>
        <LinkedRewardSearch {...data} />
      </Suspense>
      <SeeAlso hrefs={["/wiki/materials", "/wiki/mining", "/wiki/woodcutting", "/wiki/fishing"]} />
    </WikiPage>
  );
}
