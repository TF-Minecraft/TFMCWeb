# Weekly Reddit ad

Staff keep the server's Reddit ad in **Staff panel → Reddit** (`/admin/reddit`, `manage_reddit_ad`, moderator and above). The `redditad` cog in [tfmc_bot](https://github.com/Drefvelin/tfmc_bot) posts it to `#bot-feed` once a week. Any staff member posts it on Reddit from their own phone or computer and pastes the post links back. Reddit has no API access for this, so a person always presses Post on Reddit.

## What staff edit

| Field | Notes |
|-------|-------|
| Post it every week | Off: the weekly post is skipped (`/redditad post` still refuses until it is on). |
| Title, text | The text is Reddit markdown, up to 40,000 characters. The same text every week. |
| Subreddits | Ordered list, up to 20. Optional own title (for subreddits with a title format), flair reminder, and the latest post link. |
| Images | Up to 10 PNG/JPEG/GIF/WebP images, 8 MB each, saved on upload. The bot attaches them so staff can add them on Reddit. |

The panel also shows the links message for the voting text with a Copy button.

## Weekly flow

1. At the configured day and hour (default Saturday 18:00 Europe/Berlin, when ads on these subreddits score best) the cog reads `GET /reddit-ad/staff` and posts to `#bot-feed`: a header with the images, the title, the text (split over several messages past 1,900 characters), then the subreddit list with one button per subreddit and **Add post links**.
2. A subreddit button opens `GET /reddit-ad/open/<name>`, which redirects to `https://www.reddit.com/r/<name>/submit` with `title` (the subreddit's own title, or the ad's) and `text` filled in. When the address would pass 7,000 characters only the title is filled in, and staff copy the text from Discord (**Copy Text** on the message).
3. **Add post links** (Staff role) opens a box for one or more links. `/r/<sub>/comments/…` and the app's `/r/<sub>/s/…` share links are both accepted; tracking query strings are dropped. The cog saves them with `POST /reddit-ad/staff/links`.
4. After the first link that week the cog posts the links message in `#bot-feed` and edits it as more links arrive. Subreddits not reposted that week keep their previous link.

## API

| Route | Auth | Purpose |
|-------|------|---------|
| `GET /reddit-ad/staff` | `X-Staff-Key` or panel account | Ad, subreddits with latest links, image list |
| `PUT /reddit-ad/staff` | panel account, site origin | Save title, text, on/off and subreddits. A subreddit kept with the same link keeps its `posted_at`. |
| `POST /reddit-ad/staff/links` | `X-Staff-Key` or panel account | `{"links": [{"subreddit", "url"}]}`; the link must be `https://www.reddit.com/r/<that subreddit>/…` |
| `POST /reddit-ad/staff/images` | panel account, site origin | Multipart `file` upload |
| `DELETE /reddit-ad/staff/images/{id}` | panel account, site origin | Remove an image |
| `GET /reddit-ad/images/{id}` | public | The image |
| `GET /reddit-ad/open/{name}` | public | 302 to Reddit's submit page with the ad filled in |

Tables: `reddit_ad` (single row), `reddit_ad_subreddits`, `reddit_ad_images` (migration `0016_reddit_ad.sql`, which also seeds the seven subreddits and their links at the time).
