"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import type { RewardActivity } from "../data/rewards";
import {
  accent,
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

/** The reward picker every activity page shares. Rows keep the same order whatever is selected. */
export default function RewardGuide({
  activity,
  links,
  children,
}: {
  activity: RewardActivity;
  links: Record<string, string>;
  /** What the chances on this page mean. */
  children?: ReactNode;
}) {
  const { places, options, groups, rows, placeLabel, optionLabel } = activity;
  const [place, setPlace] = useState(() =>
    Math.max(
      0,
      places.findIndex(({ name }) => name === activity.start),
    ),
  );
  const [option, setOption] = useState(0);
  const [perk, setPerk] = useState("");
  const [filter, setFilter] = useState("");
  const [compare, setCompare] = useState(false);

  const types = [...new Set(places.map(({ type }) => type))];
  const placeOptions = (type?: string) =>
    places.map(
      (item, index) =>
        item.type === type && (
          <option key={item.name} value={index}>
            {item.name}
          </option>
        ),
    );
  const matches = rows
    .filter(
      (row) =>
        row.places.includes(place) &&
        (compare || hasOption(row, option)) &&
        matchesPerk(row, perk) &&
        row.item.toLowerCase().includes(filter.trim().toLowerCase()),
    )
    .sort((a, b) => a.item.localeCompare(b.item, "en"));

  return (
    <div className="mt-4 text-sm text-[var(--tfmc-mist)]">
      <div className="rounded-lg border border-[var(--tfmc-border)] p-3 sm:p-4">
        <div className="flex flex-wrap justify-between gap-2 text-xs">
          <span>Act 1</span>
          <span>
            Checked on Main <time dateTime={activity.verified}>{activity.verified}</time>
          </span>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {places.length > 1 && (
            <label className="min-w-0">
              {placeLabel}
              <select className={field} value={place} onChange={(event) => setPlace(Number(event.target.value))}>
                {types.map((type) =>
                  type ? (
                    <optgroup key={type} label={type}>
                      {placeOptions(type)}
                    </optgroup>
                  ) : (
                    placeOptions()
                  ),
                )}
              </select>
            </label>
          )}
          {options.length > 0 && (
            <label className="min-w-0">
              {optionLabel}
              <select className={field} value={option} onChange={(event) => setOption(Number(event.target.value))}>
                {options.map((name, index) => (
                  <option key={name} value={index}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <PerkSelect perks={perksOf(activity)} value={perk} onChange={setPerk} />
          <label className="min-w-0">
            Find an item
            <input
              type="search"
              className={field}
              placeholder="Type an item name"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            />
          </label>
        </div>
        {children && <div className="mt-3 space-y-2">{children}</div>}
        <ReadingChances />
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          {options.length > 0 ? (
            <button
              type="button"
              className={accent}
              aria-expanded={compare}
              aria-controls="rewards-list"
              onClick={() => setCompare(!compare)}
            >
              {compare ? "Stop comparing" : `Compare ${optionLabel === "Rod" ? "rods" : optionLabel.toLowerCase()}`}
            </button>
          ) : (
            <span />
          )}
          <span role="status">
            {matches.length} {matches.length === 1 ? "item" : "items"}
          </span>
        </div>
      </div>
      <div id="rewards-list" className="mt-3">
        {!matches.length && <p>Nothing here matches that name.</p>}
        {groups.map((group) => {
          const inGroup = matches.filter((row) => row.group === group);
          if (!inGroup.length) return null;
          const units = new Set(inGroup.map((row) => row.per));
          return (
            <section key={group} className="mt-4">
              <div className="flex justify-between gap-2 px-2 py-2 font-semibold text-[var(--tfmc-cream)]">
                <h3 className="text-base text-[var(--tfmc-accent)]">{group}</h3>
                <span>{units.size === 1 ? `Chance per ${inGroup[0].per}` : "Chance"}</span>
              </div>
              <ul className="divide-y divide-[var(--tfmc-border)] border-y border-[var(--tfmc-border)]">
                {inGroup.map((row) => {
                  const compared = compare && Array.isArray(row.chance);
                  return (
                    <li
                      key={`${row.item}|${row.per}|${row.needs ?? ""}`}
                      className={`grid items-center gap-2 p-2 odd:bg-white/[0.03] ${compared ? "sm:grid-cols-[2fr_3fr]" : "grid-cols-[1fr_auto]"}`}
                    >
                      <div className="min-w-0">
                        {links[row.item] ? (
                          <Link className={accent} href={links[row.item]}>
                            {row.item}
                          </Link>
                        ) : (
                          <span className="text-[var(--tfmc-cream)]">{row.item}</span>
                        )}
                        <RowDetails
                          row={compared && Array.isArray(row.amount) ? { ...row, amount: "" } : row}
                          option={option}
                        />
                      </div>
                      {compared ? (
                        <OddsGrid row={row} options={options} />
                      ) : (
                        <div className="text-right tabular-nums">
                          <Odds row={row} option={option} />
                          {units.size > 1 && <span className="block text-xs">per {row.per}</span>}
                        </div>
                      )}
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
