/** The seven classes, and the paths each leads to. */
const PATHS: Record<string, string[]> = {
  warrior: ["berserker", "warlord", "spellblade"],
  paladin: ["crusader", "templar", "cleric"],
  guardian: ["juggernaut", "warden", "runeward"],
  archer: ["ranger", "trapper", "arcane_archer"],
  bard: ["minstrel", "virtuoso", "siren"],
  mage: ["invoker", "conjurer", "battlemage"],
  musketeer: [],
};

/** "arcane_archer" as "Arcane Archer". */
export const className = (id: string) =>
  id.replace(/(^|_)(\w)/g, (_, gap, letter) => (gap && " ") + letter.toUpperCase());

/** Whether there is a picture for it in public/wrapped/classes. */
export const knownClass = (id: string) =>
  Object.entries(PATHS).some(([base, paths]) => base === id || paths.includes(id));

/** Everyone under the class they began with, the largest first. */
export function byClass(classes: { id: string; count: number }[]): { id: string; count: number }[] {
  const of = (ids: string[]) => classes.reduce((sum, { id, count }) => sum + (ids.includes(id) ? count : 0), 0);
  return Object.entries(PATHS)
    .map(([id, paths]) => ({ id, count: of([id, ...paths]) }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count);
}
