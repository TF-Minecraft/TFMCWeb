import Link from "next/link";
import type { CacheSize } from "../data/rewards";
import { accent, chanceText, checkedOn } from "./rewardUi";

const POUCH = /^Pouch of (\w+) Gemstones$/;

/** "4× Ignitium, 5× Iron Ingot", each linked to its page. Pouches read "Gemstone pouches: 9× Basic, 2× Polished". */
function Items({ items, links }: { items: Record<string, string>; links: Record<string, string> }) {
  const names = Object.keys(items);
  const firstPouch = names.findIndex((name) => POUCH.test(name));
  return names.map((name, index) => {
    const text = POUCH.exec(name)?.[1] ?? name;
    return (
      <span key={name}>
        {index > 0 && ", "}
        {index === firstPouch && (index > 0 ? "gemstone pouches: " : "Gemstone pouches: ")}
        <span className="whitespace-nowrap">
          {items[name]}×{" "}
          {links[name] ? (
            <Link className={accent} href={links[name]}>
              {text}
            </Link>
          ) : (
            text
          )}
        </span>
      </span>
    );
  });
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
        {sizes.map(({ name, chance, always, sets: draws }) => {
          const total = draws.length;
          const entries = new Map<string, { set: Record<string, string>; count: number }>();
          for (const set of draws) {
            const key = JSON.stringify(set);
            const entry = entries.get(key);
            if (entry) entry.count++;
            else entries.set(key, { set, count: 1 });
          }
          const sets = [...entries.values()];
          const weighted = sets.length !== total;
          return (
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
              <p className="mt-2 font-semibold text-[var(--tfmc-cream)]">
                {weighted ? (
                  <>Plus one of these {sets.length} sets, each with its own chance:</>
                ) : (
                  <>Plus one of these {sets.length} sets, all equally likely:</>
                )}
              </p>
              <ul className="mt-1 divide-y divide-[var(--tfmc-border)]">
                {sets.map(({ set, count }) => {
                  return (
                    <li key={JSON.stringify(set)} className="py-1.5">
                      {weighted && (
                        <strong>
                          {count} in {total}
                          {" · "}
                        </strong>
                      )}
                      <Items items={set} links={links} />
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
