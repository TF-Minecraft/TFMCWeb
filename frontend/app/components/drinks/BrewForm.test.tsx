/** @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createSubmission, editSubmission, type DrinkSubmissionPublic } from "../../../lib/drinks/api";
import { getPlayerMeta } from "../../../lib/skins/api";
import BrewForm from "./BrewForm";

vi.mock("../../../lib/drinks/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../lib/drinks/api")>()),
  getCatalog: vi.fn(async () => ({
    ingredients: [{ id: "grape", label: "Grape", category: "produce" }],
    categories: { produce: "Produce" },
    effects_blacklist: [],
    version: 1,
  })),
  getTextures: vi.fn(async () => []),
  createSubmission: vi.fn(),
  editSubmission: vi.fn(),
}));
vi.mock("../../../lib/skins/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../lib/skins/api")>()),
  getPlayerMeta: vi.fn(() => new Promise(() => undefined)),
}));
// WebGL previews are not under test here.
vi.mock("../skins/ModelPreview", () => ({ default: () => <div data-testid="preview" /> }));

const session = { session_token: "t", player_uuid: "p", expires_at: "2099-01-01T00:00:00Z" };
const noRenewal = () => Promise.reject(new Error("not expected"));

beforeEach(() => {
  vi.mocked(createSubmission).mockResolvedValue({ id: "new-drink" } as DrinkSubmissionPublic);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const alcoholField = () => screen.getByLabelText(/Alcohol/) as HTMLInputElement;

/** The default action of an Enter press, which is what submits a form from a field, was stopped. */
const enterIsStopped = (field: HTMLElement) => !fireEvent.keyDown(field, { key: "Enter" });

describe("a new drink", () => {
  async function openForm() {
    const onSubmitted = vi.fn();
    render(<BrewForm session={session} renewSession={noRenewal} onSubmitted={onSubmitted} />);
    await screen.findByRole("button", { name: "Submit drink" });
    return onSubmitted;
  }

  it("lets a minus be typed and sends negative alcohol", async () => {
    const onSubmitted = await openForm();
    fireEvent.change(screen.getByLabelText("Drink name (normal quality)"), { target: { value: "Clear Head" } });
    fireEvent.click(screen.getByRole("button", { name: "Add ingredient" }));
    const picker = screen.getByRole("dialog");
    fireEvent.click(within(picker).getByRole("button", { name: "Grape" }));
    fireEvent.click(within(picker).getByRole("button", { name: "Save" }));

    // A number field reports "" while only "-" is typed; writing "0" back would erase the minus.
    fireEvent.change(alcoholField(), { target: { value: "" } });
    expect(alcoholField().value).toBe("");
    fireEvent.change(alcoholField(), { target: { value: "-50" } });
    expect(alcoholField().value).toBe("-50");

    fireEvent.click(screen.getByRole("button", { name: "Submit drink" }));
    await waitFor(() => expect(onSubmitted).toHaveBeenCalledWith("new-drink"));
    expect(vi.mocked(createSubmission).mock.calls[0]![0].recipe.alcohol).toBe(-50);
  });

  it("shows 0 again when a number field is left empty", async () => {
    await openForm();
    fireEvent.change(alcoholField(), { target: { value: "" } });
    fireEvent.blur(alcoholField());
    expect(alcoholField().value).toBe("0");
  });

  it("does not submit on Enter in the form's fields or its pickers", async () => {
    await openForm();
    expect(enterIsStopped(screen.getByLabelText("Drink name (normal quality)"))).toBe(true);
    expect(enterIsStopped(alcoholField())).toBe(true);
    for (const [button, search, number] of [
      ["Add ingredient", "Search ingredients…", "Amount"],
      ["Add potion effect", "Search effects…", "Level"],
    ] as const) {
      fireEvent.click(screen.getByRole("button", { name: button }));
      expect(enterIsStopped(screen.getByPlaceholderText(search))).toBe(true);
      expect(enterIsStopped(screen.getByLabelText(number))).toBe(true);
      fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));
    }
    // Buttons keep Enter, the submit button's included.
    expect(enterIsStopped(screen.getByRole("button", { name: "Submit drink" }))).toBe(false);
  });
});

