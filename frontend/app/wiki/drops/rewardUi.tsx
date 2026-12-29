import Link from "next/link";
import type { RewardActivity, RewardPlace, RewardRow } from "../data/rewards";

export const field =
  "mt-1 block w-full min-w-0 rounded border border-[var(--tfmc-border)] bg-[var(--tfmc-forest-deep)] p-2 text-base text-[var(--tfmc-cream)]";
export const accent = "cursor-pointer text-[var(--tfmc-accent)] hover:underline";
const badge = "rounded border border-[var(--tfmc-border)] px-1.5 py-0.5";

const percent = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 3 });
const oneDecimal = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** The value for one option. Rows without an option list are the same for all of them. */
export function at<T>(value: T | (T | null)[] | undefined, option: number): T | null | undefined {
  return Array.isArray(value) ? value[option] : value;
}

/** "1, 2, 3, 4" reads better as "1–4". The text names the step and any amount inside the range that can't happen. */
export function amountText(amount: string): string {
  const values = amount.split(", ").map(Number);
  if (values.length < 3) return amount;
  const first = values[0];
  const last = values[values.length - 1];
  const step = values[1] - first;
  const missing: number[] = [];
  for (let value = first; value <= last; value += step) if (!values.includes(value)) missing.push(value);
  if (!values.every((value) => (value - first) % step === 0)) return amount;
  if (missing.length > (values.length > 5 ? 1 : 0)) return amount;
  return `${first}–${last}${step > 1 ? ` in steps of ${step}` : ""}${missing.length ? `, never ${missing[0]}` : ""}`;
}

export function chanceText(chance: number): string {
  return `${percent.format(chance)}%`;
}

export function checkedOn(date: string): string {
  return new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** "5 h 48 min" */
export function duration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  return [hours && `${hours} h`, minutes % 60 && `${minutes % 60} min`].filter(Boolean).join(" ");
}

/** How much of one item a Resource Node makes in a cycle, on average. */
export function perCycle(row: RewardRow, place: RewardPlace, option: number): string | null {
  const chance = at(row.chance, option);
  const items = place.items?.[option];
  if (!chance || !items) return null;
  if (chance === 100) return `${items} per cycle`;
  const average = (items * chance) / 100;
  return average < 1
    ? `about 1 every ${oneDecimal.format(1 / average)} cycles`
    : `about ${oneDecimal.format(average)} per cycle`;
}

/** True for rows the search text matches, by the row's name or by an item it stands for. */
export function matchesText(row: RewardRow, text: string): boolean {
  return [row.item, ...(row.covers ?? [])].some((name) => name.toLowerCase().includes(text.trim().toLowerCase()));
}

export function hasOption(row: RewardRow, option: number): boolean {
  return !Array.isArray(row.chance) || row.chance[option] !== null;
}

/** Perks are only a choice where they change drops. Keys and node fittings stay plain badges. */
export function perksOf(activity: RewardActivity): string[] {
  if (activity.optionLabel !== "Fortune") return [];
  return [...new Set(activity.rows.flatMap((row) => row.needs ?? []))].sort();
}

export const NO_PERK = "none";
export function matchesPerk(row: RewardRow, perk: string): boolean {
  return !perk || (perk === NO_PERK ? !row.needs : row.needs === perk);
}

export function PerkSelect({
  perks,
  value,
  onChange,
}: {
  perks: string[];
  value: string;
  onChange: (perk: string) => void;
}) {
  if (!perks.length) return null;
  return (
    <label className="min-w-0">
      Perk
      <select className={field} value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">With or without a perk</option>
        <option value={NO_PERK}>No perk needed</option>
        {perks.map((perk) => (
          <option key={perk}>{perk}</option>
        ))}
      </select>
    </label>
  );
}

export function Odds({ row, option }: { row: RewardRow; option: number }) {
  if (row.chance === undefined) return <span>{row.group === "Chest loot" ? "Varies" : "Kept secret"}</span>;
  const chance = at(row.chance, option);
  if (!chance) return <span aria-label="Unavailable">N/A</span>;
  const tries = 100 / chance;
  return (
    <>
      <strong className="text-[var(--tfmc-cream)]">{chanceText(chance)}</strong>
      <span className="block text-xs">
        {chance === 100 ? "Every time" : `About 1 in ${(tries < 100 ? oneDecimal : whole).format(tries)}`}
      </span>
    </>
  );
}

/** A perk or a fitting a row needs, linked when `links` knows a page for it. */
function Need({ name, links }: { name: string; links?: Record<string, string> }) {
  return links?.[name] ? (
    <Link className={accent} href={links[name]}>
      {name}
    </Link>
  ) : (
    name
  );
}

export function RowDetails({
  row,
  option,
  place,
  links,
}: {
  row: RewardRow;
  option: number;
  place?: RewardPlace;
  links?: Record<string, string>;
}) {
  const amount = at(row.amount, option);
  const cycle = place && perCycle(row, place, option);
  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
      {amount && <span>Amount {amountText(amount)}</span>}
      {cycle && <span className="first-letter:uppercase">{cycle}</span>}
      {row.sizes && (
        <span>
          {Object.entries(row.sizes)
            .map(([size, count]) => `${size} cache: ${count}`)
            .join(" · ")}
        </span>
      )}
      {row.game && <span className={badge}>Game</span>}
      {row.needs && (
        <span className={badge}>
          Needs <Need name={row.needs} links={links} />
        </span>
      )}
      {row.without && (
        <span className={badge}>
          Only without <Need name={row.without} links={links} />
        </span>
      )}
    </div>
  );
}

/** One column per option, for side by side comparisons. */
export function OddsGrid({ row, options, place }: { row: RewardRow; options: string[]; place?: RewardPlace }) {
  const ownAmounts = Array.isArray(row.amount);
  return (
    <div className="grid grid-cols-3 gap-x-1 gap-y-3 text-center tabular-nums sm:text-right">
      {options.map((name, option) => (
        <div key={name} className="min-w-0 [overflow-wrap:anywhere]">
          <span className="block text-xs">{name}</span>
          <Odds row={row} option={option} />
          {ownAmounts && at(row.amount, option) && (
            <span className="block text-xs">Amount {amountText(at(row.amount, option)!)}</span>
          )}
          {place && perCycle(row, place, option) && (
            <span className="block text-xs first-letter:uppercase">{perCycle(row, place, option)}</span>
          )}
        </div>
      ))}
    </div>
  );
}

export function ReadingChances() {
  return (
    <details className="mt-2">
      <summary className={accent}>How to read the chances</summary>
      <p className="mt-2">
        The percentage is your chance of getting at least one each time you try. One try is a single action, such as
        mining a block or opening a cache. The amount is how many you get when it drops. If you see several numbers, you
        can get any of those amounts. Denars drop as coins on the ground, and their amount can be anything in the range
        shown, decimals included.
      </p>
      <p className="mt-2">
        Every try is separate. At 1 in 100, about 37 in 100 players still have none after 100 tries. A block takes
        seconds and a cache takes a long walk, so a higher chance in another activity doesn’t mean you get the item
        faster.
      </p>
    </details>
  );
}
