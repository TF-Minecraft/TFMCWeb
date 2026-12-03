import { AccountApiError } from "../account/api";
import { detailMessage, getApiBase, parseJson } from "../site/api";
import { adminRequest } from "./api";

export type RedditSubreddit = {
  name: string;
  /** Empty: the ad's title. */
  title: string;
  flair: string;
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
  subreddits: (Pick<RedditSubreddit, "name" | "title" | "flair"> & { post_url?: string })[];
};

const ERRORS: Record<string, string> = {
  bad_subreddit: "A subreddit name can only use letters, numbers and _, 2 to 21 characters.",
  duplicate_subreddit: "A subreddit is listed twice.",
  too_many_subreddits: "List 20 subreddits or fewer.",
  title_too_long: "Reddit titles are at most 300 characters.",
  body_too_long: "The text is longer than Reddit allows (40,000 characters).",
  flair_too_long: "Flair names are at most 64 characters.",
  bad_post_url: "A post link must be a https://www.reddit.com/r/<that subreddit>/… link.",
  bad_image: "That file isn’t a PNG, JPEG, GIF or WebP image.",
  bad_image_size: "Images can be up to 8 MB.",
  too_many_images: "The ad can have up to 10 images.",
  image_not_found: "That image was already removed.",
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
