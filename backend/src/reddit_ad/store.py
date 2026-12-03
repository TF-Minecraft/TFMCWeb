"""Reddit ad storage, the weekly posting runs and the Reddit submit link.

The ad: a title and text, per-subreddit overrides (title, text, flair, whether
images go with it), the latest post link per subreddit, and up to MAX_IMAGES
images. Each week the Discord bot opens a run; staff open the posting page with
a personal link the bot hands out, post each subreddit, and paste the post link
back. A run ends when every subreddit has a link, when staff skip the week, or
when the next week's run replaces it.
"""
from __future__ import annotations

import hashlib
import io
import re
import secrets
from datetime import datetime, timedelta, timezone
from urllib.parse import quote, urlencode, urlsplit

from PIL import Image

from src import database

MAX_TITLE = 300
MAX_BODY = 40000
MAX_SUBREDDITS = 20
MAX_IMAGES = 10
MAX_IMAGE_BYTES = 8 * 1024 * 1024
# Reddit's servers refuse very long addresses; past this only the title is filled in.
MAX_SUBMIT_URL = 7000
ACCESS_DAYS = 7
# Someone who opened a subreddit this recently is shown as posting it.
CLAIM_MINUTES = 10
LINKS_LOCK = "reddit_ad:links"
RUNS_LOCK = "reddit_ad:runs"

SUBREDDIT_RE = re.compile(r"^[A-Za-z0-9_]{2,21}$")
_POST_PATH_RE = re.compile(r"^/r/([A-Za-z0-9_]{2,21})/(comments|s)/([A-Za-z0-9_]+)(?:/([^/?#\s]*))?")
_FORMATS = {"PNG": "image/png", "JPEG": "image/jpeg", "GIF": "image/gif", "WEBP": "image/webp"}


class RedditAdError(ValueError):
    """A request the ad can't take; the message is the API detail code."""


class NotFound(LookupError):
    """No such run, image or posting link; the message is the API detail code."""


# --------------------
# Links and names
# --------------------

def parse_post_url(raw: str) -> tuple[str, str] | None:
    """(subreddit, clean link) for a Reddit post link, or None.

    Browser links are /r/<sub>/comments/<id>/<slug>; the app's Share button gives
    /r/<sub>/s/<code>. Old, new and mobile hosts all count; tracking queries go.
    """
    text = (raw or "").strip()
    if not text or len(text) > 500 or any(c.isspace() for c in text):
        return None
    if "://" not in text:
        text = "https://" + text
    try:
        parts = urlsplit(text)
        host = (parts.hostname or "").lower()
    except ValueError:  # e.g. an unmatched "[" in the host
        return None
    if parts.scheme not in ("http", "https") or not (host == "reddit.com" or host.endswith(".reddit.com")):
        return None
    match = _POST_PATH_RE.match(parts.path)
    if not match:
        return None
    sub, kind, post_id, slug = match.groups()
    path = f"/r/{sub}/{kind.lower()}/{post_id}"
    if kind.lower() == "comments":
        path += f"/{slug}/" if slug else ""
    clean = f"https://www.reddit.com{path}"
    return (sub, clean) if len(clean) <= 500 else None


def post_url_ok(name: str, url: str) -> bool:
    parsed = parse_post_url(url)
    return parsed is not None and parsed[0].lower() == name.lower() and parsed[1] == url


def clean_subreddit_name(raw: str) -> str:
    name = (raw or "").strip()
    for prefix in ("https://www.reddit.com/r/", "https://reddit.com/r/", "/r/", "r/"):
        if name.lower().startswith(prefix):
            name = name[len(prefix):]
    name = name.strip("/")
    if not SUBREDDIT_RE.match(name):
        raise RedditAdError("bad_subreddit")
    return name


