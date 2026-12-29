/** @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { DrinkEditState, DrinkSubmissionPublic } from "../../../lib/drinks/api";
import DrinkShowcase from "./DrinkShowcase";

vi.mock("../../../lib/drinks/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../lib/drinks/api")>()),
  getCatalog: vi.fn(() => new Promise(() => undefined)),
}));
vi.mock("./WardrobePictures", () => ({ DrinkPicture: () => null }));

afterEach(cleanup);

const noEdit: DrinkEditState = {
  status: null,
  deny_reason: null,
  submitted_at: null,
  last_approved_at: null,
  next_edit_at: null,
};

function show(edit: Partial<DrinkEditState> = {}, row: Partial<DrinkSubmissionPublic> = {}, onEdit?: () => void) {
  render(
    <DrinkShowcase
      row={
        {
          id: "d",
          display_name: "Ale",
          status: "applied",
          recipe: { alcohol: 0 },
          edit: { ...noEdit, ...edit },
          ...row,
        } as DrinkSubmissionPublic
      }
      sessionToken="t"
      onRefresh={() => undefined}
      onEdit={onEdit}
    />,
  );
}

const editButton = () => screen.queryByRole("button", { name: "Edit drink" });

describe("DrinkShowcase", () => {
  it.each([
    [-50, "Sobers by 50"],
    [0, "No alcohol"],
    [40, "40% alcohol"],
  ])("says what %i alcohol does", (alcohol, text) => {
    show({}, { recipe: { alcohol } });
    expect(screen.getByText(text)).toBeTruthy();
  });

  it("offers an edit of a live drink to its owner only", () => {
    const onEdit = vi.fn();
    show({}, {}, onEdit);
    fireEvent.click(editButton()!);
    expect(onEdit).toHaveBeenCalled();
    cleanup();
    show();
    expect(editButton()).toBeNull();
    cleanup();
    show({}, { status: "approved" }, onEdit);
    expect(editButton()).toBeNull();
  });

  it("shows a waiting edit instead of the button", () => {
    show({ status: "pending" }, {}, vi.fn());
    expect(screen.getByText(/Your edit is waiting for staff review/)).toBeTruthy();
    expect(editButton()).toBeNull();
  });

  it("gives a denial's reason and lets the player try again", () => {
    show({ status: "denied", deny_reason: "Too strong" }, {}, vi.fn());
    expect(screen.getByText("Too strong")).toBeTruthy();
    expect(editButton()).toBeTruthy();
  });

  it("says when the next edit may come", () => {
    show({ status: "approved", next_edit_at: "2027-01-02T10:00:00Z" }, {}, vi.fn());
    expect(screen.getByText(/You can edit this drink again on/)).toBeTruthy();
    expect(editButton()).toBeNull();
  });
});
