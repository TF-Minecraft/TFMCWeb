import { afterEach, beforeEach, expect, it, vi } from "vitest";

import {
  answerFeedback,
  formatDay,
  getFeedbackStaff,
  lookUpFeedback,
  newReplyCode,
  sendFeedback,
  type FeedbackDraft,
} from "./api";

const fetchMock = vi.fn();
const DRAFT: FeedbackDraft = {
  kind: "bug",
  text: "broken",
  place: "spawn",
  steps: "walk",
  to: "all",
  sender: "anonymous",
  name: "Steve",
};

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_API_URL", "https://site.example/api");
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockImplementation(async () => new Response(JSON.stringify({ staff: [] }), { status: 200 }));
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

const body = (call: number) => JSON.parse(fetchMock.mock.calls[call][1].body);

it("uses one address without the session for everything but the linked account", async () => {
  await getFeedbackStaff();
  await sendFeedback(DRAFT, "CODE");
  await sendFeedback({ ...DRAFT, sender: "typed" }, "CODE");
  await lookUpFeedback("CODE");
  await answerFeedback("CODE", "more");
  await sendFeedback({ ...DRAFT, sender: "linked" }, "CODE");
  expect(new Set(fetchMock.mock.calls.map(([url]) => url))).toEqual(new Set(["https://site.example/api/feedback"]));
  expect(fetchMock.mock.calls.map(([, init]) => init.credentials)).toEqual([...Array(5).fill("omit"), "include"]);
});

it("leaves a typed name behind when the sender goes back to anonymous", async () => {
  await sendFeedback(DRAFT, "CODE");
  expect(body(0)).toEqual({
    action: "send",
    code: "CODE",
    kind: "bug",
    text: "broken",
    place: "spawn",
    steps: "walk",
    to: "all",
    sender: "anonymous",
  });
  await sendFeedback({ ...DRAFT, kind: "idea", to: [{ id: "a", name: "Ash" }], sender: "typed" }, "CODE");
  expect(body(1)).toEqual({
    action: "send",
    code: "CODE",
    kind: "idea",
    text: "broken",
    to: ["a"],
    sender: "typed",
    name: "Steve",
  });
});

it("explains a refusal in plain words", async () => {
  fetchMock.mockImplementation(async () => new Response(JSON.stringify({ detail: "closed" }), { status: 409 }));
  await expect(answerFeedback("CODE", "more")).rejects.toMatchObject({
    code: "closed",
    message: expect.stringContaining("Staff have closed this message"),
  });
});

it("shows the stored day in every time zone", () => {
  expect(formatDay("2026-05-04")).toBe("4 May 2026");
});

it("makes codes the server accepts", () => {
  const codes = Array.from({ length: 50 }, newReplyCode);
  expect(new Set(codes).size).toBe(50);
  for (const code of codes) expect(code).toMatch(/^([A-HJKMNP-Z2-9]{5}-){3}[A-HJKMNP-Z2-9]{5}$/);
});
