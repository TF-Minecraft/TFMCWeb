/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import RedditAdEditor from "./RedditAdEditor";
import { linksMessage, saveRedditAd, type RedditAd } from "../../../lib/admin/redditAd";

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
      flair: "",
      post_url: "https://www.reddit.com/r/mcservers/comments/1/a/",
    },
    { name: "smp", title: "", flair: "Java", post_url: "" },
  ],
};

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
  vi.mocked(saveRedditAd).mockImplementation(async (input) => ({
    ...AD,
    ...input,
    updated_by: "mod",
  }));
  render(<RedditAdEditor initial={AD} />);
  const save = screen.getByRole("button", {
    name: "Save",
  }) as HTMLButtonElement;
  expect(save.disabled).toBe(true);

  fireEvent.change(screen.getByLabelText("Title"), {
    target: { value: "TFMC | New" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add subreddit" }));
  fireEvent.change(screen.getByLabelText("Subreddit 3"), {
    target: { value: "r/MinecraftServer" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add subreddit" }));
  expect(save.disabled).toBe(false);
  fireEvent.click(save);

  expect(await screen.findByRole("status")).toBeTruthy();
  expect(saveRedditAd).toHaveBeenCalledWith({
    enabled: true,
    title: "TFMC | New",
    body: "Join us",
    subreddits: [
      {
        name: "mcservers",
        title: "",
        flair: "",
        post_url: "https://www.reddit.com/r/mcservers/comments/1/a/",
      },
      { name: "smp", title: "", flair: "Java", post_url: "" },
      { name: "MinecraftServer", title: "", flair: "", post_url: "" },
    ],
  });
});

it("shows what the API refused", async () => {
  const { AccountApiError } = await import("../../../lib/account/api");
  vi.mocked(saveRedditAd).mockRejectedValue(new AccountApiError("duplicate_subreddit", 400));
  render(<RedditAdEditor initial={AD} />);
  fireEvent.change(screen.getByLabelText("Text (Reddit markdown)"), {
    target: { value: "Changed" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  expect((await screen.findByRole("alert")).textContent).toBe("A subreddit is listed twice.");
});
