import { AccountApiError } from "../account/api";
import { detailMessage, getApiBase, parseJson } from "../site/api";
import { adminRequest } from "./api";

export type RedditSubreddit = {
  name: string;
  /** Empty: the ad's title. */
  title: string;
  /** Empty: the ad's text. */
  body: string;
  flair: string;
  /** Text-only subreddits get no images. */
  images: boolean;
  /** Shown on the posting page, e.g. an automod step. */
  note: string;
  post_url: string;
  posted_at?: string | null;
};

export type RedditImage = {
  id: number;
  filename: string;
  content_type: string;
  bytes: number;
  url: string;
};

export type RedditAd = {
  enabled: boolean;
  title: string;
  body: string;
  updated_at: string | null;
  updated_by: string;
  subreddits: RedditSubreddit[];
  images: RedditImage[];
};

export type RedditAdInput = Pick<RedditAd, "enabled" | "title" | "body"> & {
  /** Leave post_url out to keep the stored link. */
  subreddits: (Pick<RedditSubreddit, "name" | "title" | "body" | "flair" | "images" | "note"> & {
    post_url?: string;
  })[];
};

const ERRORS: Record<string, string> = {
  bad_subreddit: "A subreddit name can only use letters, numbers and _, 2 to 21 characters.",
  duplicate_subreddit: "A subreddit is listed twice.",
  too_many_subreddits: "List 20 subreddits or fewer.",
  title_too_long: "Reddit titles are at most 300 characters.",
  body_too_long: "The text is longer than Reddit allows (40,000 characters).",
  flair_too_long: "Flair names are at most 64 characters.",
  bad_image: "That file isn’t a PNG, JPEG, GIF or WebP image.",
  bad_image_size: "Images can be up to 8 MB.",
  too_many_images: "The ad can have up to 10 images.",
  image_not_found: "That image was already removed.",
  note_too_long: "A reminder can be up to 500 characters.",
  bad_post_url: "That isn’t a Reddit post link. On Reddit, use Share, then Copy link.",
  unknown_subreddit: "That post is in a subreddit this ad doesn’t go to.",
  run_closed: "This week’s ad is already finished or skipped.",
  bad_link: "This posting link has expired. Press Post the ad in Discord for a new one.",
  no_open_run: "There’s no Reddit ad to post right now. The bot opens one every week.",
};

export function redditAdErrorMessage(err: unknown): string | null {
  return err instanceof AccountApiError ? (ERRORS[err.message] ?? null) : null;
}

export function getRedditAd(): Promise<RedditAd> {
  return adminRequest("/reddit-ad/staff");
}

export function saveRedditAd(body: RedditAdInput): Promise<RedditAd> {
  return adminRequest("/reddit-ad/staff", {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export async function uploadRedditImage(file: File): Promise<RedditImage> {
  const form = new FormData();
  form.append("file", file);
  // Not adminRequest: the browser must set the multipart Content-Type itself.
  const res = await fetch(`${getApiBase()}/reddit-ad/staff/images`, {
    method: "POST",
    body: form,
    credentials: "include",
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  const data = await parseJson(res);
  if (!res.ok) throw new AccountApiError(detailMessage(data, `Request failed (${res.status})`), res.status);
  return data as RedditImage;
}

export function deleteRedditImage(id: number): Promise<unknown> {
  return adminRequest(`/reddit-ad/staff/images/${id}`, { method: "DELETE" });
}

export function redditImageUrl(image: RedditImage): string {
  return `${getApiBase()}${image.url}`;
}

/** The message the bot posts for the voting text, built the same way. */
export function linksMessage(subreddits: Pick<RedditSubreddit, "name" | "post_url">[]): string {
  const lines = [
    "## Check out our Reddit advertisements!",
    "We will update these links regularly with new posts - be sure to check them out!",
    "",
  ];
  subreddits
    .filter((sub) => sub.post_url.trim())
    .forEach((sub, index) => lines.push(`${index + 1}. [r/${sub.name}](${sub.post_url.trim()})`));
  return lines.join("\n");
}

// --------------------
// Posting page
// --------------------

export type RunSubreddit = {
  name: string;
  title: string;
  body: string;
  flair: string;
  images: boolean;
  note: string;
  submit_url: string;
  post_url: string;
  posted: boolean;
  posted_by: string;
  posted_at: string | null;
  claimed_by: string;
};

export type RedditRun = {
  id: string;
  status: "open" | "done" | "skipped" | "replaced";
  started_at: string | null;
  closed_at: string | null;
  skipped_by: string;
  posted: number;
  total: number;
  subreddits: RunSubreddit[];
  images: RedditImage[];
  viewer: string;
};

/** The personal link the bot hands out carries a token; signed-in staff need none. */
async function runRequest<T>(path: string, token: string | null, body?: unknown): Promise<T> {
  const res = await fetch(`${getApiBase()}${path}`, {
    method: body === undefined ? "GET" : "POST",
    credentials: "include",
    cache: "no-store",
    headers: {
      Accept: "application/json",
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      ...(token ? { "X-Reddit-Ad-Token": token } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await parseJson(res);
  if (!res.ok) throw new AccountApiError(detailMessage(data, `Request failed (${res.status})`), res.status);
  return data as T;
}

export function getRun(token: string | null): Promise<RedditRun> {
  return runRequest("/reddit-ad/run", token);
}

/** run_id: the run on screen, so a write for a week that was replaced meanwhile is refused. */
export function claimSubreddit(token: string | null, subreddit: string, runId: string): Promise<RedditRun> {
  return runRequest("/reddit-ad/run/claim", token, { subreddit, run_id: runId });
}

export function savePostLink(token: string | null, url: string, runId: string): Promise<RedditRun> {
  return runRequest("/reddit-ad/run/post", token, { url, run_id: runId });
}