def submit_url(name: str, title: str, body: str = "") -> str:
    """Reddit's new-post page for one subreddit with the title (and the text, if it fits) filled in.

    The posting page copies the text to the clipboard, so the text here is only a bonus.
    """
    base = f"https://www.reddit.com/r/{quote(name, safe='')}/submit"
    with_text = f"{base}?{urlencode({'title': title, 'text': body, 'selftext': 'true'})}"
    if body and len(with_text) <= MAX_SUBMIT_URL:
        return with_text
    return f"{base}?{urlencode({'title': title})}" if title else base


# --------------------
# The ad
# --------------------

def _iso(value) -> str | None:
    return value.isoformat() if value else None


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
        "body": row["body"],
        "flair": row["flair"],
        "images": row["images"],
        "note": row["note"],
        "post_url": row["post_url"],
        "posted_at": _iso(row["posted_at"]),
    }


def _subreddits(conn) -> list[dict]:
    rows = conn.execute(
        "SELECT name, title, body, flair, images, note, post_url, posted_at FROM reddit_ad_subreddits "
        "ORDER BY position, name"
    ).fetchall()
    return [_sub_row(row) for row in rows]


def _images(conn) -> list[dict]:
    rows = conn.execute(
        "SELECT id, filename, content_type, octet_length(data) AS bytes FROM reddit_ad_images ORDER BY id"
    ).fetchall()
    return [_image_row(row) for row in rows]


def _ad_row(conn) -> dict:
    ad = conn.execute("SELECT enabled, title, body, updated_at, updated_by FROM reddit_ad WHERE id").fetchone()
    return ad or {"enabled": False, "title": "", "body": "", "updated_at": None, "updated_by": ""}


def get_ad() -> dict:
    with database.connect() as conn:
        ad = _ad_row(conn)
        return {
            "enabled": ad["enabled"],
            "title": ad["title"],
            "body": ad["body"],
            "updated_at": _iso(ad["updated_at"]),
            "updated_by": ad["updated_by"],
            "subreddits": _subreddits(conn),
            "images": _images(conn),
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
        sub_body = str(sub.get("body") or "").strip()
        flair = str(sub.get("flair") or "").strip()
        note = str(sub.get("note") or "").strip()
        # None: keep the stored link, so a save never undoes a link saved meanwhile.
        post_url = None if sub.get("post_url") is None else str(sub["post_url"]).strip()
        if len(sub_title) > MAX_TITLE:
            raise RedditAdError("title_too_long")
        if len(sub_body) > MAX_BODY:
            raise RedditAdError("body_too_long")
        if len(flair) > 64:
            raise RedditAdError("flair_too_long")
        if len(note) > 500:
            raise RedditAdError("note_too_long")
        if post_url:
            parsed = parse_post_url(post_url)
            if parsed is None or parsed[0].lower() != name.lower():
                raise RedditAdError("bad_post_url")
            post_url = parsed[1]
        cleaned.append({
            "name": name, "title": sub_title, "body": sub_body, "flair": flair,
            "images": bool(sub.get("images", True)), "note": note, "post_url": post_url,
        })

    with database.connect() as conn:
        # record_post writes the same links; one at a time, so neither undoes the other.
        database.advisory_lock(conn, LINKS_LOCK)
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
                "INSERT INTO reddit_ad_subreddits (name, position, title, body, flair, images, note, post_url, posted_at) "
                "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, CASE WHEN %s THEN %s::timestamptz WHEN %s <> '' THEN now() END)",
                (
                    sub["name"], position, sub["title"], sub["body"], sub["flair"], sub["images"], sub["note"], sub["post_url"],
                    same_link, before["posted_at"] if before else None, sub["post_url"],
                ),
            )
    return get_ad()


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


# --------------------
# Weekly runs
# --------------------

