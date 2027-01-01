import { describe, expect, it } from "vitest";

import { parseItemDescriptions, supersededLore } from "./build-item-descriptions.mjs";

describe("MMOItems lore description parsing", () => {
  it("keeps inline-commented item IDs isolated and decodes doubled apostrophes", () => {
    const source = `
CLUSTERBOMB: # display name follows in another file
    lore:
    - 'Clusterbomb''s blast radius'
    - '&aSecond line'

HERB_MIXTURE: # this must start a new identity
    lore:
    - 'Herb mixture''s soothing effect'

NO_LORE: # a block without lore must not inherit the previous block
    material: PAPER

OTHER_ITEM: # another valid top-level block
    lore:
    - 'Other item only'
`;
    const used = new Set([
      "mmoitem:ITEMS:CLUSTERBOMB",
      "mmoitem:ITEMS:HERB_MIXTURE",
      "mmoitem:ITEMS:NO_LORE",
      "mmoitem:ITEMS:OTHER_ITEM",
    ]);

    expect(parseItemDescriptions(source, "items", used)).toEqual({
      "mmoitem:ITEMS:CLUSTERBOMB": ["Clusterbomb's blast radius", "Second line"],
      "mmoitem:ITEMS:HERB_MIXTURE": ["Herb mixture's soothing effect"],
      "mmoitem:ITEMS:OTHER_ITEM": ["Other item only"],
    });
  });

  it("omits raw tooltips whose descriptions are maintained on the web side", () => {
    const source = `
MINOR_FOCUS_POTION:
    lore:
    - 'Restores 50 Mental Points.'

FORGING_HAMMER:
    lore:
    - 'Left Click to peform a regular hammer hit.'

OTHER_ITEM:
    lore:
    - 'Plain tooltip'
`;
    const used = new Set([
      "mmoitem:MEDICINES:MINOR_FOCUS_POTION",
      "mmoitem:TOOLS:FORGING_HAMMER",
      "mmoitem:ITEMS:OTHER_ITEM",
    ]);

    expect(supersededLore.has("MINOR_FOCUS_POTION")).toBe(true);
    expect(supersededLore.has("FORGING_HAMMER")).toBe(true);
    expect(parseItemDescriptions(source, "items", used)).toEqual({
      "mmoitem:ITEMS:OTHER_ITEM": ["Plain tooltip"],
    });
  });
});
