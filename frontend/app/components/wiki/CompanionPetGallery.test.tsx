// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import CompanionPetGallery from "./CompanionPetGallery";
import ItemChip from "./ItemChip";
import StationLink from "./StationLink";

vi.mock("./WikiModelViewer", () => ({
  default: ({ label, modelUrl }: { label: string; modelUrl: string }) => (
    <div role="img" aria-label={label} data-model-url={modelUrl} />
  ),
}));

it("lets readers choose any companion while mounting only its preview", () => {
  render(
    <CompanionPetGallery
      station={
        <StationLink name="Animal Station">
          <ItemChip name="Animal Station" texture="/wiki/thumbnails/stations/animal-station.webp" link={false} />
        </StationLink>
      }
    />,
  );
  const select = screen.getByRole("combobox", { name: "Meet the companions" });
  expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
    "Beagle",
    "Chihuahua",
    "Corgi",
    "Golden Retriever",
    "Husky",
    "Maine Coon",
    "Black Cat",
    "Funny Cat",
    "Orange Cat",
    "Fox",
    "Frog",
    "Bernese Mountain Dog",
    "Border Collie",
    "Grey Border Collie",
    "Grey Cat",
    "Tabby Cat",
    "Lagotto Romagnolo",
    "Yorkshire Terrier",
    "Cavalier King Charles Spaniel",
    "Sphynx Cat",
  ]);
  expect(screen.getByText("Beagle Companion Egg")).toBeTruthy();
  expect(screen.getByText("Pet Master")).toBeTruthy();
  expect(screen.getByRole("img", { name: "Beagle" }).getAttribute("data-model-url")).toBe(
    "/wiki/models/companion-pets/beagle.json",
  );
  expect(screen.getByText("Beagle Companion Egg").parentElement?.querySelector("img")?.getAttribute("src")).toBe(
    "/wiki/textures/vanilla/wolf_spawn_egg.png",
  );
  for (const [id, name, egg, unlock] of [
    ["chihuahua", "Chihuahua", "Chihuahua Companion Egg", "Pet Master"],
    ["corgi", "Corgi", "Corgi Companion Egg", "Pet Master"],
    ["husky", "Husky", "Husky Companion Egg", "Noble"],
    ["golden", "Golden Retriever", "Golden Companion Egg", "Pet Master"],
    ["catblack", "Black Cat", "Black Cat Companion Egg", "Pet Master"],
    ["catfunny", "Funny Cat", "Funny Cat Companion Egg", "Pet Master"],
    ["catorange", "Orange Cat", "Orange Cat Companion Egg", "Pet Master"],
    ["mainecoon", "Maine Coon", "Maine Coon Companion Egg", "Noble"],
    ["fox", "Fox", "Fox Companion Egg", "Pet Master"],
    ["frog", "Frog", "Frog Companion Egg", "Pet Master"],
    ["bernesse", "Bernese Mountain Dog", "Bernese Mountain Dog Companion Egg", "Ascended"],
    ["bordercollie", "Border Collie", "Border Collie Companion Egg", "Noble"],
    ["bordercolliegray", "Grey Border Collie", "Gray Border Collie Companion Egg", "Legacy"],
    ["catgray", "Grey Cat", "Gray Cat Companion Egg", "Gilded"],
    ["cattabby", "Tabby Cat", "Tabby Cat Companion Egg", "Gilded"],
    ["lagottoromagnolo", "Lagotto Romagnolo", "Lagotto Romagnolo Companion Egg", "Gilded"],
    ["yorkshire", "Yorkshire Terrier", "Yorkshire Terrier Companion Egg", "Ascended"],
    [
      "cavalier_king_charles_spaniel",
      "Cavalier King Charles Spaniel",
      "Cavalier King Charles Spaniel Companion Egg",
      "Pet Master",
    ],
    ["sphynx", "Sphynx Cat", "Sphynx Cat Companion Egg", "Ascended"],
  ]) {
    fireEvent.change(select, { target: { value: id } });
    expect(screen.getAllByRole("img")).toHaveLength(1);
    expect(screen.getByRole("img", { name }).getAttribute("data-model-url")).toBe(
      `/wiki/models/companion-pets/${id}.json`,
    );
    expect(screen.getByText(egg)).toBeTruthy();
    expect(unlock === "Pet Master" ? screen.getByText(unlock) : screen.getByLabelText(unlock)).toBeTruthy();
    if (unlock !== "Pet Master") expect(screen.queryByText("Pet Master")).toBeNull();
    const eggIcon = screen.getByText(egg).parentElement?.querySelector("img");
    const family = ["catblack", "catfunny", "catorange", "mainecoon", "catgray", "cattabby", "sphynx"].includes(id)
      ? "cat"
      : id === "frog"
        ? "frog"
        : id === "fox"
          ? "fox"
          : "wolf";
    expect(eggIcon?.getAttribute("src")).toBe(`/wiki/textures/vanilla/${family}_spawn_egg.png`);
    expect(screen.queryByText("Beagle Companion Egg")).toBeNull();
  }
  expect(screen.getByRole("link", { name: "Animal Station" }).getAttribute("href")).toBe(
    "/wiki/stations/animal-station",
  );
});
