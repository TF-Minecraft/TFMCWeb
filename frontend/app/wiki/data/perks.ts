import data from "./generated/perks.json";

export type Perk = {
  id: string;
  name: string;
  cost: number;
  /** The perk you have to own first. */
  needs?: string;
  topic: string;
  does: string;
  /** Guide page about what the perk is for. */
  page: string;
  /** True (default mythril note) or custom note while nothing in the current act can be made with it. */
  later?: boolean | string;
  /** Everything Main checks this perk for, by item name. */
  unlocks: string[];
};

export type PerkProfession = { id: string; name: string; perks: Perk[] };

/** Generated from Main by `scripts/perks/generate.py`. Never edit the JSON by hand. */
export const perkProfessions: PerkProfession[] = data.professions;
export const perkTopics: Record<string, string> = data.topics;
export const perksVerified = data.verified;
/** The most points one character can have in perks, over all three professions. */
export const maxPerkPoints = data.maxPoints;

export const perks: Perk[] = perkProfessions.flatMap((profession) => profession.perks);
const byName = new Map(perks.map((perk) => [perk.name, perk]));

export function getPerk(name: string): Perk {
  const perk = byName.get(name);
  if (!perk) throw new Error(`Unknown perk: ${name}`);
  return perk;
}

export function perkHref(name: string): string | undefined {
  const perk = byName.get(name);
  return perk && `/wiki/professions#${perk.id}`;
}

/** Points for a perk and everything it needs first. */
/** "1 point" or "2 points". */
export function pointsText(count: number): string {
  return `${count} ${count === 1 ? "point" : "points"}`;
}

/** What one perk costs, such as "2 points". */
export function perkPoints(name: string): string {
  return pointsText(getPerk(name).cost);
}

export function totalCost(perk: Perk): number {
  return perk.cost + (perk.needs ? totalCost(getPerk(perk.needs)) : 0);
}

export const allPerksCost = perks.reduce((sum, perk) => sum + perk.cost, 0);

const names = perks
  .map(({ name }) => name)
  .sort((a, b) => b.length - a.length)
  .join("|");

/** Splits text on perk names, so every odd part is one. Only for text where a name can't be an ordinary word. */
export function splitPerkNames(text: string): string[] {
  return text.split(new RegExp(`\\b(${names})\\b`));
}