def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _run_detail(conn, run_id: str, *, viewer: str = "") -> dict:
    run = conn.execute(
        "SELECT id, status, started_at, closed_at, skipped_by FROM reddit_ad_runs WHERE id = %s", (run_id,)
    ).fetchone()
    if run is None:
        raise NotFound("run_not_found")
    ad = _ad_row(conn)
    # By lower-case name: staff may re-case a subreddit in the panel while a run is open.
    subs = {row["name"].lower(): row for row in _subreddits(conn)}
    images = _images(conn)
    fresh = datetime.now(timezone.utc) - timedelta(minutes=CLAIM_MINUTES)
    posts = conn.execute(
        "SELECT subreddit, claimed_by, claimed_at, post_url, posted_by, posted_at FROM reddit_ad_run_posts "
        "WHERE run_id = %s ORDER BY position, subreddit",
        (run_id,),
    ).fetchall()
    out = []
    for post in posts:
        sub = subs.get(post["subreddit"].lower(), {})
        title = sub.get("title") or ad["title"]
        body = sub.get("body") or ad["body"]
        claimed = bool(post["claimed_by"]) and not post["post_url"] and post["claimed_at"] and post["claimed_at"] >= fresh
        out.append({
            "name": post["subreddit"],
            "title": title,
            "body": body,
            "flair": sub.get("flair", ""),
            "images": sub.get("images", True),
            "note": sub.get("note", ""),
            "submit_url": submit_url(post["subreddit"], title, body),
            # The latest link for the voting text: this week's, or the one before.
            "post_url": post["post_url"] or sub.get("post_url", ""),
            "posted_by": post["posted_by"],
            "posted_at": _iso(post["posted_at"]),
            "posted": bool(post["post_url"]),
            "claimed_by": post["claimed_by"] if claimed else "",
        })
    posted = sum(1 for sub in out if sub["posted"])
    return {
        "id": run["id"],
        "status": run["status"],
        "started_at": _iso(run["started_at"]),
        "closed_at": _iso(run["closed_at"]),
        "skipped_by": run["skipped_by"],
        "posted": posted,
        "total": len(out),
        "subreddits": out,
        "images": images,
        "viewer": viewer,
    }


def start_run() -> dict:
    """Open this week's run for every listed subreddit, replacing any run still open."""
    with database.connect() as conn:
        database.advisory_lock(conn, RUNS_LOCK)
        ad = _ad_row(conn)
        names = [row["name"] for row in conn.execute(
            "SELECT name FROM reddit_ad_subreddits ORDER BY position, name").fetchall()]
        if not ad["enabled"]:
            raise RedditAdError("ad_off")
        if not ad["title"] or not names:
            raise RedditAdError("ad_incomplete")
        conn.execute(
            "UPDATE reddit_ad_runs SET status = 'replaced', closed_at = now() WHERE status = 'open'"
        )
        run_id = secrets.token_hex(6)
        conn.execute("INSERT INTO reddit_ad_runs (id) VALUES (%s)", (run_id,))
        for position, name in enumerate(names, start=1):
            conn.execute(
                "INSERT INTO reddit_ad_run_posts (run_id, subreddit, position) VALUES (%s, %s, %s)",
                (run_id, name, position),
            )
        return _run_detail(conn, run_id)


def get_run(run_id: str, *, viewer: str = "") -> dict:
    with database.connect() as conn:
        return _run_detail(conn, run_id, viewer=viewer)


def open_run_id() -> str | None:
    with database.connect() as conn:
        row = conn.execute("SELECT id FROM reddit_ad_runs WHERE status = 'open'").fetchone()
        return row["id"] if row else None


def grant_access(run_id: str, discord_user_id: str, name: str) -> str:
    """A personal posting-page token for one staff member and one run."""
    discord_user_id = str(discord_user_id or "").strip()
    name = (name or "").strip()[:100]
    if not re.fullmatch(r"[0-9]{1,20}", discord_user_id) or not name:
        raise RedditAdError("bad_person")
    token = secrets.token_urlsafe(24)
    with database.connect() as conn:
        run = conn.execute("SELECT status FROM reddit_ad_runs WHERE id = %s", (run_id,)).fetchone()
        if run is None:
            raise NotFound("run_not_found")
        if run["status"] != "open":
            raise RedditAdError("run_closed")
        conn.execute(
            "INSERT INTO reddit_ad_access (token_hash, run_id, discord_user_id, name, expires_at) "
            "VALUES (%s, %s, %s, %s, now() + %s * interval '1 day')",
            (_hash(token), run_id, discord_user_id, name, ACCESS_DAYS),
        )
    return token


