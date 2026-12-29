/** @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createSubmission, type DrinkSubmissionPublic } from "../../../lib/drinks/api";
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
