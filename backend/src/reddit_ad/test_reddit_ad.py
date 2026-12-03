"""Reddit ad: panel edits, the bot's key, post links, images and the Reddit submit link."""
import io
from urllib.parse import parse_qs, urlsplit

import pytest
from fastapi import FastAPI
from PIL import Image

from src.api import auth_routes, reddit_ad_routes
from src.auth.test_admin import ORIGIN, account, client
from src.reddit_ad import store

BOT = {"X-Staff-Key": "bot-key"}


@pytest.fixture
def app(database, postgres, monkeypatch):
    monkeypatch.setenv("DISCORD_AUTH_ENABLED", "1")
    monkeypatch.setenv("DISCORD_CLIENT_ID", "client-id")
    monkeypatch.setenv("DISCORD_CLIENT_SECRET", "client-secret")
    monkeypatch.setenv("DISCORD_GUILD_ID", "999999999999999999")
    monkeypatch.setenv("SITE_PUBLIC_URL", "https://www.tfminecraft.net")
    monkeypatch.delenv("DISCORD_REDIRECT_URI", raising=False)
    monkeypatch.delenv("PS_PRODUCTION", raising=False)
    monkeypatch.setenv("STAFF_KEY", "bot-key")
    app = FastAPI()
    app.include_router(auth_routes.auth_router)
    app.include_router(reddit_ad_routes.reddit_ad_router)
    return app


def png(size=(4, 4)) -> bytes:
    out = io.BytesIO()
    Image.new("RGB", size, (200, 30, 30)).save(out, format="PNG")
    return out.getvalue()


def mod(database):
    return account(database, "mod", role="mod")[1]


def ad_body(**overrides):
    body = {
        "enabled": True,
        "title": "TFMC | Roleplay | Vanilla",
        "body": "Join us!\n\n**IP:** play.tfminecraft.net",
        "subreddits": [
            {"name": "mcservers", "flair": "Java"},
            {"name": "r/smp", "title": "[Java] TFMC"},
        ],
    }
    body.update(overrides)
    return body


# --------------------
# Pure helpers
# --------------------

def test_submit_url_fills_title_and_text():
    url = store.submit_url("smp", "TFMC & friends", "Line one\nLine two")
    parts = urlsplit(url)
    assert parts.netloc == "www.reddit.com" and parts.path == "/r/smp/submit"
    assert parse_qs(parts.query) == {"title": ["TFMC & friends"], "text": ["Line one\nLine two"], "selftext": ["true"]}


def test_submit_url_drops_text_too_long_for_an_address():
    url = store.submit_url("smp", "TFMC", "x" * 10000)
    assert parse_qs(urlsplit(url).query) == {"title": ["TFMC"]}


def test_subreddit_names():
    assert store.clean_subreddit_name(" r/MinecraftServer ") == "MinecraftServer"
    assert store.clean_subreddit_name("https://www.reddit.com/r/smp/") == "smp"
    for bad in ("", "a", "has space", "x" * 22, "../etc"):
        with pytest.raises(store.RedditAdError):
            store.clean_subreddit_name(bad)


def test_post_links_must_be_for_that_subreddit():
    assert store.post_url_ok("smp", "https://www.reddit.com/r/smp/comments/1/x/")
    assert store.post_url_ok("smp", "https://www.reddit.com/r/SMP/s/AbC")
    assert not store.post_url_ok("smp", "https://www.reddit.com/r/mcservers/comments/1/x/")
    assert not store.post_url_ok("smp", "https://evil.example/r/smp/")


# --------------------
# Routes
# --------------------

def test_migration_seeds_the_current_subreddits(app):
    ad = client(app).get("/reddit-ad/staff", headers=BOT).json()
    assert [sub["name"] for sub in ad["subreddits"]] == [
        "MinecraftServer", "MinecraftRoleplay", "mcservers", "MinecraftServerFinder",
        "MinecraftServers", "MinecraftServerShare", "smp",
    ]
    assert all(sub["post_url"].startswith(f"https://www.reddit.com/r/{sub['name']}/comments/") for sub in ad["subreddits"])
    assert ad["enabled"] is True and ad["title"] == "" and ad["images"] == []


def test_needs_a_staff_account_or_the_bot_key(app, database):
    assert client(app).get("/reddit-ad/staff").status_code == 401
    _, player = account(database, "player")
    assert client(app, player).get("/reddit-ad/staff").json() == {"detail": "forbidden"}
    assert client(app).get("/reddit-ad/staff", headers={"X-Staff-Key": "wrong"}).status_code == 401
    assert client(app, mod(database)).get("/reddit-ad/staff").status_code == 200


def test_only_the_panel_edits_the_ad(app, database):
    assert client(app).put("/reddit-ad/staff", json=ad_body(), headers={**BOT, **ORIGIN}).status_code == 401
    token = mod(database)
    assert client(app, token).put("/reddit-ad/staff", json=ad_body()).json() == {"detail": "bad_origin"}


