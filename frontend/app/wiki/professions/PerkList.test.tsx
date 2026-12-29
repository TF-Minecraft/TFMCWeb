// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { perkProfessions, perks, perksVerified, perkTopics, totalCost } from "../data/perks";
import PerkList from "./PerkList";

const totals = Object.fromEntries(perks.map((perk) => [perk.id, totalCost(perk)]));
const shown = () => screen.getAllByRole("heading", { level: 4 }).map(({ textContent }) => textContent);
const search = (value: string) =>
  fireEvent.change(screen.getByLabelText("Find a perk or an item"), { target: { value } });

afterEach(cleanup);

beforeEach(() => {
  render(<PerkList professions={perkProfessions} topics={perkTopics} verified={perksVerified} totals={totals} />);
});

it("shows every perk with its cost, what it needs and the points for the whole line", () => {
  expect(shown()).toHaveLength(perks.length);
  const row = document.getElementById("breeder-iv")!;
  expect(within(row).getByText("4 points")).toBeDefined();
  expect(within(row).getByText("Needs Breeder III first. 10 points in all.")).toBeDefined();
});

it("finds a perk by its name or by something it unlocks", () => {
  search("breeder");
  expect(shown()).toEqual(["Breeder I", "Breeder II", "Breeder III", "Breeder IV"]);
  search("gunpowder");
  expect(shown()).toEqual(["Transmutation II"]);
  search("valewood");
  expect(shown()).toEqual(["Tree Gatherer III"]);
  expect(screen.getByText("Unlocks Valewood")).toBeDefined();
  search("no such thing");
  expect(screen.getByText(/Nothing matches/)).toBeDefined();
});

it("filters by profession, topic and first perks, and clears them again", () => {
  fireEvent.change(screen.getByLabelText("Profession"), { target: { value: "herborist" } });
  fireEvent.change(screen.getByLabelText("What it is for"), { target: { value: "alchemy" } });
  expect(shown()).toEqual(["Transmutation I", "Transmutation II", "Potion Brewer I", "Potion Brewer II", "Physician"]);
  fireEvent.click(screen.getByLabelText("Only perks that need no other perk first"));
  expect(shown()).toEqual(["Transmutation I", "Physician"]);
  expect(screen.getByRole("status").textContent).toBe("2 perks");
  fireEvent.click(screen.getByText("Clear filters"));
  expect(shown()).toHaveLength(perks.length);
});

it("shows a linked perk even when the filters hid it", () => {
  search("breeder");
  expect(document.getElementById("goldsmith")).toBeNull();
  Element.prototype.scrollIntoView = vi.fn();
  window.location.hash = "goldsmith";
  act(() => {
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
  expect(document.getElementById("goldsmith")!.className).toContain("bg-white");
  window.location.hash = "";
  act(() => {
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
  expect(document.getElementById("goldsmith")!.className).not.toContain("bg-white");
});

it("shows a hidden perk when a link on the same page is clicked", () => {
  // Next.js moves with pushState, which fires no hashchange.
  const { container } = render(<a href={`${window.location.pathname}#goldsmith`}>Goldsmith link</a>);
  container.addEventListener("click", (event) => event.preventDefault());
  Element.prototype.scrollIntoView = vi.fn();
  search("breeder");
  expect(document.getElementById("goldsmith")).toBeNull();
  fireEvent.click(screen.getByText("Goldsmith link"), { ctrlKey: true });
  expect(document.getElementById("goldsmith")).toBeNull();
  fireEvent.click(screen.getByText("Goldsmith link"));
  expect(document.getElementById("goldsmith")).not.toBeNull();
});
