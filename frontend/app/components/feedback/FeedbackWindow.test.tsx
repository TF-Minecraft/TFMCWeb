/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import FeedbackWindow from "./FeedbackWindow";
import { FeedbackApiError, type Conversation } from "@/lib/feedback/api";

const api = vi.hoisted(() => ({
  getFeedbackStaff: vi.fn(),
  sendFeedback: vi.fn(),
  lookUpFeedback: vi.fn(),
  answerFeedback: vi.fn(),
}));
vi.mock("@/lib/feedback/api", async (original) => ({
  ...(await original<typeof import("@/lib/feedback/api")>()),
  ...api,
}));

const ASH = { id: "a", name: "Ash" };
const BIRCH = { id: "b", name: "Birch" };
const FOUND: Conversation = {
  kind: "complaint",
  sent_on: "2026-05-04",
  place: null,
  steps: null,
  closed: false,
  delayed: true,
  has_reader: true,
  entries: [
    { from: "sender", on: "2026-05-04", text: "first" },
    { from: "staff", on: "2026-05-05", text: "thanks" },
  ],
};

beforeEach(() => {
  // jsdom has no modal dialogs.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  api.getFeedbackStaff.mockResolvedValue([ASH, BIRCH]);
  window.history.replaceState(null, "", "/#feedback");
});
afterEach(() => {
  cleanup();
  Object.values(api).forEach((mock) => mock.mockReset());
  window.history.replaceState(null, "", "/");
});

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

it("stays out of the page until its address is opened", () => {
  window.history.replaceState(null, "", "/");
  render(<FeedbackWindow />);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(api.getFeedbackStaff).not.toHaveBeenCalled();
  window.history.replaceState(null, "", "/#feedback");
  fireEvent(window, new HashChangeEvent("hashchange"));
  expect(screen.getByRole("dialog")).toBeTruthy();
});

it("is anonymous and for all staff unless changed, with the agreed privacy text", async () => {
  api.sendFeedback.mockRejectedValueOnce(new FeedbackApiError("offline", "No answer.")).mockResolvedValue(undefined);
  render(<FeedbackWindow />);
  await screen.findByText("Ash, Birch");
  expect(
    screen.getByText(
      "Staff won’t see who you are. We don’t save your account or IP with your message. Try to leave out details only you would know.",
    ),
  ).toBeTruthy();
  expect(screen.getByText("How private is this?")).toBeTruthy();
  type("What went wrong?", "it broke");
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  // The first try may have arrived, so the second goes out under the same code.
  await screen.findByText("No answer.");
  fireEvent.click(screen.getByRole("button", { name: "Read replies" }));
  fireEvent.click(screen.getByRole("button", { name: "Send a message" }));
  await screen.findByText("Ash, Birch");
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  const shown = await screen.findByText(/^([A-Z2-9]{5}-){3}[A-Z2-9]{5}$/);
  expect(api.sendFeedback.mock.calls.map((call) => call[1])).toEqual([shown.textContent, shown.textContent]);
  expect(api.sendFeedback.mock.calls[0][0]).toMatchObject({ sender: "anonymous", to: "all", text: "it broke" });
  // Escape must not lose a code that is shown once.
  fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
  expect(screen.getByText(shown.textContent!)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /saved it/ }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(window.location.hash).toBe("");
});

it("runs one send at a time, also after leaving the form and coming back", async () => {
  let arrive = () => {};
  api.sendFeedback.mockReturnValue(new Promise<void>((resolve) => (arrive = resolve)));
  render(<FeedbackWindow />);
  await screen.findByText("Ash, Birch");
  type("What went wrong?", "it broke");
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  fireEvent.click(screen.getByRole("button", { name: "Read replies" }));
  fireEvent.click(screen.getByRole("button", { name: "Send a message" }));
  await screen.findByText("Ash, Birch");
  expect(screen.getByLabelText("What went wrong?").matches(":disabled")).toBe(true);
  fireEvent.submit(screen.getByRole("button", { name: "Sending…" }).closest("form")!);
  expect(api.sendFeedback).toHaveBeenCalledTimes(1);
  arrive();
  expect(await screen.findByText(api.sendFeedback.mock.calls[0][1])).toBeTruthy();
});

it("keeps the code of a try that may have arrived when the message is then changed", async () => {
  api.sendFeedback
    .mockRejectedValueOnce(new FeedbackApiError("offline", "No answer."))
    .mockRejectedValueOnce(new FeedbackApiError("offline", "No answer."))
    .mockResolvedValue(undefined);
  render(<FeedbackWindow />);
  await screen.findByText("Ash, Birch");
  type("What went wrong?", "it broke");
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  await screen.findByText("No answer.");
  // A field the message no longer sends doesn't make it a new one.
  type("Where did it happen? (optional)", "mill");
  type("Where did it happen? (optional)", "");
  fireEvent.click(screen.getByLabelText("Idea or balance"));
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  await waitFor(() => expect(api.sendFeedback).toHaveBeenCalledTimes(2));
  await screen.findByText("No answer.");
  fireEvent.click(screen.getByLabelText("Bug"));
  type("Where did it happen? (optional)", "mill");
  fireEvent.click(screen.getByLabelText("Idea or balance"));
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  await screen.findByText("Save your code");
  const [bug, idea, again] = api.sendFeedback.mock.calls.map((call) => call[1]);
  expect(bug).not.toBe(idea);
  expect(again).toBe(idea);
  expect(screen.getByText(bug)).toBeTruthy();
  expect(screen.getByText(idea)).toBeTruthy();
});

