"use client";

import Link from "next/link";
import { useState } from "react";
import fishing from "../data/generated/fishing.json";

const categories = ["Fish", "Local finds", "Items", "Treasure"] as const;
const rods = ["Iron", "Steel", "Abyssalite"] as const;
type Rod = (typeof rods)[number];
type Catch = keyof typeof fishing.rewards;
type Pool = { biomes: string[]; rods: Record<Rod, Partial<Record<Catch, number>>> };
const pools: Pool[] = fishing.pools;
const waters = ["Oceans", "Rivers and beaches", "Inland"].map((label) => ({
  label,
  biomes: pools
    .flatMap(({ biomes }) => biomes)
    .filter(
      (name) =>
        (name.includes("Ocean") ? "Oceans" : ["River", "Beach"].includes(name) ? "Rivers and beaches" : "Inland") ===
        label,
    )
    .sort(),
}));
const field =
  "mt-1 block w-full min-w-0 rounded border border-[var(--tfmc-border)] bg-[var(--tfmc-forest-deep)] p-2 text-base text-[var(--tfmc-cream)]";
const accent = "cursor-pointer text-[var(--tfmc-accent)] hover:underline";
const percent = new Intl.NumberFormat("en-US", { maximumFractionDigits: 5 });
const frequency = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

function Odds({ rate }: { rate?: number }) {
  if (!rate) return <span aria-label="Unavailable">N/A</span>;
  return (
    <>
      <strong className="text-[var(--tfmc-cream)]">{percent.format(rate)}%</strong>
      <span className="block text-xs">About 1 in {frequency.format(100 / rate)}</span>
    </>
  );
}

export default function CatchGuide({ links }: { links: Record<string, string> }) {
  const [rod, setRod] = useState<Rod>("Iron");
  const [biome, setBiome] = useState("Ocean");
  const [filter, setFilter] = useState("");
  const [compare, setCompare] = useState(false);
  const { rods: rates } = pools.find((pool) => pool.biomes.includes(biome))!;
  const shown = compare ? rods : [rod];
  const matches = (Object.keys(fishing.rewards) as Catch[])
    .filter((name) => shown.some((key) => rates[key][name]) && name.toLowerCase().includes(filter.trim().toLowerCase()))
    .sort((a, b) => a.localeCompare(b, "en"));
  return (
    <div className="mt-4 text-sm text-[var(--tfmc-mist)]">
      <div className="rounded-lg border border-[var(--tfmc-border)] p-3 sm:p-4">
        <div className="flex flex-wrap justify-between gap-2 text-xs">
          <span>Act 1</span>
          <span>
            Checked on Main <time dateTime={fishing.verified}>{fishing.verified}</time>
          </span>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <label className="min-w-0">
            Rod
            <select className={field} value={rod} onChange={(event) => setRod(event.target.value as Rod)}>
              {rods.map((key) => (
                <option key={key} value={key}>
                  {key} Rod
                </option>
              ))}
            </select>
          </label>
          <label className="min-w-0">
            Biome
            <select className={field} value={biome} onChange={(event) => setBiome(event.target.value)}>
              {waters.map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.biomes.map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label className="min-w-0">
            Find a catch
            <input
              type="search"
              className={field}
              placeholder="Type a name"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            />
          </label>
        </div>
        <p className="mt-3">
          A plain Minecraft fishing rod counts as an Iron Rod. A hook shortens the wait without changing what bites.
        </p>
        <p className="mt-2">
          For catches marked <strong>Game</strong>, you still have to win the game. The chance per bite covers all the
          amounts shown.
        </p>
        <details className="mt-2">
          <summary className={accent}>Why haven’t I caught it yet?</summary>
          <p className="mt-2">
            “1 in 100” is an average. Even after 100 bites, about 37 in 100 players still won’t have seen that catch.
            Each bite is a fresh chance, so a bad run doesn’t change the next one.
          </p>
        </details>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            className={accent}
            aria-expanded={compare}
            aria-controls="catches"
            onClick={() => setCompare(!compare)}
          >
            {compare ? "Show selected rod only" : "Compare the rods"}
          </button>
          <span role="status">
            {matches.length} {matches.length === 1 ? "catch" : "catches"}
          </span>
        </div>
      </div>
      <div id="catches" className="mt-3">
        {!matches.length ? (
          <p>{compare ? "Nothing by that name bites here." : "Nothing by that name bites here with this rod."}</p>
        ) : (
          categories.map((category) => {
            const names = matches.filter((name) => fishing.rewards[name].category === category);
            if (!names.length) return null;
            return (
              <section key={category} className="mt-4">
                <div className="flex justify-between px-2 py-2 font-semibold text-[var(--tfmc-cream)]">
                  <h3 className="text-base text-[var(--tfmc-accent)]">{category}</h3>
                  <span>Chance per bite</span>
                </div>
                <ul className="divide-y divide-[var(--tfmc-border)] border-y border-[var(--tfmc-border)]">
                  {names.map((name) => {
                    const { game, amounts } = fishing.rewards[name];
                    return (
                      <li
                        key={name}
                        className={`grid items-center gap-2 p-2 odd:bg-white/[0.03] ${compare ? "sm:grid-cols-[2fr_3fr]" : "grid-cols-[1fr_auto]"}`}
                      >
                        <div className="min-w-0">
                          {links[name] ? (
                            <Link className={accent} href={links[name]}>
                              {name}
                            </Link>
                          ) : (
                            <span className="text-[var(--tfmc-cream)]">{name}</span>
                          )}
                          <div className="mt-1 text-xs">
                            Amount {amounts.join(", ")}
                            {game && (
                              <span className="ml-2 rounded border border-[var(--tfmc-border)] px-1.5 py-0.5">
                                Game
                              </span>
                            )}
                          </div>
                        </div>
                        <div
                          className={`grid gap-1 tabular-nums ${compare ? "grid-cols-3 text-center sm:text-right" : "text-right"}`}
                        >
                          {shown.map((key) => (
                            <div key={key} className="min-w-0 [overflow-wrap:anywhere]">
                              {compare && <span className="block text-xs">{key}</span>}
                              <Odds rate={rates[key][name]} />
                            </div>
                          ))}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })
        )}
      </div>
    </div>
  );
}
