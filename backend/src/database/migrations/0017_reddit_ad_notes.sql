-- A reminder per subreddit on the posting page, and r/mcservers moved last.
-- Advice from the staff member who has posted the ad (December 2026): only four
-- subreddits get the website link before automod removes posts, and r/mcservers'
-- automod holds a post with the link until its author comments !approve, so it goes last.

ALTER TABLE reddit_ad_subreddits
    ADD COLUMN note text COLLATE "C" NOT NULL DEFAULT '' CHECK (length(note) <= 500);

UPDATE reddit_ad_subreddits
SET note = 'Automod holds this post because of the website link. After posting, comment !approve on your own post to release it.',
    position = (SELECT coalesce(max(position), 0) + 1 FROM reddit_ad_subreddits)
WHERE name = 'mcservers';
