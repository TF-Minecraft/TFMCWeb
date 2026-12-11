import { describe, expect, it } from "vitest";

import { formatArrows, parseInline, parsePost } from "./post";

describe("formatArrows", () => {
  it("turns Discord ASCII arrows into typographic arrows", () => {
    expect(formatArrows("cooldown 20 --> 17 s")).toBe("cooldown 20 \u2192 17 s");
  });
});

describe("parseInline", () => {
  it("splits bold, italic, inline code, and safe links", () => {
    expect(
      parseInline("Use `/class` for **Mage** *now* (20 --> 17 s) — see [guide](https://tfminecraft.net/wiki)."),
    ).toEqual([
      { type: "text", text: "Use " },
      { type: "code", text: "/class" },
      { type: "text", text: " for " },
      { type: "bold", text: "Mage" },
      { type: "text", text: " " },
      { type: "italic", text: "now" },
      { type: "text", text: " (20 \u2192 17 s) — see " },
      { type: "link", text: "guide", href: "https://tfminecraft.net/wiki" },
      { type: "text", text: "." },
    ]);
  });
});

describe("parsePost", () => {
  it("extracts title, week line, headings, lists and drops the Discord website footer", () => {
    const parsed = parsePost([
      [
        "# Update 5.12",
        "-# Week of 7 December 2026",
        "Public containers now limit daily takes.",
        "",
        "# Gameplay Changes",
        "## Thievery",
        "- **Outsiders** have a daily limit.",
        "  - Includes items taken from public chests.",
        "- **Stocked containers** can't be broken.",
      ].join("\n"),
      [
        "## Exploring",
        "-# Side note.",
        "-# Smaller and technical changes are on the website: <https://www.tfminecraft.net/updates/2026-W50>",
      ].join("\n"),
    ]);

    expect(parsed.title).toBe("Update 5.12");
    expect(parsed.subtitle).toBeNull();
    expect(parsed.weekLine).toBe("Week of 7 December 2026");
    expect(parsed.blocks).toEqual([
      { type: "p", text: "Public containers now limit daily takes." },
      { type: "h1", text: "Gameplay Changes" },
      { type: "h2", text: "Thievery" },
      {
        type: "ul",
        items: [
          {
            text: "**Outsiders** have a daily limit.",
            children: [{ text: "Includes items taken from public chests.", children: [] }],
          },
          { text: "**Stocked containers** can't be broken.", children: [] },
        ],
      },
      { type: "h2", text: "Exploring" },
      { type: "note", text: "Side note." },
    ]);

    const shortFooter = parsePost([
      "# Update 5.13\n-# 18 December 2026\n-# Smaller changes are on the website: <https://www.tfminecraft.net/updates/2026-W51>",
    ]);
    expect(shortFooter.blocks).toEqual([]);

    const readFooter = parsePost([
      "# Update 5.13\n-# 18 December 2026\n-# Read on the website: <https://www.tfminecraft.net/updates/2026-W51>",
    ]);
    expect(readFooter.blocks).toEqual([]);
  });

  it("nests bullets three levels deep and steps back out", () => {
    const parsed = parsePost([
      [
        "- Fishing",
        "  - Rods",
        "    - Oak rods cast further.",
        "    - Iron rods reel faster.",
        "  - Bait lasts longer.",
        "- Cooking",
        "      - Over-indented bullet stays one level below its parent.",
      ].join("\n"),
    ]);

    const leaf = (text: string) => ({ text, children: [] });
    expect(parsed.blocks).toEqual([
      {
        type: "ul",
        items: [
          {
            text: "Fishing",
            children: [
              {
                text: "Rods",
                children: [leaf("Oak rods cast further."), leaf("Iron rods reel faster.")],
              },
              leaf("Bait lasts longer."),
            ],
          },
          { text: "Cooking", children: [leaf("Over-indented bullet stays one level below its parent.")] },
        ],
      },
    ]);
  });
});
