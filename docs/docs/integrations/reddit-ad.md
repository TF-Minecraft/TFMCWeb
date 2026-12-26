# Weekly Reddit ad

Staff keep the server's Reddit ad in **Staff panel → Reddit** (`/admin/reddit`, `manage_reddit_ad`, moderator and above). Each week the `redditad` cog in [tfmc_bot](https://github.com/Drefvelin/tfmc_bot) opens a run and asks staff in `#bot-feed` to post it. Staff post from the **posting page** (`/reddit-post`) on any device. Reddit has no API access for this, so a person always presses Post on Reddit.

## What staff edit

| Field | Notes |
|-------|-------|
| Post it every week | Off: the bot's weekly run is refused (`ad_off`). |
| Title, text | Reddit markdown. Used for every subreddit without its own. |
| Subreddits | Ordered, up to 20; the posting page offers them in this order. Each has an optional own title and own text (for subreddits with their own rules, such as no links), the flair to pick, whether it takes images, an optional reminder shown on its posting card, and its latest post link. |
| Images | Up to 10 PNG/JPEG/GIF/WebP images, 8 MB each, saved on upload. |

Migration `0016_reddit_ad.sql` seeds the ad as it was last posted (December 2026): the text, r/smp's no-links text, r/MinecraftServers' and r/MinecraftServerShare's text without the website line, the Java titles, flairs, the two text-only subreddits, and the seven post links. The two images are added after deploy. Migration `0017_reddit_ad_notes.sql` adds the reminders and moves r/mcservers last with the reminder to comment `!approve` on the post.

Why the texts differ: the staff member who posted the ad found that automod starts removing posts with the website link after about the third subreddit, especially from low-karma accounts. Only r/MinecraftServer, r/MinecraftRoleplay and r/MinecraftServerFinder get it, plus r/mcservers last: its automod holds the post until the author comments `!approve` on it.

## The week

1. The bot calls `POST /reddit-ad/staff/runs` (Saturday 18:00 Europe/Berlin by default). That opens a run for every listed subreddit and marks a run still open as `replaced`.
2. **Post the ad** in Discord calls `POST /reddit-ad/staff/runs/{id}/access` with the presser's Discord id and display name, and replies with `https://www.tfminecraft.net/reddit-post?t=<token>`. The token is personal, lasts 7 days, works only for that run, and only its hash is stored. Signed-in staff can open `/reddit-post` without a token.
3. The posting page reads `GET /reddit-ad/run` every 5 seconds. **Copy rich text & open r/…** copies HTML and a plain Markdown alternative, opens Reddit with only the title filled in, and calls `POST /reddit-ad/run/claim`, so others see "… is posting this one" for 10 minutes. Paste normally into the empty Rich Text editor. If Reddit shows literal formatting marks, choose **Copy Markdown**, switch Reddit to Markdown, clear the body and paste again. If rich copy fails, the page tries plain Markdown automatically. If both fail, select the supplied Markdown manually. Use Markdown for Reddit-specific syntax such as spoilers. **Preview rich text** in the staff panel shows the formatted default or override before copying. **Paste link** sends the clipboard to `POST /reddit-ad/run/post`: the subreddit comes from the link, `/comments/` and the app's `/s/` share links both work, and tracking queries are dropped. The link also becomes the subreddit's latest link. When every subreddit has one, the run is `done`.
4. The bot follows the run with `GET /reddit-ad/staff/runs/{id}`, posts the links message, and after an hour pings Staff. **Skip this week** calls `POST /reddit-ad/staff/runs/{id}/skip` and the run is `skipped` with the skipper's name.

## API

| Route | Auth | Purpose |
|-------|------|---------|
| `GET /reddit-ad/staff` | `X-Staff-Key` or panel account | Ad, subreddits with latest links, image list |
| `PUT /reddit-ad/staff` | panel account, site origin | Save the ad. A subreddit sent without `post_url` keeps its stored link. |
| `POST /reddit-ad/staff/images`, `DELETE /reddit-ad/staff/images/{id}` | panel account, site origin | Images |
| `GET /reddit-ad/images/{id}` | public | An image |
| `POST /reddit-ad/staff/runs` | `X-Staff-Key` | Open this week's run (`ad_off`, `ad_incomplete`) |
| `GET /reddit-ad/staff/runs/{id}` | `X-Staff-Key` | Run with per-subreddit title, text, flair, submit link, claim, poster and link |
| `POST /reddit-ad/staff/runs/{id}/access` | `X-Staff-Key` | `{discord_user_id, name}` → personal posting-page path |
| `POST /reddit-ad/staff/runs/{id}/skip` | `X-Staff-Key` | `{discord_user_id, name}` → skipped run (409 `run_closed` if already closed) |
| `GET /reddit-ad/run` | `X-Reddit-Ad-Token` or panel account | The run for the posting page |
| `POST /reddit-ad/run/claim` | token or panel account (site origin) | `{subreddit}` |
| `POST /reddit-ad/run/post` | token or panel account (site origin) | `{url}` |

Tables: `reddit_ad` (single row), `reddit_ad_subreddits`, `reddit_ad_images`, `reddit_ad_runs` (one open at a time), `reddit_ad_run_posts`, `reddit_ad_access`.
