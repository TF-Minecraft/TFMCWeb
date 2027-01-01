"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { RankText } from "@/app/components/wiki";
import type { Perk, PerkProfession } from "../data/perks";
import { accent, checkedOn, field } from "../drops/rewardUi";

type Props = {
  professions: readonly PerkProfession[];
  topics: Record<string, string>;
  verified: string;
  /** Points for each perk together with everything it needs first, by perk id. */
  totals: Record<string, number>;
};

const points = (count: number) => `${count} ${count === 1 ? "point" : "points"}`;
const badge = "rounded border border-[var(--tfmc-border)] px-1.5 py-0.5 text-xs";

export default function PerkList({ professions, topics, verified, totals }: Props) {
  const [query, setQuery] = useState("");
  const [professionId, setProfessionId] = useState("");
  const [topic, setTopic] = useState("");
  const [firstOnly, setFirstOnly] = useState(false);
  const [linked, setLinked] = useState("");

  function clear() {
    setQuery("");
    setProfessionId("");
    setTopic("");
    setFirstOnly(false);
  }

  // A link to a perk has to work while the filters hide it. Next.js follows links on the same page without a
  // hashchange event and without updating :target, so clicks are handled here too.
  useEffect(() => {
    function show(hash: string) {
      const id = hash.slice(1);
      const isPerk = Object.hasOwn(totals, id);
      setLinked(isPerk ? id : "");
      if (!isPerk) return;
      clear();
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView());
    }
    function onClick(event: MouseEvent) {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element && event.target.closest("a");
      if (anchor && anchor.pathname === window.location.pathname) show(anchor.hash);
    }
    const onHash = () => show(window.location.hash);
    onHash();
    window.addEventListener("hashchange", onHash);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("hashchange", onHash);
      document.removeEventListener("click", onClick);
    };
  }, [totals]);

  const search = query.trim().toLowerCase();
  const has = (text: string) => text.toLowerCase().includes(search);
  /** Unlocks to point out when the perk's own text doesn't explain why it matched. */
  const found = (perk: Perk) => (!search || has(perk.name) || has(perk.does) ? [] : perk.unlocks.filter(has));

  const groups = professions
    .filter(({ id }) => !professionId || id === professionId)
    .map((profession) => ({
      ...profession,
      perks: profession.perks.filter(
        (perk) =>
          (!topic || perk.topic === topic) &&
          (!firstOnly || !perk.needs) &&
          (has(perk.name) || has(perk.does) || found(perk).length > 0),
      ),
    }))
    .filter(({ perks }) => perks.length);
  const count = groups.reduce((sum, { perks }) => sum + perks.length, 0);

  return (
    <div className="mt-4 text-sm text-[var(--tfmc-mist)]">
      <div className="rounded-lg border border-[var(--tfmc-border)] p-3 sm:p-4">
        <p className="text-right text-xs">
          Perks checked on <time dateTime={verified}>{checkedOn(verified)}</time>
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <label className="min-w-0">
            Find a perk or an item
            <input
              type="search"
              className={field}
              placeholder="Steel Pickaxe"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <label className="min-w-0">
            Profession
            <select className={field} value={professionId} onChange={(event) => setProfessionId(event.target.value)}>
              <option value="">All professions</option>
              {professions.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="min-w-0">
            What it is for
            <select className={field} value={topic} onChange={(event) => setTopic(event.target.value)}>
              <option value="">Everything</option>
              {Object.entries(topics).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="mt-3 flex cursor-pointer items-center gap-2 py-1">
          <input
            type="checkbox"
            className="size-4 shrink-0 accent-[var(--tfmc-accent)]"
            checked={firstOnly}
            onChange={(event) => setFirstOnly(event.target.checked)}
          />
          Only perks that need no other perk first
        </label>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <button type="button" className={accent} onClick={clear}>
            Clear filters
          </button>
          <span role="status">
            {count} {count === 1 ? "perk" : "perks"}
          </span>
        </div>
      </div>
      {!count && <p className="mt-3">Nothing matches. Try another word or clear the filters.</p>}
      {groups.map(({ id, name, perks }) => (
        <section key={id} aria-labelledby={`perks-${id}`}>
          <h3
            id={`perks-${id}`}
            className="mt-6 scroll-mt-[calc(var(--tfmc-sticky-top)+1rem)] font-[family-name:var(--font-fraunces)] text-lg text-[var(--tfmc-cream)]"
          >
            {name}
          </h3>
          <ul className="mt-2 divide-y divide-[var(--tfmc-border)] border-y border-[var(--tfmc-border)]">
            {perks.map((perk) => {
              const matches = found(perk);
              // `relative` keeps the sr-only text inside the scrolling page area, or it stretches the document.
              return (
                <li
                  key={perk.id}
                  id={perk.id}
                  className={`relative scroll-mt-[calc(var(--tfmc-sticky-top)+1rem)] px-2 py-3 ${perk.id === linked ? "bg-white/[0.06]" : ""}`}
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <h4 className="font-semibold text-[var(--tfmc-cream)]">{perk.name}</h4>
                    <span className="shrink-0 tabular-nums text-[var(--tfmc-cream)]">{points(perk.cost)}</span>
                  </div>
                  {perk.needs && (
                    <p className="text-xs">
                      Needs {perk.needs} first. {points(totals[perk.id])} in all.
                    </p>
                  )}
                  <p className="mt-1">
                    <RankText text={perk.does} />
                  </p>
                  {perk.later && (
                    <p className="mt-1">
                      <span className={badge}>
                        {typeof perk.later === "string" ? perk.later : "No use yet: mythril comes in a later act"}
                      </span>
                    </p>
                  )}
                  {matches.length > 0 && (
                    <p className="mt-1 text-[var(--tfmc-cream)]">
                      Unlocks {matches.slice(0, 5).join(", ")}
                      {matches.length > 5 && ` and ${matches.length - 5} more`}
                    </p>
                  )}
                  <div className="mt-1 flex flex-wrap items-start gap-x-4 gap-y-1">
                    {perk.unlocks.length > 1 && (
                      <details className="min-w-0 open:w-full" data-wiki-search-exclude>
                        <summary className={accent}>
                          Everything it unlocks
                          <span className="sr-only"> with {perk.name}</span> ({perk.unlocks.length})
                        </summary>
                        <p className="mt-1">{perk.unlocks.join(", ")}</p>
                      </details>
                    )}
                    <Link href={perk.page} className={accent}>
                      Read more
                      <span className="sr-only"> about {perk.name}</span>
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
