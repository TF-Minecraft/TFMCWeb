/** @vitest-environment jsdom */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import RedditPostingPage, { nextSubreddit } from "./RedditPostingPage";
import { claimSubreddit, getRun, savePostLink, type RedditRun, type RunSubreddit } from "../../../lib/admin/redditAd";

vi.mock("../../../lib/admin/redditAd", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../lib/admin/redditAd")>()),
  getRun: vi.fn(),
  claimSubreddit: vi.fn(),
  savePostLink: vi.fn(),
  redditImageUrl: (image: { url: string }) => `https://api.test${image.url}`,
}));

function sub(name: string, extra: Partial<RunSubreddit> = {}): RunSubreddit {
  return {
    name,
    title: `TFMC ${name}`,
    body: `Text for ${name}`,
    flair: "",
    images: true,
    note: "",
    submit_url: `https://www.reddit.com/r/${name}/submit?title=TFMC`,
    post_url: "",
    posted: false,
    posted_by: "",
    posted_at: null,
    claimed_by: "",
    ...extra,
  };
}

const RUN: RedditRun = {
  id: "abcdef123456",
  status: "open",
  started_at: null,
  closed_at: null,
  skipped_by: "",
  posted: 1,
  total: 3,
  images: [],
  viewer: "Shaymin",
  subreddits: [
    sub("MinecraftServer", {
      posted: true,
      posted_by: "Drefvelin",
      post_url: "https://www.reddit.com/r/MinecraftServer/comments/1/",
    }),
    sub("mcservers", {
      claimed_by: "Drefvelin",
      flair: "Roleplay",
      images: false,
      note: "Comment !approve on your post.",
    }),
    sub("smp", { body: "Text for\u00a0**smp**" }),
  ],
};

const write = vi.fn<(items: Record<string, Blob>[]) => Promise<void>>().mockResolvedValue(undefined);
const writeText = vi.fn(() => Promise.resolve());
const readText = vi.fn(() => Promise.resolve(""));

beforeEach(() => {
  vi.stubGlobal(
    "ClipboardItem",
    class {
      constructor(data: Record<string, Blob>) {
        Object.assign(this, data);
      }
    },
  );
  Object.assign(navigator, { clipboard: { write, writeText, readText } });
  window.open = vi.fn() as unknown as typeof window.open;
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  window.history.replaceState(null, "", "/reddit-post?t=tok123");
  vi.mocked(getRun).mockResolvedValue(RUN);
  vi.mocked(claimSubreddit).mockResolvedValue(RUN);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

it("shows the subreddit nobody is posting yet, unless the viewer picked or claimed one", () => {
  expect(nextSubreddit(RUN, null)?.name).toBe("smp");
  expect(nextSubreddit(RUN, "mcservers")?.name).toBe("mcservers");
  expect(nextSubreddit({ ...RUN, viewer: "Drefvelin" }, null)?.name).toBe("mcservers");
  expect(nextSubreddit({ ...RUN, subreddits: [RUN.subreddits[0]] }, null)).toBeNull();
});

it("copies the subreddit's text and opens Reddit in the same tap", async () => {
  render(<RedditPostingPage />);
  expect(await screen.findByRole("heading", { name: "r/smp" })).toBeTruthy();
  expect(getRun).toHaveBeenCalledWith("tok123");
  expect(screen.getByText("Drefvelin is posting this one")).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: "Copy rich text & open r/smp" }));
  const [item] = write.mock.calls[0][0];
  expect(item["text/html"].type).toBe("text/html");
  expect(await item["text/html"].text()).toBe("<p>Text for <strong>smp</strong></p>\n");
  expect(item["text/plain"].type).toBe("text/plain");
  expect(await item["text/plain"].text()).toBe("Text for **smp**");
  expect(window.open).toHaveBeenCalledWith("https://www.reddit.com/r/smp/submit?title=TFMC", "_blank", "noopener");
  expect(claimSubreddit).toHaveBeenCalledWith("tok123", "smp", "abcdef123456");
  expect(await screen.findByText(/Rich text copied/)).toBeTruthy();
});

it("offers Markdown separately without opening or claiming a subreddit", async () => {
  render(<RedditPostingPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Copy Markdown" }));
  expect(writeText).toHaveBeenCalledWith("Text for **smp**");
  expect(await screen.findByText(/Switch to Markdown/)).toBeTruthy();
  expect(window.open).not.toHaveBeenCalled();
  expect(claimSubreddit).not.toHaveBeenCalled();
});

it("falls back to Markdown when rich copy is rejected", async () => {
  write.mockRejectedValueOnce(new Error("HTML unavailable"));
  render(<RedditPostingPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Copy rich text & open r/smp" }));
  expect(await screen.findByText(/Markdown copied/)).toBeTruthy();
  expect(writeText).toHaveBeenCalledWith("Text for **smp**");
});

it("keeps the body selectable when both clipboard formats fail", async () => {
  writeText.mockRejectedValueOnce(new Error("Access denied"));
  vi.stubGlobal("ClipboardItem", undefined);
  render(<RedditPostingPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Copy rich text" }));
  expect(await screen.findByDisplayValue("Text for **smp**")).toBeTruthy();
});

it("saves the pasted link and moves on", async () => {
  const link = "https://www.reddit.com/r/smp/s/Abc";
  readText.mockResolvedValueOnce(link);
  vi.mocked(savePostLink).mockResolvedValue({
    ...RUN,
    posted: 2,
    subreddits: [
      RUN.subreddits[0],
      RUN.subreddits[1],
      sub("smp", { posted: true, posted_by: "Shaymin", post_url: link }),
    ],
  });
  render(<RedditPostingPage />);
  await screen.findByRole("heading", { name: "r/smp" });
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Paste link" })));
  expect(savePostLink).toHaveBeenCalledWith("tok123", link, "abcdef123456");
  expect(await screen.findByText("r/smp saved. Thanks!")).toBeTruthy();
  // Only mcservers is left, so it is shown even though someone else opened it.
  expect(screen.getByRole("heading", { name: "r/mcservers" })).toBeTruthy();
  expect(screen.getByText("Roleplay")).toBeTruthy();
  expect(screen.getByText("Text only, no images")).toBeTruthy();
  expect(screen.getByText("Comment !approve on your post.")).toBeTruthy();
  expect(screen.getByText(/2\. \[r\/smp\]\(https:\/\/www\.reddit\.com\/r\/smp\/s\/Abc\)/)).toBeTruthy();
});

it("says who skipped a skipped week", async () => {
  vi.mocked(getRun).mockResolvedValue({ ...RUN, status: "skipped", skipped_by: "Drefvelin" });
  render(<RedditPostingPage />);
  expect(await screen.findByText("Drefvelin chose skip for the week.")).toBeTruthy();
  expect(screen.queryByRole("button", { name: /Copy rich text & open/ })).toBeNull();
});

it("explains an expired link", async () => {
  const { AccountApiError } = await import("../../../lib/account/api");
  vi.mocked(getRun).mockRejectedValue(new AccountApiError("bad_link", 401));
  render(<RedditPostingPage />);
  expect((await screen.findByRole("alert")).textContent).toMatch(/expired/);
});