def test_mod_saves_the_ad_and_keeps_links_of_kept_subreddits(app, database):
    token = mod(database)
    before = {s["name"]: s for s in client(app).get("/reddit-ad/staff", headers=BOT).json()["subreddits"]}
    res = client(app, token).put("/reddit-ad/staff", json=ad_body(), headers=ORIGIN)
    assert res.status_code == 200, res.text
    ad = res.json()
    assert ad["title"] == "TFMC | Roleplay | Vanilla" and ad["updated_by"] == "mod"
    assert [(s["name"], s["title"], s["flair"]) for s in ad["subreddits"]] == [
        ("mcservers", "", "Java"),
        ("smp", "[Java] TFMC", ""),
    ]
    # mcservers was sent without a link, so it keeps the one from the migration.
    assert ad["subreddits"][0]["post_url"] == before["mcservers"]["post_url"]
    assert ad["subreddits"][1]["post_url"] == before["smp"]["post_url"]
    # An empty link sent on purpose clears it.
    cleared = ad_body(subreddits=[{"name": "mcservers", "post_url": ""}, {"name": "smp", "title": "[Java] TFMC"}])
    ad = client(app, token).put("/reddit-ad/staff", json=cleared, headers=ORIGIN).json()
    assert ad["subreddits"][0]["post_url"] == "" and ad["subreddits"][0]["posted_at"] is None
    # A row sent without a link keeps the stored one, even if the bot saved it after the panel loaded.
    link = "https://www.reddit.com/r/smp/comments/new1/x/"
    client(app).post("/reddit-ad/staff/links", json={"links": [{"subreddit": "smp", "url": link}]}, headers=BOT)
    stale = ad_body(subreddits=[{"name": "mcservers"}, {"name": "smp", "title": "[Java] TFMC"}], title="Changed")
    ad = client(app, token).put("/reddit-ad/staff", json=stale, headers=ORIGIN).json()
    assert ad["subreddits"][1]["post_url"] == link and ad["subreddits"][1]["posted_at"]
    # A row sent back with its link keeps the link and its time.
    keep = ad_body(subreddits=[{"name": "MinecraftServer", "post_url": before["MinecraftServer"]["post_url"]}])
    ad = client(app, token).put("/reddit-ad/staff", json=keep, headers=ORIGIN).json()
    assert ad["subreddits"][0]["post_url"] == before["MinecraftServer"]["post_url"]


def test_bad_ads_are_refused(app, database):
    token = mod(database)
    dup = ad_body(subreddits=[{"name": "smp"}, {"name": "SMP"}])
    assert client(app, token).put("/reddit-ad/staff", json=dup, headers=ORIGIN).json() == {"detail": "duplicate_subreddit"}
    wrong = ad_body(subreddits=[{"name": "smp", "post_url": "https://www.reddit.com/r/other/comments/1/"}])
    assert client(app, token).put("/reddit-ad/staff", json=wrong, headers=ORIGIN).json() == {"detail": "bad_post_url"}


def test_bot_saves_post_links(app, database):
    client(app, mod(database)).put("/reddit-ad/staff", json=ad_body(), headers=ORIGIN)
    link = "https://www.reddit.com/r/smp/comments/abc123/tfmc/"
    res = client(app).post("/reddit-ad/staff/links", json={"links": [{"subreddit": "SMP", "url": link}]}, headers=BOT)
    assert res.status_code == 200, res.text
    subs = {s["name"]: s for s in res.json()["subreddits"]}
    assert subs["smp"]["post_url"] == link and subs["smp"]["posted_at"]
    assert subs["mcservers"]["post_url"].startswith("https://www.reddit.com/r/mcservers/comments/1xaj97o/")
    for bad, detail in (
        ({"subreddit": "unknown", "url": link}, "unknown_subreddit"),
        ({"subreddit": "mcservers", "url": link}, "bad_post_url"),
    ):
        res = client(app).post("/reddit-ad/staff/links", json={"links": [bad]}, headers=BOT)
        assert res.json() == {"detail": detail}


def test_open_sends_staff_to_reddit_with_the_subreddit_title(app, database):
    client(app, mod(database)).put("/reddit-ad/staff", json=ad_body(), headers=ORIGIN)
    res = client(app).get("/reddit-ad/open/SMP", follow_redirects=False)
    assert res.status_code == 302
    query = parse_qs(urlsplit(res.headers["location"]).query)
    assert urlsplit(res.headers["location"]).path == "/r/smp/submit"
    assert query["title"] == ["[Java] TFMC"] and query["text"] == [ad_body()["body"]]
    res = client(app).get("/reddit-ad/open/mcservers", follow_redirects=False)
    assert parse_qs(urlsplit(res.headers["location"]).query)["title"] == ["TFMC | Roleplay | Vanilla"]
    assert client(app).get("/reddit-ad/open/nope", follow_redirects=False).status_code == 404


def test_images_upload_serve_and_delete(app, database):
    token = mod(database)
    up = client(app, token).post(
        "/reddit-ad/staff/images", files={"file": ("banner.png", png(), "image/png")}, headers=ORIGIN
    )
    assert up.status_code == 200, up.text
    image = up.json()
    assert image["filename"] == "banner.png" and image["content_type"] == "image/png"
    served = client(app).get(image["url"])
    assert served.status_code == 200 and served.headers["content-type"] == "image/png" and served.content == png()
    assert client(app).get("/reddit-ad/staff", headers=BOT).json()["images"] == [image]
    bad = client(app, token).post(
        "/reddit-ad/staff/images", files={"file": ("x.png", b"not an image", "image/png")}, headers=ORIGIN
    )
    assert bad.json() == {"detail": "bad_image"}
    # The bot's key can't upload.
    assert client(app).post(
        "/reddit-ad/staff/images", files={"file": ("b.png", png(), "image/png")}, headers={**BOT, **ORIGIN}
    ).status_code == 401
    assert client(app, token).delete(image["url"].replace("/images/", "/staff/images/"), headers=ORIGIN).json() == {"deleted": True}
    assert client(app).get(image["url"]).status_code == 404


def test_image_limit(app, database, monkeypatch):
    monkeypatch.setattr(store, "MAX_IMAGES", 1)
    token = mod(database)
    files = {"file": ("a.png", png(), "image/png")}
    assert client(app, token).post("/reddit-ad/staff/images", files=files, headers=ORIGIN).status_code == 200
    files = {"file": ("b.png", png(), "image/png")}
    res = client(app, token).post("/reddit-ad/staff/images", files=files, headers=ORIGIN)
    assert res.json() == {"detail": "too_many_images"}
