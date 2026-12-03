/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import RedditAdEditor from "./RedditAdEditor";
import { linksMessage, saveRedditAd, type RedditAd, type RedditAdInput } from "../../../lib/admin/redditAd";

vi.mock("../../../lib/admin/redditAd", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../lib/admin/redditAd")>()),
  saveRedditAd: vi.fn(),
  redditImageUrl: (image: { url: string }) => `https://api.test${image.url}`,
}));

const AD: RedditAd = {
  enabled: true,
  title: "TFMC | Roleplay",
  body: "Join us",
  updated_at: null,
  updated_by: "",
  images: [],
  subreddits: [
    {
      name: "mcservers",
      title: "",
      body: "",
      flair: "",
      images: false,
      note: "",
      post_url: "https://www.reddit.com/r/mcservers/comments/1/a/",
    },
    { name: "smp", title: "", body: "No links", flair: "Java", images: true, note: "!approve", post_url: "" },
  ],
};

/** What the server answers: the saved ad, keeping stored links for rows sent without one. */
async function echo(input: RedditAdInput): Promise<RedditAd> {
  return {
    ...AD,
    ...input,
    updated_by: "mod",
    subreddits: input.subreddits.map((sub) => ({
      ...sub,
      post_url: sub.post_url ?? AD.subreddits.find((old) => old.name === sub.name)?.post_url ?? "",
    })),
  };
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it("builds the links message the bot posts", () => {
  expect(linksMessage(AD.subreddits)).toBe(
    "## Check out our Reddit advertisements!\n" +
      "We will update these links regularly with new posts - be sure to check them out!\n\n" +
      "1. [r/mcservers](https://www.reddit.com/r/mcservers/comments/1/a/)",
  );
});

it("saves edits, dropping empty rows and r/ prefixes", async () => {
  vi.mocked(saveRedditAd).mockImplementation(echo);
  render(<RedditAdEditor initial={AD} />);
  const save = screen.getByRole("button", { name: "Save" }) as HTMLButtonElement;
  expect(save.disabled).toBe(true);

  fireEvent.change(screen.getByLabelText("Title"), { target: { value: "TFMC | New" } });
  fireEvent.click(screen.getByRole("button", { name: "Add subreddit" }));
  fireEvent.change(screen.getByLabelText("Subreddit 3"), { target: { value: "r/MinecraftServer" } });
  fireEvent.click(screen.getByRole("button", { name: "Add subreddit" }));
  expect(save.disabled).toBe(false);
  fireEvent.click(save);

  expect(await screen.findByRole("status")).toBeTruthy();
  expect(saveRedditAd).toHaveBeenCalledWith({
    enabled: true,
    title: "TFMC | New",
    body: "Join us",
    // Unchanged links are left out so the server keeps whatever the bot saved meanwhile.
    subreddits: [
      { name: "mcservers", title: "", body: "", flair: "", images: false, note: "" },
      { name: "smp", title: "", body: "No links", flair: "Java", images: true, note: "!approve" },
      { name: "MinecraftServer", title: "", body: "", flair: "", images: true, note: "", post_url: "" },
    ],
  });
});

it("sends a post link staff edited", async () => {
  vi.mocked(saveRedditAd).mockImplementation(echo);
  render(<RedditAdEditor initial={AD} />);
  const link = "https://www.reddit.com/r/smp/comments/9/z/";
  fireEvent.change(screen.getByLabelText("Post link for subreddit 2"), { target: { value: link } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await screen.findByRole("status");
  expect(vi.mocked(saveRedditAd).mock.calls[0][0].subreddits[1]).toEqual({
    name: "smp",
    title: "",
    body: "No links",
    flair: "Java",
    images: true,
    note: "!approve",
    post_url: link,
  });
});

it("shows what the API refused", async () => {
  const { AccountApiError } = await import("../../../lib/account/api");
  vi.mocked(saveRedditAd).mockRejectedValue(new AccountApiError("duplicate_subreddit", 400));
  render(<RedditAdEditor initial={AD} />);
  fireEvent.change(screen.getByLabelText("Text (Reddit markdown)"), { target: { value: "Changed" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  expect((await screen.findByRole("alert")).textContent).toBe("A subreddit is listed twice.");
});
