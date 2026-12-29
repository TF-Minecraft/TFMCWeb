"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import type { RewardActivity, RewardRow } from "../data/rewards";
import {
  accent,
  checkedOn,
  field,
  hasOption,
  matchesPerk,
  Odds,
  OddsGrid,
  perksOf,
  PerkSelect,
  ReadingChances,
  RowDetails,
} from "./rewardUi";

type Props = {
  activities: readonly RewardActivity[];
  items: readonly string[];
  /** Guide pages of the items that have one. */
  links: Record<string, string>;
};

/** What one chance is for. A cache, a harvest and a node cycle give far more than one block does. */
function unit({ name }: RewardActivity, row: RewardRow): string {
  if (name === "Animal Husbandry") return `${row.group}, chance per ${row.per} at full care`;
  if (name === "Gathering") return `${row.group}, chance per ${row.per}`;
  if (name === "Resource Nodes") return "Chance for each item in a cycle";
  if (name === "Arcane Trace Detector") return "Chance per cache of any size, one cache every 23 h 30 min";
  if (row.covers) return `As a ${row.item.toLowerCase()}, chance per ${row.per}`;
  return `Chance per ${row.per}`;
}

/** Opens the item named in the address, so guide pages can link straight to it. */
export function LinkedRewardSearch(props: Props) {
  const item = useSearchParams()?.get("item") ?? "";
  return <RewardSearch key={item} {...props} item={item} />;
}

export default function RewardSearch({ activities, items, links, item = "" }: Props & { item?: string }) {
  const [query, setQuery] = useState(item);
  const [activityName, setActivityName] = useState("");
  const [option, setOption] = useState("");
  const [perk, setPerk] = useState("");
  /** Items the reader opened or closed. The rest open by themselves when they are the only result. */
  const [open, setOpen] = useState<Record<string, boolean>>({ [item]: true });

  const chosen = activities.find(({ name }) => name === activityName);
  const search = query.trim().toLowerCase();
  // A link names one exact item. Typing searches for anything that contains the text.
  const exact = Boolean(item) && query === item && items.includes(item);
  const results = items
    .filter((name) => (exact ? name === item : name.toLowerCase().includes(search)))
    .map((name) => ({
      name,
      sources: (chosen ? [chosen] : activities)
        .map((activity) => ({
          activity,
          rows: activity.rows.filter(
            (row) =>
              (row.covers ?? [row.item]).includes(name) &&
              matchesPerk(row, perk) &&
              (!option || hasOption(row, Number(option))),
          ),
        }))
        .filter(({ rows }) => rows.length),
    }))
    .filter(({ sources }) => sources.length);

  function chooseActivity(name: string) {
    setActivityName(name);
    setOption("");
    setPerk("");
  }

  return (
    <div className="mt-4 text-sm text-[var(--tfmc-mist)]">
      <div className="rounded-lg border border-[var(--tfmc-border)] p-3 sm:p-4">
        <p className="text-right text-xs">
          Chances checked on <time dateTime={activities[0].verified}>{checkedOn(activities[0].verified)}</time>
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="min-w-0">
            Find an item
            <input
              type="search"
              className={field}
              placeholder="Type an item name"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <label className="min-w-0">
            Activity
            <select className={field} value={activityName} onChange={(event) => chooseActivity(event.target.value)}>
              <option value="">All activities</option>
              {activities.map(({ name }) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          {chosen && chosen.options.length > 0 && (
            <label className="min-w-0">
              {chosen.optionLabel}
              <select className={field} value={option} onChange={(event) => setOption(event.target.value)}>
                <option value="">Compare all</option>
                {chosen.options.map((name, index) => (
                  <option key={name} value={index}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {chosen && <PerkSelect perks={perksOf(chosen)} value={perk} onChange={setPerk} />}
        </div>
        <p className="mt-3">
          Infestation loot and recipes aren’t on this list. New finds stay off it for at least two weeks after they are
          added.
        </p>
        <ReadingChances />
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            className={accent}
            onClick={() => {
              setQuery("");
              chooseActivity("");
            }}
          >
            Clear filters
          </button>
          <span role="status">
            {results.length} {results.length === 1 ? "item" : "items"}
          </span>
        </div>
      </div>
      {!results.length && <p className="mt-3">Nothing matches. Try another name or clear the filters.</p>}
      <ul className="mt-3 divide-y divide-[var(--tfmc-border)] border-y border-[var(--tfmc-border)]">
        {results.map(({ name, sources }) => {
          const shown = open[name] ?? (search !== "" && results.length === 1);
          return (
            <li key={name}>
              <button
                type="button"
                className="flex w-full cursor-pointer flex-wrap items-baseline justify-between gap-x-3 gap-y-1 p-2 text-left hover:bg-white/[0.03]"
                aria-expanded={shown}
                onClick={() => setOpen({ ...open, [name]: !shown })}
              >
                <span className="font-semibold text-[var(--tfmc-cream)]">{name}</span>
                <span className="text-xs">{sources.map(({ activity }) => activity.name).join(", ")}</span>
              </button>
              {shown && (
                <div className="space-y-4 px-2 pb-4">
                  {links[name] && (
                    <Link className={`block ${accent}`} href={links[name]}>
                      About {name}
                    </Link>
                  )}
                  {sources.map(({ activity, rows }) => (
                    <section key={activity.name}>
                      <h2 className="font-semibold">
                        <Link className={accent} href={activity.href}>
                          {activity.name}
                        </Link>
                      </h2>
                      <ul className="mt-1 divide-y divide-[var(--tfmc-border)]">
                        {rows.map((row, index) => {
                          const many = !option && Array.isArray(row.chance);
                          const where =
                            row.places.length === activity.places.length
                              ? activity.places.length > 1 && `Any ${activity.placeLabel.toLowerCase()}`
                              : row.places.map((place) => activity.places[place].name).join(" · ");
                          return (
                            <li
                              key={index}
                              className={`grid items-center gap-2 py-2 ${many ? "sm:grid-cols-[2fr_3fr]" : "grid-cols-[1fr_auto]"}`}
                            >
                              <div className="min-w-0">
                                {where && <span>{where}</span>}
                                <span className="block text-xs">{unit(activity, row)}</span>
                                <RowDetails
                                  links={links}
                                  row={many && Array.isArray(row.amount) ? { ...row, amount: "" } : row}
                                  option={Number(option)}
                                  place={many ? undefined : activity.places[row.places[0]]}
                                />
                              </div>
                              {many ? (
                                <OddsGrid row={row} options={activity.options} place={activity.places[row.places[0]]} />
                              ) : (
                                <div className="text-right tabular-nums">
                                  <Odds row={row} option={Number(option)} />
                                </div>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
