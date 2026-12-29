import { WOOD_OPTIONS } from "./constants";

export type IngredientRow = { id: string; amount: number };
export type EffectRow = { type: string; level: number; duration: number };

/** What the brew form holds for a recipe. */
export type DrinkFormValues = {
  name: string;
  nameBad: string;
  nameGood: string;
  ingredients: IngredientRow[];
  cookingTime: number;
  distillRuns: number;
  distillTime: number;
  wood: string;
  age: number;
  difficulty: number;
  alcohol: number;
  loreLines: string[];
  message: string;
  messageColours: string[];
  glint: boolean;
  effects: EffectRow[];
  /** Null for a drink with its own texture. */
  color: string | null;
};

export const NEW_DRINK: DrinkFormValues = {
  name: "",
  nameBad: "",
  nameGood: "",
  ingredients: [],
  cookingTime: 5,
  distillRuns: 0,
  distillTime: 40,
  wood: "2",
  age: 0,
  difficulty: 3,
  alcohol: 0,
  loreLines: [],
  message: "",
  messageColours: [],
  glint: false,
  effects: [],
  color: "#C45A12",
};

type Recipe = Record<string, unknown>;

const text = (value: unknown) => (typeof value === "string" ? value : "");

function whole(value: unknown, fallback: number): number {
  const n = Number(value);
  return value !== null && value !== "" && Number.isFinite(n) ? Math.trunc(n) : fallback;
}

function rows(value: unknown): Recipe[] {
  return Array.isArray(value) ? value.filter((row) => row && typeof row === "object") : [];
}

const loreText = (line: unknown) => (typeof line === "string" ? line : text((line as { text?: unknown } | null)?.text));

/** A live drink's recipe as the form shows it. */
export function drinkFormValues(name: string, recipe: Recipe): DrinkFormValues {
  const [nameBad = "", , nameGood = ""] = text(recipe.names).split("/");
  // Older recipes store the wood's name, newer ones its BreweryX index.
  const runs = whole(recipe.distill_runs, 0);
  const wood = String(recipe.wood ?? "0").toLowerCase();
  const option = WOOD_OPTIONS.find((w) => w.id === wood || w.label.toLowerCase().replace(/ /g, "_") === wood);
  return {
    name,
    nameBad,
    nameGood,
    ingredients: rows(recipe.ingredients).map((row) => ({ id: text(row.id), amount: whole(row.amount, 1) })),
    cookingTime: whole(recipe.cooking_time, 0),
    distillRuns: runs,
    // 0 is a distilled drink's own choice; an undistilled one has none yet.
    distillTime: runs ? whole(recipe.distill_time, 0) : NEW_DRINK.distillTime,
    wood: option?.id ?? "0",
    age: whole(recipe.age, 0),
    difficulty: whole(recipe.difficulty, 1),
    alcohol: whole(recipe.alcohol, 0),
    loreLines: (Array.isArray(recipe.lore) ? recipe.lore : []).map(loreText).filter(Boolean),
    message: text(recipe.drink_message),
    messageColours: Array.isArray(recipe.drink_message_colours) ? recipe.drink_message_colours.map(String) : [],
    glint: recipe.glint === true,
    effects: rows(recipe.effects).map((row) => ({
      type: text(row.type) || text(row.name),
      level: whole(row.level, 1),
      duration: whole(row.duration, 1),
    })),
    color: text(recipe.color) || null,
  };
}

/** Lore lines with the colours an unchanged line already had, which the editor doesn't show. */
export function keepLoreColours(lines: string[], recipe: Recipe): Array<string | { text: string; colours: string[] }> {
  const before = rows(recipe.lore);
  return lines.map((line) => {
    const colours = before.find((row) => row.text === line)?.colours;
    return Array.isArray(colours) && colours.length ? { text: line, colours: colours.map(String) } : line;
  });
}