def access(token: str) -> dict:
    """{run_id, name} for a posting-page token, or NotFound."""
    if not token or len(token) > 100:
        raise NotFound("bad_link")
    with database.connect() as conn:
        row = conn.execute(
            "SELECT run_id, name FROM reddit_ad_access WHERE token_hash = %s AND expires_at > now()",
            (_hash(token),),
        ).fetchone()
    if row is None:
        raise NotFound("bad_link")
    return row


def _open_run(conn, run_id: str) -> None:
    run = conn.execute("SELECT status FROM reddit_ad_runs WHERE id = %s FOR UPDATE", (run_id,)).fetchone()
    if run is None:
        raise NotFound("run_not_found")
    if run["status"] != "open":
        raise RedditAdError("run_closed")


def claim(run_id: str, subreddit: str, name: str) -> dict:
    """Mark a subreddit as being posted by someone (shown to others for CLAIM_MINUTES)."""
    with database.connect() as conn:
        _open_run(conn, run_id)
        updated = conn.execute(
            "UPDATE reddit_ad_run_posts SET claimed_by = %s, claimed_at = now() "
            "WHERE run_id = %s AND lower(subreddit) = lower(%s) AND post_url = ''",
            (name, run_id, subreddit),
        ).rowcount
        if not updated:
            exists = conn.execute(
                "SELECT 1 FROM reddit_ad_run_posts WHERE run_id = %s AND lower(subreddit) = lower(%s)",
                (run_id, subreddit),
            ).fetchone()
            if exists is None:
                raise RedditAdError("unknown_subreddit")
        return _run_detail(conn, run_id, viewer=name)


def record_post(run_id: str, url: str, name: str) -> dict:
    """Save a pasted post link; the subreddit comes from the link itself."""
    parsed = parse_post_url(url)
    if parsed is None:
        raise RedditAdError("bad_post_url")
    sub, clean = parsed
    with database.connect() as conn:
        database.advisory_lock(conn, LINKS_LOCK)
        _open_run(conn, run_id)
        row = conn.execute(
            "SELECT subreddit FROM reddit_ad_run_posts WHERE run_id = %s AND lower(subreddit) = lower(%s)",
            (run_id, sub),
        ).fetchone()
        if row is None:
            raise RedditAdError("unknown_subreddit")
        name_in_ad = row["subreddit"]
        clean = f"https://www.reddit.com/r/{name_in_ad}/" + clean.split("/", 5)[5]
        conn.execute(
            "UPDATE reddit_ad_run_posts SET post_url = %s, posted_by = %s, posted_at = now() "
            "WHERE run_id = %s AND subreddit = %s",
            (clean, name, run_id, name_in_ad),
        )
        conn.execute(
            "UPDATE reddit_ad_subreddits SET post_url = %s, posted_at = now() WHERE lower(name) = lower(%s)",
            (clean, name_in_ad),
        )
        left = conn.execute(
            "SELECT count(*) AS n FROM reddit_ad_run_posts WHERE run_id = %s AND post_url = ''", (run_id,)
        ).fetchone()["n"]
        if left == 0:
            conn.execute("UPDATE reddit_ad_runs SET status = 'done', closed_at = now() WHERE id = %s", (run_id,))
        return _run_detail(conn, run_id, viewer=name)


def skip_run(run_id: str, name: str) -> dict:
    name = (name or "").strip()[:100]
    if not name:
        raise RedditAdError("bad_person")
    with database.connect() as conn:
        _open_run(conn, run_id)
        conn.execute(
            "UPDATE reddit_ad_runs SET status = 'skipped', closed_at = now(), skipped_by = %s WHERE id = %s",
            (name, run_id),
        )
        return _run_detail(conn, run_id)
