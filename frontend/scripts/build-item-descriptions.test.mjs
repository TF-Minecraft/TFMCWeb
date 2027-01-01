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
    const medicinesSource = `
MINOR_FOCUS_POTION:
    lore:
    - 'Restores 50 Mental Points.'

KEEP_MEDICINE:
    lore:
    - 'Plain medicine tooltip'
`;
    const toolsSource = `
FORGING_HAMMER:
    lore:
    - 'Left Click to peform a regular hammer hit.'

KEEP_TOOL:
    lore:
    - 'Plain tool tooltip'
`;
    const used = new Set([
      "mmoitem:MEDICINES:MINOR_FOCUS_POTION",
      "mmoitem:MEDICINES:KEEP_MEDICINE",
      "mmoitem:TOOLS:FORGING_HAMMER",
      "mmoitem:TOOLS:KEEP_TOOL",
    ]);

    expect(supersededLore.has("MINOR_FOCUS_POTION")).toBe(true);
    expect(supersededLore.has("FORGING_HAMMER")).toBe(true);
    expect(parseItemDescriptions(medicinesSource, "medicines", used)).toEqual({
      "mmoitem:MEDICINES:KEEP_MEDICINE": ["Plain medicine tooltip"],
    });
    expect(parseItemDescriptions(toolsSource, "tools", used)).toEqual({
      "mmoitem:TOOLS:KEEP_TOOL": ["Plain tool tooltip"],
    });
  });
});
