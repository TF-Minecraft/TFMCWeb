// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { getRewardActivity, rewardActivities, rewardItems, type RewardActivityName } from "../data/rewards";
import RewardGuide from "./RewardGuide";
import RewardSearch from "./RewardSearch";
import { amountText } from "./rewardUi";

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
  expect(screen.getByText("About 1 in 24.4")).toBeTruthy();
  choose("Rod", "Steel");
  expect(screen.queryByText("4.1%")).toBeNull();
  fireEvent.click(screen.getByText("Compare rods"));
  for (const chance of ["4.1%", "4.75%", "7.1%"]) expect(screen.getByText(chance)).toBeTruthy();
  choose("Biome", "Forest");
  expect(screen.getByText(/Nothing here matches/)).toBeTruthy();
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
  choose("Tools", "Diamond or better");
  expect(names(container)).toHaveLength(4);
  unmount();
  guide("Animal Husbandry");
  expect(screen.queryByText("Perfect Quality Leather")).toBeNull();
  choose("Genetics", "875–1000 (5★)");
  expect(screen.getAllByText("Perfect Quality Leather").length).toBeGreaterThan(0);
  expect(screen.getAllByText("Every time").length).toBeGreaterThan(0);
});

it("shortens amounts only when there are no gaps", () => {
  expect(amountText("1, 2, 3, 4")).toBe("1–4");
  for (const amount of ["1", "1, 2", "4, 8, 12", "0.3–0.6"]) expect(amountText(amount)).toBe(amount);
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
  choose("Tools", "Diamond or better");
  expect(screen.getByText("Valewood")).toBeTruthy();
  choose("Activity", "Woodcutting");
  choose("Perk", "Tree Gatherer III");
  expect(screen.getByText("Valewood")).toBeTruthy();
  expect(screen.queryByText("Wood Core")).toBeNull();
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzz" } });
  expect(screen.getByText(/Nothing matches/)).toBeTruthy();
});
