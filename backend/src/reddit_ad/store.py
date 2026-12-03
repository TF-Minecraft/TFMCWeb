"""Reddit ad storage and the Reddit submit link.

One ad (title, text, on/off), an ordered list of subreddits with the latest
post link for each, and up to MAX_IMAGES images staff attach by hand on Reddit.
"""
from __future__ import annotations

import io
import re
from urllib.parse import quote, urlencode

from PIL import Image

from src import database

MAX_TITLE = 300
MAX_BODY = 40000
MAX_SUBREDDITS = 20
MAX_IMAGES = 10
MAX_IMAGE_BYTES = 8 * 1024 * 1024
# Reddit's servers refuse very long addresses; past this the text is left for staff to paste.
MAX_SUBMIT_URL = 7000

SUBREDDIT_RE = re.compile(r"^[A-Za-z0-9_]{2,21}$")
_FORMATS = {"PNG": "image/png", "JPEG": "image/jpeg", "GIF": "image/gif", "WEBP": "image/webp"}


class RedditAdError(ValueError):
    """A request the ad can't take; the message is the API detail code."""


def post_url_ok(name: str, url: str) -> bool:
    prefix = f"https://www.reddit.com/r/{name.lower()}/"
    return url.lower().startswith(prefix) and len(url) <= 500 and not any(c.isspace() for c in url)


def clean_subreddit_name(raw: str) -> str:
    name = (raw or "").strip()
    for prefix in ("https://www.reddit.com/r/", "https://reddit.com/r/", "/r/", "r/"):
        if name.lower().startswith(prefix):
            name = name[len(prefix):]
    name = name.strip("/")
    if not SUBREDDIT_RE.match(name):
        raise RedditAdError("bad_subreddit")
    return name


def _image_row(row: dict) -> dict:
    return {
        "id": row["id"],
        "filename": row["filename"],
        "content_type": row["content_type"],
        "bytes": row["bytes"],
        "url": f"/reddit-ad/images/{row['id']}",
    }


def _sub_row(row: dict) -> dict:
    return {
        "name": row["name"],
        "title": row["title"],
        "flair": row["flair"],
        "post_url": row["post_url"],
        "posted_at": row["posted_at"].isoformat() if row["posted_at"] else None,
    }


def _subreddits(conn) -> list[dict]:
    rows = conn.execute(
        "SELECT name, title, flair, post_url, posted_at FROM reddit_ad_subreddits ORDER BY position, name"
    ).fetchall()
    return [_sub_row(row) for row in rows]


def get_ad() -> dict:
    with database.connect() as conn:
        ad = conn.execute("SELECT enabled, title, body, updated_at, updated_by FROM reddit_ad WHERE id").fetchone()
        images = conn.execute(
            "SELECT id, filename, content_type, octet_length(data) AS bytes FROM reddit_ad_images ORDER BY id"
        ).fetchall()
        subreddits = _subreddits(conn)
    ad = ad or {"enabled": False, "title": "", "body": "", "updated_at": None, "updated_by": ""}
    return {
        "enabled": ad["enabled"],
        "title": ad["title"],
        "body": ad["body"],
        "updated_at": ad["updated_at"].isoformat() if ad["updated_at"] else None,
        "updated_by": ad["updated_by"],
        "subreddits": subreddits,
        "images": [_image_row(row) for row in images],
    }


def save_ad(*, enabled: bool, title: str, body: str, subreddits: list[dict], actor: str) -> dict:
    title = (title or "").strip()
    body = (body or "").strip()
    if len(title) > MAX_TITLE:
        raise RedditAdError("title_too_long")
    if len(body) > MAX_BODY:
        raise RedditAdError("body_too_long")
    if len(subreddits) > MAX_SUBREDDITS:
        raise RedditAdError("too_many_subreddits")
    cleaned: list[dict] = []
    seen: set[str] = set()
    for sub in subreddits:
        name = clean_subreddit_name(str(sub.get("name") or ""))
        if name.lower() in seen:
            raise RedditAdError("duplicate_subreddit")
        seen.add(name.lower())
        sub_title = str(sub.get("title") or "").strip()
        flair = str(sub.get("flair") or "").strip()
        # None: keep the stored link, so a save never undoes a link the bot recorded meanwhile.
        post_url = None if sub.get("post_url") is None else str(sub["post_url"]).strip()
        if len(sub_title) > MAX_TITLE:
            raise RedditAdError("title_too_long")
        if len(flair) > 64:
            raise RedditAdError("flair_too_long")
        if post_url and not post_url_ok(name, post_url):
            raise RedditAdError("bad_post_url")
        cleaned.append({"name": name, "title": sub_title, "flair": flair, "post_url": post_url})

    with database.connect() as conn:
        conn.execute(
            "UPDATE reddit_ad SET enabled = %s, title = %s, body = %s, updated_at = now(), updated_by = %s WHERE id",
            (bool(enabled), title, body, actor),
        )
        old = {
            row["name"].lower(): row
            for row in conn.execute("SELECT name, post_url, posted_at FROM reddit_ad_subreddits").fetchall()
        }
        conn.execute("DELETE FROM reddit_ad_subreddits")
        for position, sub in enumerate(cleaned, start=1):
            before = old.get(sub["name"].lower())
            if sub["post_url"] is None:
                sub["post_url"] = before["post_url"] if before else ""
            same_link = before is not None and before["post_url"] == sub["post_url"]
            conn.execute(
                "INSERT INTO reddit_ad_subreddits (name, position, title, flair, post_url, posted_at) "
                "VALUES (%s, %s, %s, %s, %s, CASE WHEN %s THEN %s::timestamptz WHEN %s <> '' THEN now() END)",
                (
                    sub["name"], position, sub["title"], sub["flair"], sub["post_url"],
                    same_link, before["posted_at"] if before else None, sub["post_url"],
                ),
            )
    return get_ad()


