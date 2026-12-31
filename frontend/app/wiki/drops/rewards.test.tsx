// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { cacheSizes, getRewardActivity, rewardActivities, rewardItems, type RewardActivityName } from "../data/rewards";
import CacheRewards from "./CacheRewards";
import RewardGuide from "./RewardGuide";
import RewardSearch from "./RewardSearch";
import { amountText, duration } from "./rewardUi";

afterEach(cleanup);
const guide = (name: RewardActivityName, links = {}) =>
  render(<RewardGuide activity={getRewardActivity(name)} links={links} />);
const choose = (label: string, option: string) => {
  const select = screen.getByLabelText<HTMLSelectElement>(label);
  const { value } = within(select).getByRole<HTMLOptionElement>("option", { name: option });
  fireEvent.change(select, { target: { value } });
};
const names = (container: HTMLElement) =>
  [...container.querySelectorAll("#rewards-list li")].map((el) => el.querySelector("span")?.textContent);
const groups = (container: HTMLElement) =>
  [...container.querySelectorAll("#rewards-list h3")].map((el) => el.textContent);

it("keeps groups and catches in the same order when comparing rods", () => {
  const { container } = guide("Fishing");
  const iron = names(container);
  expect(groups(container)).toEqual(["Fish", "Items", "Treasure"]);
  expect(iron.slice(0, 5)).toEqual(["Cod", "Pike", "Sardine", "Sunfish", "Tuna"]);
  fireEvent.click(screen.getByText("Compare rods"));
  const all = names(container);
  expect(all.filter((name) => iron.includes(name))).toEqual(iron);
  for (const rod of ["Steel", "Abyssalite"]) {
    choose("Rod", rod);
    expect(names(container)).toEqual(all);
  }
  choose("Biome", "Forest");
  expect(groups(container)).toEqual(["Local finds", "Items", "Treasure"]);
});

it("keeps the search while the rod, the biome and the comparison change", () => {
  guide("Fishing", { Ignitium: "/wiki/materials/ignitium" });
  choose("Biome", "Ocean");
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "ignit" } });
  expect(screen.getByRole("link").getAttribute("href")).toBe("/wiki/materials/ignitium");
  expect(screen.getByText("Amount 1, 4, 16")).toBeTruthy();
  expect(screen.getByText("Game")).toBeTruthy();
  expect(screen.getByText("About 1 in 19.6")).toBeTruthy();
  choose("Rod", "Steel");
  expect(screen.queryByText("5.09%")).toBeNull();
  fireEvent.click(screen.getByText("Compare rods"));
  for (const chance of ["5.09%", "4.82%", "4.8%"]) expect(screen.getByText(chance)).toBeTruthy();
  choose("Biome", "Forest");
  expect(screen.getByText(/Nothing here fits/)).toBeTruthy();
});

it("filters mining drops by perk and says when a perk replaces a row", () => {
  const { container } = guide("Mining");
  choose("Block", "Gold ore");
  choose("Perk", "No perk needed");
  expect(names(container)).toEqual(["Moldable Gold", "Rough Gold", "Shiny Gold"]);
  expect(screen.getAllByText("Only without Gold Digger")).toHaveLength(3);
  choose("Perk", "Gold Digger");
  expect(screen.getByText("9.84%")).toBeTruthy();
  choose("Fortune", "Fortune II");
  expect(screen.getByText("26.7%")).toBeTruthy();
});

it("hides what the chosen tools or genetics can't give and shows sure drops", () => {
  const { container, unmount } = guide("Resource Nodes");
  choose("Production focus", "Gemstone Mine");
  expect(names(container)).toEqual([]);
  expect(screen.getByText("This focus needs diamond tools or better.")).toBeTruthy();
  choose("Tools", "Diamond");
  expect(names(container)).toHaveLength(4);
  unmount();
  guide("Animal Husbandry");
  expect(screen.queryByText("Perfect Quality Leather")).toBeNull();
  choose("Genetics", "875–1000 (5★)");
  expect(screen.getAllByText("Perfect Quality Leather").length).toBeGreaterThan(0);
  expect(screen.getAllByText("Every time").length).toBeGreaterThan(0);
});

it("shortens amounts to a range that names every step and gap", () => {
  expect(amountText("1, 2, 3, 4")).toBe("1–4");
  expect(amountText("4, 8, 12")).toBe("4–12 in steps of 4");
  expect(amountText("2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 24")).toBe("2–24 in steps of 2, never 22");
  for (const amount of ["1", "1, 2", "1, 2, 4", "1, 4, 16", "0.3–0.6"]) expect(amountText(amount)).toBe(amount);
});

it("never claims an amount in a range that can't happen", () => {
  for (const { rows } of rewardActivities)
    for (const { item, amount } of rows)
      for (const list of [amount].flat()) {
        if (!list?.includes(", ")) continue;
        const text = amountText(list);
        const match = /^(\d+)–(\d+)(?: in steps of (\d+))?(?:, never (\d+))?$/.exec(text);
        if (!match) {
          expect(text, item).toBe(list);
          continue;
        }
        const [from, to, step, never] = match.slice(1).map((value) => Number(value ?? 0));
        const claimed: number[] = [];
        for (let value = from; value <= to; value += step || 1) if (value !== never) claimed.push(value);
        expect(claimed.join(", "), item).toBe(list);
      }
});