describe("editing a live drink", () => {
  const recipe = {
    name: "Clear Head",
    names: "Foggy Head/Clear Head/Sharp Head",
    name_colours: ["#ff0000"],
    ingredients: [{ id: "grape", amount: 3 }],
    cooking_time: 8,
    distill_runs: 2,
    distill_time: 30,
    wood: 6,
    age: 4,
    difficulty: 5,
    alcohol: -20,
    effects: [{ type: "nausea", level: 2, duration: 15 }],
    color: "#112233",
    lore: [{ text: "§7Bright." }, { text: "§7Two-tone.", colours: ["#ff0000", "#00ff00"] }],
    drink_message: "Cheers",
    drink_message_colours: ["#ffffff"],
    drink_title: "Kept by the server",
    glint: true,
  };
  /** What the form owns of that recipe, as it sends it back. */
  const sent = {
    ingredients: recipe.ingredients,
    cooking_time: 8,
    distill_runs: 2,
    distill_time: 30,
    wood: "6",
    age: 4,
    difficulty: 5,
    alcohol: -20,
    effects: recipe.effects,
    color: "#112233",
    lore: ["§7Bright.", { text: "§7Two-tone.", colours: ["#ff0000", "#00ff00"] }],
    drink_message: "Cheers",
    drink_message_colours: ["#ffffff"],
    glint: true,
  };

  async function submitted(changes: Record<string, unknown> = {}, act = () => undefined as void) {
    const row = { id: "live", display_name: "Clear Head", recipe: { ...recipe, ...changes } };
    vi.mocked(editSubmission).mockResolvedValue(row as unknown as DrinkSubmissionPublic);
    const onSubmitted = vi.fn();
    render(
      <BrewForm
        edit={row as unknown as DrinkSubmissionPublic}
        session={session}
        renewSession={noRenewal}
        onSubmitted={onSubmitted}
      />,
    );
    await screen.findByRole("button", { name: "Submit edit" });
    act();
    fireEvent.click(screen.getByRole("button", { name: "Submit edit" }));
    await waitFor(() => expect(onSubmitted).toHaveBeenCalledWith("live"));
    expect(createSubmission).not.toHaveBeenCalled();
    const [id, token, body] = vi.mocked(editSubmission).mock.calls[0]!;
    expect([id, token]).toEqual(["live", "t"]);
    return body;
  }

  it("sends a coloured drink back as it was", async () => {
    expect(await submitted()).toEqual(sent);
  });

  it("sends a textured drink back without a colour, and offers no switch", async () => {
    const body = await submitted({ color: null }, () => {
      expect(screen.getByText("This drink keeps its texture.")).toBeTruthy();
      expect(screen.queryByRole("radiogroup", { name: "Drink appearance" })).toBeNull();
    });
    expect(body).toEqual({ ...sent, color: null });
  });

  it("locks the names and says why", async () => {
    await submitted({}, () => {
      for (const [label, value] of [
        ["Drink name (normal quality)", "Clear Head"],
        ["Bad quality name (optional)", "Foggy Head"],
        ["Good quality name (optional)", "Sharp Head"],
      ] as const) {
        const field = screen.getByLabelText(label) as HTMLInputElement;
        expect([field.value, field.disabled]).toEqual([value, true]);
      }
      expect(screen.getByText(/Names and their colours can’t be changed/)).toBeTruthy();
      expect(screen.getByText(/Brews still ageing or distilling/)).toBeTruthy();
    });
  });

  it("reads older recipes that store the wood's name", async () => {
    expect((await submitted({ wood: "dark_oak" })).wood).toBe("6");
  });

  it("keeps a distill time of 0", async () => {
    expect((await submitted({ distill_time: 0 })).distill_time).toBe(0);
  });

  it("lets a lapsed rank keep or drop its message, not change it", async () => {
    vi.mocked(getPlayerMeta).mockResolvedValueOnce({
      allow_drink_texture: false,
      allow_drink_message: false,
      name_colour_stops: 0,
    } as never);
    const body = await submitted({}, () => {
      expect((screen.getByLabelText("Message text") as HTMLInputElement).disabled).toBe(true);
      fireEvent.click(screen.getByRole("checkbox", { name: /Drink message/ }));
    });
    expect([body.drink_message, body.drink_message_colours]).toEqual([null, []]);
  });

  it("does not put the Profile session in the drink wardrobe's place", async () => {
    vi.mocked(getPlayerMeta).mockResolvedValueOnce({ allow_drink_message: true, name_colour_stops: 2 } as never);
    await submitted();
    expect(sessionStorage.getItem("tfmc_drinks_session")).toBeNull();
  });
});
