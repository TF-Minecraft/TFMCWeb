import Link from "next/link";
import type { CacheSize } from "../data/rewards";
import { accent, chanceText, checkedOn } from "./rewardUi";

/** "4× Ignitium, 5× Iron Ingot", each linked to its page. */
function Items({ items, links }: { items: Record<string, string>; links: Record<string, string> }) {
  return Object.entries(items).map(([name, amount], index) => (
    <span key={name}>
      {index > 0 && ", "}
      {amount}×{" "}
      {links[name] ? (
        <Link className={accent} href={links[name]}>
          {name}
        </Link>
      ) : (
        name
      )}
    </span>
  ));
}

/** An Arcane Cache as the player opens it: its size, what is always inside and the one set that comes with it. */
export default function CacheRewards({
  sizes,
  links,
  verified,
}: {
  sizes: CacheSize[];
  links: Record<string, string>;
  verified: string;
}) {
  return (
    <div className="mt-4 text-sm text-[var(--tfmc-mist)]">
      <p className="flex flex-wrap justify-between gap-2 text-xs">
        <span>Act 1</span>
        <span>
          Chances checked on <time dateTime={verified}>{checkedOn(verified)}</time>
        </span>
      </p>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        {sizes.map(({ name, chance, always, sets }) => (
          <section key={name} className="rounded-lg border border-[var(--tfmc-border)] p-3 sm:p-4">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-base font-semibold text-[var(--tfmc-accent)]">{name} cache</h3>
              <span className="tabular-nums">
                <strong className="text-[var(--tfmc-cream)]">{chanceText(chance)}</strong> of caches
              </span>
            </div>
            <p className="mt-2">
              <strong className="text-[var(--tfmc-cream)]">Always:</strong> <Items items={always} links={links} />
            </p>
            <p className="mt-2 font-semibold text-[var(--tfmc-cream)]">Plus one of these:</p>
            <ul className="mt-1 divide-y divide-[var(--tfmc-border)]">
              {sets.map((set) => (
                <li key={set.name} className="grid grid-cols-[1fr_auto] gap-3 py-1.5">
                  <span>
                    <Items items={set.items} links={links} />
                  </span>
                  <span className="text-right tabular-nums">
                    {set.chance ? (
                      <strong className="text-[var(--tfmc-cream)]">{chanceText(set.chance)}</strong>
                    ) : (
                      "Otherwise"
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
