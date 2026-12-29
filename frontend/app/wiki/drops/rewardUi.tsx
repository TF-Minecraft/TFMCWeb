import type { RewardActivity, RewardRow } from "../data/rewards";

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

/** "1, 2, 3, 4" reads better as "1–4". Lists with gaps stay as they are. */
export function amountText(amount: string): string {
  const values = amount.split(", ").map(Number);
  const run = values.length > 2 && values.every((value, index) => value === values[0] + index);
  return run ? `${values[0]}–${values[values.length - 1]}` : amount;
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
  if (row.chance === undefined) return <span>Varies</span>;
  const chance = at(row.chance, option);
  if (!chance) return <span aria-label="Unavailable">N/A</span>;
  const tries = 100 / chance;
  return (
    <>
      <strong className="text-[var(--tfmc-cream)]">{percent.format(chance)}%</strong>
      <span className="block text-xs">
        {chance === 100 ? "Every time" : `About 1 in ${(tries < 100 ? oneDecimal : whole).format(tries)}`}
      </span>
    </>
  );
}

export function RowDetails({ row, option }: { row: RewardRow; option: number }) {
  const amount = at(row.amount, option);
  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
      {amount && <span>Amount {amountText(amount)}</span>}
      {row.game && <span className={badge}>Game</span>}
      {row.needs && <span className={badge}>Needs {row.needs}</span>}
      {row.without && <span className={badge}>Only without {row.without}</span>}
    </div>
  );
}

/** One column per option, for side by side comparisons. */
export function OddsGrid({ row, options }: { row: RewardRow; options: string[] }) {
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
