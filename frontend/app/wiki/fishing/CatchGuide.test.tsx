// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import data from "../data/generated/fishing.json";
import CatchGuide from "./CatchGuide";

it("keeps the approved rod and biome coverage and only ships public fields", () => {
  const names = new Set<string>();
  const biomes = data.pools.flatMap((p) => p.biomes);
  expect(new Set(biomes).size).toBe(biomes.length);
  expect(data.pools).toHaveLength(12);
  for (const pool of data.pools) {
    expect(Object.keys(pool.rods).sort()).toEqual(["Abyssalite", "Iron", "Steel"]);
    for (const rates of Object.values(pool.rods)) {
      let total = 0;
      for (const [name, rate] of Object.entries<number>(rates)) {
        names.add(name);
        expect(rate).toBeGreaterThan(0);
        total += rate;
      }
      expect(total).toBeLessThanOrEqual(100.000001);
    }
  }
  expect(names).toEqual(new Set(Object.keys(data.rewards)));
  for (const item of Object.values(data.rewards)) expect(Object.keys(item).sort()).toEqual(["amounts", "game"]);
});

it("keeps the filter in comparisons and updates catches with the selected biome", () => {
  render(<CatchGuide links={{ Ignitium: "/wiki/materials/ignitium" }} />);
  expect(screen.getByText("Cod")).toBeTruthy();
  expect(screen.getAllByText("3.86667%")).toHaveLength(3);
  const search = screen.getByRole("searchbox");
  fireEvent.change(search, { target: { value: "ignit" } });
  expect(screen.getByRole("link").getAttribute("href")).toBe("/wiki/materials/ignitium");
  expect(screen.getByText("Amount 1, 4, 16")).toBeTruthy();
  expect(screen.getByText("Game", { selector: "span" })).toBeTruthy();
  expect(screen.getByText("4.1%")).toBeTruthy();
  expect(screen.getByText("About 1 in 24.4")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Rod"), { target: { value: "Steel" } });
  expect(screen.queryByText("4.1%")).toBeNull();
  fireEvent.click(screen.getByText("Compare the rods"));
  for (const chance of ["4.1%", "4.75%", "7.1%"]) expect(screen.getByText(chance)).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Biome"), { target: { value: "Forest" } });
  expect(screen.getByText(/Nothing by that name/)).toBeTruthy();
  fireEvent.change(search, { target: { value: "" } });
  expect(screen.getByText("Oak Log")).toBeTruthy();
  expect(screen.queryByText("Cod")).toBeNull();
});