def record_links(links: list[dict]) -> list[dict]:
    """Save the post link staff pasted for each subreddit. Unknown subreddits are refused."""
    with database.connect() as conn:
        names = {
            row["name"].lower(): row["name"]
            for row in conn.execute("SELECT name FROM reddit_ad_subreddits").fetchall()
        }
        updates = []
        for link in links:
            name = names.get(str(link.get("subreddit") or "").strip().lower())
            url = str(link.get("url") or "").strip()
            if name is None:
                raise RedditAdError("unknown_subreddit")
            if not post_url_ok(name, url):
                raise RedditAdError("bad_post_url")
            updates.append((url, name))
        for url, name in updates:
            conn.execute(
                "UPDATE reddit_ad_subreddits SET post_url = %s, posted_at = now() WHERE name = %s", (url, name)
            )
        return _subreddits(conn)


def add_image(filename: str, data: bytes) -> dict:
    if not data or len(data) > MAX_IMAGE_BYTES:
        raise RedditAdError("bad_image_size")
    try:
        with Image.open(io.BytesIO(data)) as probe:
            content_type = _FORMATS.get(probe.format or "")
            probe.verify()
    except Exception:
        raise RedditAdError("bad_image") from None
    if content_type is None:
        raise RedditAdError("bad_image")
    name = re.sub(r"[^A-Za-z0-9._-]+", "_", (filename or "").strip())[-100:].strip("._") or "image"
    extension = "." + content_type.split("/")[1].replace("jpeg", "jpg")
    if not name.lower().endswith(extension):
        name = name.rsplit(".", 1)[0][: 100 - len(extension)] + extension
    with database.connect() as conn:
        count = conn.execute("SELECT count(*) AS n FROM reddit_ad_images").fetchone()["n"]
        if count >= MAX_IMAGES:
            raise RedditAdError("too_many_images")
        row = conn.execute(
            "INSERT INTO reddit_ad_images (filename, content_type, data) VALUES (%s, %s, %s) "
            "RETURNING id, filename, content_type, octet_length(data) AS bytes",
            (name, content_type, data),
        ).fetchone()
    return _image_row(row)


def delete_image(image_id: int) -> bool:
    with database.connect() as conn:
        return conn.execute("DELETE FROM reddit_ad_images WHERE id = %s", (image_id,)).rowcount > 0


def get_image(image_id: int) -> dict | None:
    with database.connect() as conn:
        return conn.execute(
            "SELECT content_type, data FROM reddit_ad_images WHERE id = %s", (image_id,)
        ).fetchone()


def submit_url(name: str, title: str, body: str) -> str:
    """Reddit's new-post page for one subreddit with the title and, if it fits, the text filled in."""
    base = f"https://www.reddit.com/r/{quote(name, safe='')}/submit"
    with_text = f"{base}?{urlencode({'title': title, 'text': body, 'selftext': 'true'})}"
    if body and len(with_text) <= MAX_SUBMIT_URL:
        return with_text
    return f"{base}?{urlencode({'title': title})}" if title else base


def open_link(name: str) -> str | None:
    """Where the bot's subreddit button sends staff; None for a subreddit the ad doesn't list."""
    with database.connect() as conn:
        ad = conn.execute("SELECT title, body FROM reddit_ad WHERE id").fetchone()
        sub = conn.execute(
            "SELECT name, title FROM reddit_ad_subreddits WHERE lower(name) = lower(%s)", (name,)
        ).fetchone()
    if sub is None or ad is None:
        return None
    return submit_url(sub["name"], sub["title"] or ad["title"], ad["body"])
