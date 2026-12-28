import { readdirSync, readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { bars, CAP, setLine } from "../../app/components/wrapped/stage/glyphs";
import { killer, playerPages, serverPages, type SetsModule } from "../../app/components/wrapped/chapters";
import { byClass, className, knownClass } from "./classes";
import type { Edition, Made, PlayerPage, ServerPage, Supporter, WorldMap } from "./types";

const sets = {} as SetsModule;
const edition: Edition = {
  id: "e",
  title: "The First 100 Days",
  opened: "2026-09-19",
  through: "2026-12-27",
  days: 100,
  released: true,
  places_from: null,
  money_from: null,
  cell: 128,
};
const shared: PlayerPage = {
  name: "Ann",
  archetype: { id: "miner", title: "The Deep Delver", line: "Down." },
  time: { online: 700, active: 600, sessions: 4, days: 3 },
  travel: { foot: 12, horse: 0, water: 0, climb: 0 },
  mined: { total: 9, top: [{ id: "stone", label: "Stone", count: 9 }] },
  placed: 0,
  fights: { mobs: 0, players: 0, deaths: 0, top: [], nemesis: null },
  talk: { rp: 1, ooc: 0, action: 0, shout: 0, whisper: 0 },
  craft: { alloys: 0, items: 0, strikes: 0 },
  fish: 0,
  voyages: { total: 0, top: [] },
  typical: {},
  ranks: {},
  shelf: [{ id: "x", title: "Felling trees", unit: "logs", value: 5, rank: 2, of: 9 }],
};

const lines = (pages: ReturnType<typeof playerPages>) => pages.flatMap((page) => page.title.map(({ text }) => text));

describe("wrapped chapters", () => {
  it("keeps private chapters off a shared page and speaks of its player", () => {
    const pages = playerPages({ sets, edition, page: shared, map: null, offsetMinutes: 0 });
    expect(pages.map(({ id }) => id)).toEqual(["time", "talk", "road", "mined", "signature", "finale"]);
    expect(lines(pages)).toContain("THEY BROKE");
    expect(lines(pages).join(" ")).not.toContain("YOU");
    expect(pages.find(({ id }) => id === "talk")?.title.at(-1)?.text).toBe("LINE IN CHARACTER");
    expect(pages.at(-1)?.title.map(({ text }) => text)).toEqual(["THEY ARE THE", "DEEP", "DELVER"]);
  });

  it("only sets words the logo's letters can spell", () => {
    const page: PlayerPage = {
      ...shared,
      uuid: "u",
      arrived: { day: "2026-09-20", before: 3, of: 9 },
      calendar: [0, 600],
      busiest: { day: "2026-09-20", minutes: 600 },
      hours: Array.from({ length: 24 }, (_, hour) => hour),
      cells: [[1, 1, 5]],
      cast: [
        {
          name: "Bryn",
          race: "elf",
          class: "arcane_archer",
          minutes: 600,
          met: 3,
          traits: ["Brave"],
          created: "2026-09-20",
          dead: true,
          died: "2026-10-20",
        },
      ],
      people: { met: 1, races: {}, classes: {}, lost: 0, faces: [] },
      lore: { found: 1, of: 80, rarest: [{ name: "X", by: 1 }] },
      alloys: [{ name: "A", look: 0 }],
      money: { earned: 1_234, spent: 0, sold: 0 },
      voyages: { total: 1, top: [{ id: "scout", label: "Scout", count: 1 }] },
      fights: { mobs: 1, players: 0, deaths: 1, top: [], nemesis: { id: "wolf", label: "Wolf", count: 1 } },
      nations: [
        {
          id: "n",
          name: "N",
          rgb: "1,2,3",
          sizes: [1],
          first: "2026-09-19",
          last: "2026-09-19",
          standing: true,
          size: 1,
          peak: 1,
          peak_day: "2026-09-19",
        },
      ],
    };
    const pages = playerPages({ sets, edition, page, map: {} as WorldMap, offsetMinutes: 60 });
    expect(pages).toHaveLength(17);
    const missing = [...new Set(lines(pages).join(""))].filter((char) => char !== " " && bars(char).bars.length === 0);
    expect(missing).toEqual([]);
  });

  it("tells the server's season without a player's name", () => {
    const server = {
      players: 9,
      ranked: 9,
      hours_online: 900,
      hours_active: 800,
      calendar: [1],
      people: [3, 9],
      arrivals: [9],
      voyages: { total: 10, captains: 2, top: [{ id: "scout", label: "Scout", count: 9 }] },
      alloys: { tried: 3, scrap: 2, named: 1, names: [{ name: "Starsteel", look: 2 }] },
      lore: { found: 3, entries: 80, rare: 1, hidden: 9 },
      races: [{ id: "elf", count: 2 }],
      classes: [
        { id: "spellblade", count: 2 },
        { id: "mage", count: 1 },
      ],
      faces: 2,
      lost: 1,
      busiest: null,
      hours: [...Array(24).keys()],
      cells: [],
      mined: shared.mined,
      placed: 1,
      travel: shared.travel,
      talk: shared.talk,
      craft: shared.craft,
      fish: 1,
      characters: 12,
      fights: { mobs: 1, players: 1, deaths: 3, top: [], killers: [{ id: "player", label: "Player", count: 2 }] },
      money: { earned: 1, spent: 1 },
      nations: { founded: 2, standing: 1, peak: 2, peak_day: null, counts: [2], largest: null },
    } satisfies ServerPage;
    const pages = serverPages(sets, edition, server, {} as WorldMap, 0);
    expect(pages.map(({ id }) => id)).toContain("alloys");
    expect([...new Set(lines(pages).join(""))].filter((char) => char !== " " && !bars(char).bars.length)).toEqual([]);
  });

  it("makes plurals of what killed people", () => {
    expect(["Player", "Zombie", "Silverfish", "Wolf", "Enderman", "Fox"].map(killer)).toEqual([
      "other players",
      "zombies",
      "silverfish",
      "wolves",
      "endermen",
      "foxes",
    ]);
  });

  it("draws letters on the grid", () => {
    expect(bars("T").bars[0]).toEqual([0, CAP - 1.24, 5, CAP]);
    expect(bars(",").bars.some(([, bottom]) => bottom < 0)).toBe(true);
    expect(setLine("TT").width).toBe(11);
  });

  it("counts a path under the class it began with, and has a picture for each", () => {
    expect(
      byClass([
        { id: "spellblade", count: 2 },
        { id: "mage", count: 3 },
        { id: "warrior", count: 2 },
        { id: "bloodsworn", count: 9 },
      ]),
    ).toEqual([
      { id: "warrior", count: 4 },
      { id: "mage", count: 3 },
    ]);
    expect([className("arcane_archer"), knownClass("arcane_archer"), knownClass("bloodsworn")]).toEqual([
      "Arcane Archer",
      true,
      false,
    ]);
    const pictures = readdirSync("public/wrapped/classes").filter((file) => file.endsWith(".png"));
    expect(pictures).toHaveLength(25);
    for (const file of pictures) expect(knownClass(file.slice(0, -4)), file).toBe(true);
  });

  it("draws blocks from the game's own models", () => {
    const models = JSON.parse(readFileSync("public/wrapped/blocks.json", "utf8"));
    for (const id of "deepslate_iron_ore copper_ore oak_wood stone_bricks sugar_cane potatoes chest spruce_stairs".split(
      " ",
    ))
      expect(models[id]?.elements.length, id).toBeGreaterThan(0);
    // A log's end is not its bark, and a tall plant is two blocks high.
    const [{ faces }] = models.oak_log.elements;
    expect(faces.up.uv).not.toEqual(faces.north.uv);
    expect(Math.max(...models.tall_grass.elements.map(({ to }: { to: number[] }) => to[1]))).toBeGreaterThan(16);
  });

  const cube = { flat: "data:," };
  const supporter: Supporter = {
    rank: "ascended",
    current: true,
    supporters: { ascended: 60, noble: 3 },
    boosts: null,
    items: [],
  };
  const extra = (given: Partial<Supporter>, own = true) =>
    playerPages({
      sets,
      edition,
      page: { ...shared, ...(own && { uuid: "u" }), supporter: { ...supporter, ...given } },
      map: null,
      offsetMinutes: 0,
    }).filter(({ id }) => ["added", "boosts", "supporter"].includes(id));

  it("gives every supporter a chapter of their own", () => {
    const boosts = { boosts: 9, minutes: 540, xp: 81_640, people: 65, from: "2026-09-28" };
    const items: Made[] = [
      { id: "skin:a", name: "Hat", kind: "skin", look: cube },
      { id: "drink:b", name: "Tea", kind: "drink", look: cube },
    ];
    expect(lines(extra({}))).toEqual(["YOU ARE ONE OF", "63", "SUPPORTERS"]);
    expect(lines(extra({ boosts, items }))).toEqual([
      "YOU ADDED",
      "2",
      "THINGS TO THE GAME",
      "YOUR BOOSTS GAVE EVERYONE",
      "82,000",
      "EXTRA XP",
    ]);
    expect(extra({ items })[0].words[0]).toBe("1 skin and 1 drink, made by you.");
    // A boost nobody earned anything in is no chapter.
    expect(extra({ boosts: { ...boosts, xp: 0 } }).map(({ id }) => id)).toEqual(["supporter"]);
  });

  it("does not list a supporter's things on a shared page", () => {
    const items: Made[] = [{ id: "shown", name: "", kind: "skin", look: cube }];
    expect(lines(extra({ items }, false))).toEqual(["THEY ARE ONE OF", "63", "SUPPORTERS"]);
  });

  it("sets the last title in the metal of the rank", () => {
    const rank = (page: PlayerPage) =>
      playerPages({ sets, edition, page, map: null, offsetMinutes: 0 }).at(-1)?.title.at(-1)?.rank;
    expect([rank(shared), rank({ ...shared, supporter })]).toEqual([undefined, "ascended"]);
    expect(rank({ ...shared, supporter: { ...supporter, current: false } })).toBeUndefined();
  });

  it("speaks of a former supporter in the past", () => {
    const [page] = extra({ current: false });
    expect(lines([page])).toEqual(["YOU WERE ONE OF", "63", "SUPPORTERS"]);
    expect(page.words[0]).toBe("Thank you. You helped keep TFMC running.");
  });
});