it("closes when its address is left, and still shows the code of a send that was under way", async () => {
  let arrive = () => {};
  api.sendFeedback.mockReturnValue(new Promise<void>((resolve) => (arrive = resolve)));
  render(<FeedbackWindow />);
  await screen.findByText("Ash, Birch");
  type("What went wrong?", "it broke");
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  const leave = () => {
    window.history.replaceState(null, "", "/");
    fireEvent(window, new HashChangeEvent("hashchange"));
  };
  leave();
  expect(screen.queryByRole("dialog")).toBeNull();
  arrive();
  const code = api.sendFeedback.mock.calls[0][1];
  expect(await screen.findByText(code)).toBeTruthy();
  leave();
  expect(screen.getByText(code)).toBeTruthy();
});

it("comes back with the code when a send ends unclearly after closing, also once the box is shut", async () => {
  let fail = () => {};
  api.sendFeedback.mockReturnValue(
    new Promise<void>((_, reject) => (fail = () => reject(new FeedbackApiError("offline", "No answer.")))),
  );
  render(<FeedbackWindow />);
  await screen.findByText("Ash, Birch");
  type("What went wrong?", "it broke");
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  api.getFeedbackStaff.mockRejectedValue(new FeedbackApiError("feedback_closed", "Not open."));
  fail();
  expect(await screen.findByText(api.sendFeedback.mock.calls[0][1])).toBeTruthy();
  expect(await screen.findByText("Not open.")).toBeTruthy();
  expect(screen.getByText(api.sendFeedback.mock.calls[0][1])).toBeTruthy();
});

it("sends to the picked staff only, and never to nobody", async () => {
  api.sendFeedback.mockResolvedValue(undefined);
  render(<FeedbackWindow />);
  await screen.findByText("Ash, Birch");
  type("What went wrong?", "it broke");
  fireEvent.click(screen.getByLabelText("Only the staff I pick"));
  fireEvent.click(screen.getByLabelText("Ash"));
  fireEvent.click(screen.getByLabelText("Birch"));
  expect((screen.getByRole("button", { name: "Send" }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByLabelText("Birch"));
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  await screen.findByText("Save your code");
  expect(api.sendFeedback.mock.calls[0][0].to).toEqual([BIRCH]);
});

it("keeps the picks and shows who left when the staff list has changed", async () => {
  render(<FeedbackWindow />);
  await screen.findByText("Ash, Birch");
  type("What went wrong?", "it broke");
  fireEvent.click(screen.getByLabelText("Only the staff I pick"));
  api.sendFeedback.mockRejectedValue(new FeedbackApiError("staff_changed", "The staff list has changed."));
  api.getFeedbackStaff.mockResolvedValue([BIRCH]);
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  expect(((await screen.findByLabelText("Ash (changed, untick)")) as HTMLInputElement).checked).toBe(true);
  expect(screen.getByRole("alert").textContent).toBe("The staff list has changed.");
});

it("shows only a notice while the box is shut", async () => {
  api.getFeedbackStaff.mockRejectedValue(new FeedbackApiError("feedback_closed", "Not open."));
  render(<FeedbackWindow />);
  expect(await screen.findByText("Not open.")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Send" })).toBeNull();
});

async function open(found: Conversation) {
  api.lookUpFeedback.mockResolvedValue(found);
  render(<FeedbackWindow />);
  fireEvent.click(screen.getByRole("button", { name: "Read replies" }));
  type("Your reply code", "CODE");
  fireEvent.click(screen.getByRole("button", { name: "Open" }));
  await screen.findByText("first");
}

it("answers with the code that opened the conversation", async () => {
  api.answerFeedback.mockResolvedValue(FOUND);
  await open(FOUND);
  expect(screen.getByText("thanks")).toBeTruthy();
  type("Your reply code", "OTHER");
  type("Add something", "more");
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  await waitFor(() => expect(api.answerFeedback).toHaveBeenCalledWith("CODE", "more"));
});

it("offers to send it again when nobody is left to read it", async () => {
  await open({ ...FOUND, has_reader: false });
  expect(screen.queryByLabelText("Add something")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Send it again" }));
  expect((screen.getByLabelText("What happened?") as HTMLTextAreaElement).value).toBe("first");
  await screen.findByText("Ash, Birch");
});
