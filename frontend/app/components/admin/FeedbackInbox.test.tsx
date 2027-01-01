/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import FeedbackInbox from "./FeedbackInbox";
import type { InboxMessage, InboxRow } from "@/lib/feedback/api";

const api = vi.hoisted(() => ({
  listInbox: vi.fn(),
  getInboxMessage: vi.fn(),
  replyToFeedback: vi.fn(),
  closeFeedback: vi.fn(),
}));
vi.mock("@/lib/feedback/api", async (original) => ({
  ...(await original<typeof import("@/lib/feedback/api")>()),
  ...api,
}));

const ROW: InboxRow = { id: "a1", kind: "complaint", sent_on: "2026-05-04", status: "waiting" };
const MESSAGE: InboxMessage = {
  ...ROW,
  audience: "picked",
  sender_kind: "linked",
  sender_name: "Steve",
  place: null,
  steps: null,
  entries: [
    { from: "sender", name: null, verified: true, on: "2026-05-04", text: "<b>first</b>" },
    { from: "sender", name: null, verified: false, on: "2026-05-05", text: "second" },
  ],
};

afterEach(() => {
  cleanup();
  Object.values(api).forEach((mock) => mock.mockReset());
});

it("opens a message as plain text and never shows a later answer as verified", async () => {
  api.getInboxMessage.mockResolvedValue(MESSAGE);
  render(<FeedbackInbox initial={[ROW]} />);
  expect(screen.getByText(/never enough to punish someone/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /Complaint/ }));
  expect(await screen.findByText("<b>first</b>")).toBeTruthy();
  expect(screen.getAllByText(/Steve \(linked account\)/)).toHaveLength(2);
  expect(screen.getByText(/Sent with the reply code \(not verified\)/)).toBeTruthy();
});

it("keeps the message picked while a reply was still on its way", async () => {
  const other = { ...MESSAGE, id: "b2", kind: "idea" as const, entries: [{ ...MESSAGE.entries[0], text: "other" }] };
  let openOther = () => {};
  let finishReply = () => {};
  api.getInboxMessage.mockResolvedValueOnce(MESSAGE);
  api.getInboxMessage.mockReturnValueOnce(new Promise((resolve) => (openOther = () => resolve(other))));
  api.replyToFeedback.mockReturnValue(new Promise((resolve) => (finishReply = () => resolve(MESSAGE))));
  api.listInbox.mockResolvedValue([ROW]);
  render(<FeedbackInbox initial={[ROW, { ...ROW, id: "b2", kind: "idea" }]} />);
  fireEvent.click(screen.getByRole("button", { name: /Complaint/ }));
  fireEvent.change(await screen.findByLabelText("Reply"), { target: { value: "hello" } });
  fireEvent.click(screen.getByRole("button", { name: "Send reply" }));
  expect(screen.getByLabelText<HTMLTextAreaElement>("Reply").readOnly).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: /Idea/ }));
  fireEvent.click(screen.getByRole("button", { name: "Closed" }));
  finishReply();
  await waitFor(() => expect(api.listInbox).toHaveBeenCalledTimes(2));
  expect(api.listInbox).toHaveBeenLastCalledWith(true); // the tab open now, not when the reply began
  openOther();
  expect(await screen.findByText("other")).toBeTruthy();
});

it("replies, closes and refreshes the list", async () => {
  api.getInboxMessage.mockResolvedValue(MESSAGE);
  api.replyToFeedback.mockResolvedValue({ ...MESSAGE, status: "open" });
  api.closeFeedback.mockResolvedValue({ ...MESSAGE, status: "spam" });
  api.listInbox.mockResolvedValue([]);
  render(<FeedbackInbox initial={[ROW]} />);
  fireEvent.click(screen.getByRole("button", { name: /Complaint/ }));
  fireEvent.change(await screen.findByLabelText("Reply"), { target: { value: "hello" } });
  fireEvent.click(screen.getByRole("button", { name: "Send reply" }));
  await waitFor(() => expect(api.replyToFeedback).toHaveBeenCalledWith("a1", "hello"));
  expect(await screen.findByText("Nothing here.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Close as spam" }));
  await waitFor(() => expect(api.closeFeedback).toHaveBeenCalledWith("a1", true));
  expect(await screen.findByText("A reply opens it again.")).toBeTruthy();
});