it("shows a node's output and cycle time next to the chances", () => {
  guide("Resource Nodes");
  expect(screen.getByText("33")).toBeTruthy();
  expect(screen.getByText("13 h 36 min")).toBeTruthy();
  expect(screen.getByText("5 h 48 min")).toBeTruthy();
  expect(screen.getByText("about 17.6 per cycle")).toBeTruthy();
  choose("Tools", "Diamond");
  expect(screen.getByText("about 26.4 per cycle")).toBeTruthy();
  expect(duration(60)).toBe("1 h");
  expect(duration(48)).toBe("48 min");
});

it("shows how a harvest splits", () => {
  guide("Gathering");
  expect(screen.getByText("One harvest gives you finds of one kind:")).toBeTruthy();
});

it("lists the four cache sizes with their items", () => {
  render(<CacheRewards sizes={cacheSizes} links={{}} verified="2026-12-29" />);
  expect(screen.getAllByRole("heading", { level: 3 }).map((el) => el.textContent)).toEqual([
    "Common cache",
    "Rare cache",
    "Epic cache",
    "Legendary cache",
  ]);
  expect(screen.getAllByText("Plus one of these 7 sets, all equally likely:")).toHaveLength(3);
  expect(screen.getAllByText(/1 in 7 ·/)).toHaveLength(5);
  expect(screen.getAllByText(/2 in 7 ·/)).toHaveLength(1);
  const common = screen.getByRole("heading", { name: "Common cache" }).closest("section")!;
  expect([...common.querySelectorAll("li")].map((el) => el.textContent)).toEqual([
    "Gemstone pouches: 12× Basic, 4× Polished",
    "Gemstone pouches: 8× Basic, 2× Radiant",
    "Gemstone pouches: 8× Basic, 4× Polished, 1× Mythical",
    "2× Enchanted Dust, 1× Niter, 1× Arcane Crystal, gemstone pouches: 4× Polished, 2× Radiant, 1× Mythical",
    "2× Tool Repair Kit, 1× Weak Repair Kit",
    "1× Tin",
    "1× Abyssalite Fragment",
  ]);
  expect(screen.getByText("29 December 2026")).toBeTruthy();
});

it("lists chest loot without odds", () => {
  guide("Trial Rooms");
  expect(screen.getByText("2.15%")).toBeTruthy();
  choose("Source", "Chest opened with a monster key");
  expect(screen.queryByText(/%/, { selector: "strong" })).toBeNull();
  expect(screen.getAllByText("Varies").length).toBeGreaterThan(5);
});

const search = (item?: string) =>
  render(<RewardSearch activities={rewardActivities} items={rewardItems} links={{}} item={item} />);

it("opens the linked item with every way to get it", () => {
  search("Tin");
  expect(screen.getByText("1 item")).toBeTruthy();
  expect(screen.getAllByRole("heading", { level: 2 }).map((el) => el.textContent)).toEqual([
    "Mining",
    "Woodcutting",
    "Fishing",
    "Arcane Trace Detector",
  ]);
  fireEvent.click(screen.getByText("Clear filters"));
  expect(screen.getByText(`${rewardItems.length} items`)).toBeTruthy();
});

it("finds a gemstone under its grade and shows cache amounts by size", () => {
  search("Agate");
  expect(screen.getByText("As a basic gemstone, chance per material in it")).toBeTruthy();
  cleanup();
  search("Ignitium");
  expect(screen.getByText("Common cache: 6 · Rare cache: 12 · Epic cache: 18 · Legendary cache: 48")).toBeTruthy();
  cleanup();
  search("Pouch of Basic Gemstones");
  expect(screen.getByText(/^Common cache: 8 or 12 · /)).toBeTruthy();
});

it("says how many random bundles an animal gives", () => {
  guide("Animal Husbandry");
  expect(screen.getByText("You get the roast and 1 bundle of one random material from this list.")).toBeTruthy();
  choose("Genetics", "875–1000 (5★)");
  expect(screen.getByText(/^You get the roast and 3 bundles\./)).toBeTruthy();
  expect(screen.getByText(/^Each time it sheds, you get 4 bundles\./)).toBeTruthy();
  choose("Animal", "Pig");
  expect(screen.queryByText(/bundle/)).toBeNull();
});

it("lets the reader close and reopen the only result", () => {
  const only = () => screen.getByRole("button", { expanded: true });
  search("Tin");
  fireEvent.click(only());
  expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /^Tin/ }));
  expect(only()).toBeTruthy();
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "onion seeds" } });
  fireEvent.click(only());
  expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
});

it("filters the search by activity, equipment and perk", () => {
  search();
  expect(screen.queryByLabelText("Perk")).toBeNull();
  choose("Activity", "Resource Nodes");
  choose("Tools", "Stone");
  expect(screen.queryByText("Valewood")).toBeNull();
  choose("Tools", "Diamond");
  expect(screen.getByText("Valewood")).toBeTruthy();
  choose("Activity", "Woodcutting");
  choose("Perk", "Tree Gatherer III");
  expect(screen.getByText("Valewood")).toBeTruthy();
  expect(screen.queryByText("Wood Core")).toBeNull();
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzz" } });
  expect(screen.getByText(/Nothing matches/)).toBeTruthy();
});
