"""Reddit ad: panel edits, weekly runs, personal posting links, claims, post links, skips and images."""
import io
from datetime import datetime, timedelta, timezone
from urllib.parse import parse_qs, urlsplit

import pytest
from fastapi import FastAPI
from PIL import Image

from src import database
from src.api import auth_routes, reddit_ad_routes
from src.auth.test_admin import ORIGIN, account, client
from src.reddit_ad import store

BOT = {"X-Staff-Key": "bot-key"}
# r/mcservers goes last: its automod holds a post with the website link until !approve (0017).
SEEDED = ["MinecraftServer", "MinecraftRoleplay", "MinecraftServerFinder",
          "MinecraftServers", "MinecraftServerShare", "smp", "mcservers"]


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
            {"name": "mcservers", "flair": "Java", "images": False},
            {"name": "r/smp", "title": "[Java] TFMC", "body": "No links here.", "note": "Comment !approve"},
        ],
    }
    body.update(overrides)
    return body


def start(app) -> dict:
    res = client(app).post("/reddit-ad/staff/runs", headers=BOT)
    assert res.status_code == 200, res.text
    return res.json()


def token_for(app, run_id, discord_id="111", name="Shaymin") -> dict:
    res = client(app).post(f"/reddit-ad/staff/runs/{run_id}/access",
                           json={"discord_user_id": discord_id, "name": name}, headers=BOT)
    assert res.status_code == 200, res.text
    return {"X-Reddit-Ad-Token": res.json()["token"]}


# --------------------
# Pure helpers
# --------------------

def test_parse_post_url():
    assert store.parse_post_url(
        "https://www.reddit.com/r/MinecraftServer/comments/1xaj6os/tfmc_roleplay/?utm_source=share&utm_medium=web"
    ) == ("MinecraftServer", "https://www.reddit.com/r/MinecraftServer/comments/1xaj6os/tfmc_roleplay/")
    assert store.parse_post_url("https://old.reddit.com/r/mcservers/comments/1xaj97o") == (
        "mcservers", "https://www.reddit.com/r/mcservers/comments/1xaj97o")
    assert store.parse_post_url("reddit.com/r/smp/s/AbCdEf123?share_id=x") == (
        "smp", "https://www.reddit.com/r/smp/s/AbCdEf123")
    for bad in ("https://redd.it/1xaj6os", "https://evil.example/r/smp/comments/1/", "https://www.reddit.com/r/smp/",
                "not a link", "https://notreddit.com/r/smp/comments/1/", "", "https://[reddit.com/r/smp/comments/abc/",
                "reddit.com/r/smp/comments/a/" + "x" * 472):
        assert store.parse_post_url(bad) is None, bad


def test_submit_url_fills_title_and_text():
    url = store.submit_url("smp", "TFMC & friends", "Line one\nLine two")
    parts = urlsplit(url)
    assert parts.netloc == "www.reddit.com" and parts.path == "/r/smp/submit"
    assert parse_qs(parts.query) == {"title": ["TFMC & friends"], "text": ["Line one\nLine two"], "selftext": ["true"]}
    assert parse_qs(urlsplit(store.submit_url("smp", "TFMC", "x" * 10000)).query) == {"title": ["TFMC"]}


def test_subreddit_names():
    assert store.clean_subreddit_name(" r/MinecraftServer ") == "MinecraftServer"
    assert store.clean_subreddit_name("https://www.reddit.com/r/smp/") == "smp"
    for bad in ("", "a", "has space", "x" * 22, "../etc"):
        with pytest.raises(store.RedditAdError):
            store.clean_subreddit_name(bad)


# --------------------
# The ad
# --------------------

def test_migration_seeds_the_last_posted_ad(app):
    ad = client(app).get("/reddit-ad/staff", headers=BOT).json()
    subs = {sub["name"]: sub for sub in ad["subreddits"]}
    assert list(subs) == SEEDED
    assert ad["enabled"] is True and ad["title"].startswith("TFMC [Roleplay]")
    assert "Custom vehicle plugin" in ad["body"] and "discord.com/invite/tfmc" in ad["body"]
    assert subs["smp"]["body"].endswith("Message me to join our Discord! (/tfmc)")
    assert "tfminecraft.net" not in subs["MinecraftServers"]["body"] and subs["MinecraftServers"]["body"]
    assert subs["MinecraftServer"]["body"] == "" and subs["MinecraftServer"]["flair"] == "Advertising"
    assert subs["MinecraftRoleplay"]["title"].startswith("TFMC [Java]")
    assert [n for n, s in subs.items() if not s["images"]] == ["MinecraftServers", "mcservers"]
    assert all(s["post_url"].startswith(f"https://www.reddit.com/r/{n}/comments/") for n, s in subs.items())
    assert subs["mcservers"]["note"].startswith("Automod holds this post") and "!approve" in subs["mcservers"]["note"]
    assert [n for n, s in subs.items() if s["note"]] == ["mcservers"]
    # The website link goes to the four subreddits whose automod allows it.
    linked = [n for n, s in subs.items() if "tfminecraft.net" in (s["body"] or ad["body"])]
    assert linked == ["MinecraftServer", "MinecraftRoleplay", "MinecraftServerFinder", "mcservers"]


def test_needs_a_staff_account_or_the_bot_key(app, database):
    assert client(app).get("/reddit-ad/staff").status_code == 401
    _, player = account(database, "player")
    assert client(app, player).get("/reddit-ad/staff").json() == {"detail": "forbidden"}
    assert client(app).get("/reddit-ad/staff", headers={"X-Staff-Key": "wrong"}).status_code == 401
    assert client(app, mod(database)).get("/reddit-ad/staff").status_code == 200


def test_only_the_panel_edits_the_ad(app, database):
    assert client(app).put("/reddit-ad/staff", json=ad_body(), headers={**BOT, **ORIGIN}).status_code == 401
    assert client(app, mod(database)).put("/reddit-ad/staff", json=ad_body()).json() == {"detail": "bad_origin"}


def test_mod_saves_the_ad_and_keeps_stored_links(app, database):
    token = mod(database)
    before = {s["name"]: s for s in client(app).get("/reddit-ad/staff", headers=BOT).json()["subreddits"]}
    ad = client(app, token).put("/reddit-ad/staff", json=ad_body(), headers=ORIGIN).json()
    assert ad["title"] == "TFMC | Roleplay | Vanilla" and ad["updated_by"] == "mod"
    assert [(s["name"], s["title"], s["body"], s["flair"], s["images"]) for s in ad["subreddits"]] == [
        ("mcservers", "", "", "Java", False),
        ("smp", "[Java] TFMC", "No links here.", "", True),
    ]
    assert ad["subreddits"][1]["note"] == "Comment !approve"
    # Rows sent without a link keep the stored one.
    assert ad["subreddits"][0]["post_url"] == before["mcservers"]["post_url"]
    # An empty link sent on purpose clears it; a pasted share link is cleaned.
    edited = ad_body(subreddits=[{"name": "mcservers", "post_url": ""},
                                 {"name": "smp", "post_url": "https://reddit.com/r/smp/s/Abc?x=1"}])
    ad = client(app, token).put("/reddit-ad/staff", json=edited, headers=ORIGIN).json()
    assert ad["subreddits"][0]["post_url"] == "" and ad["subreddits"][0]["posted_at"] is None
    assert ad["subreddits"][1]["post_url"] == "https://www.reddit.com/r/smp/s/Abc"


def test_bad_ads_are_refused(app, database):
    token = mod(database)
    dup = ad_body(subreddits=[{"name": "smp"}, {"name": "SMP"}])
    assert client(app, token).put("/reddit-ad/staff", json=dup, headers=ORIGIN).json() == {"detail": "duplicate_subreddit"}
    wrong = ad_body(subreddits=[{"name": "smp", "post_url": "https://www.reddit.com/r/other/comments/1/"}])
    assert client(app, token).put("/reddit-ad/staff", json=wrong, headers=ORIGIN).json() == {"detail": "bad_post_url"}


# --------------------
# Weekly runs
# --------------------

def test_bot_starts_a_run_with_each_subreddits_text(app):
    run = start(app)
    assert run["status"] == "open" and run["posted"] == 0 and run["total"] == 7
    subs = {s["name"]: s for s in run["subreddits"]}
    assert subs["smp"]["body"].endswith("(/tfmc)") and subs["mcservers"]["body"] == subs["MinecraftServer"]["body"]
    assert subs["MinecraftRoleplay"]["title"].startswith("TFMC [Java]")
    assert urlsplit(subs["smp"]["submit_url"]).path == "/r/smp/submit"
    assert subs["mcservers"]["images"] is False and subs["mcservers"]["flair"] == "Roleplay"
    assert subs["mcservers"]["note"].startswith("Automod holds") and run["subreddits"][-1]["name"] == "mcservers"
    # The previous links stay as the voting text's links until replaced.
    assert subs["smp"]["post_url"].endswith("/1xaj8nm/tfmc_roleplay_vanilla_whitelist_medieval_fantasy/")
    assert not subs["smp"]["posted"]


def test_a_new_run_replaces_the_open_one(app):
    first = start(app)
    second = start(app)
    assert client(app).get(f"/reddit-ad/staff/runs/{first['id']}", headers=BOT).json()["status"] == "replaced"
    assert client(app).get(f"/reddit-ad/staff/runs/{second['id']}", headers=BOT).json()["status"] == "open"


def test_switched_off_ad_does_not_start(app, database):
    client(app, mod(database)).put("/reddit-ad/staff", json=ad_body(enabled=False), headers=ORIGIN)
    assert client(app).post("/reddit-ad/staff/runs", headers=BOT).json() == {"detail": "ad_off"}


def test_run_routes_need_the_bot_key(app, database):
    run = start(app)
    token = mod(database)
    for method, path in (("post", "/reddit-ad/staff/runs"), ("get", f"/reddit-ad/staff/runs/{run['id']}")):
        assert getattr(client(app, token), method)(path, headers=ORIGIN).status_code == 401
    res = client(app).post(f"/reddit-ad/staff/runs/{run['id']}/access",
                           json={"discord_user_id": "1", "name": "x"}, headers={"X-Staff-Key": "wrong"})
    assert res.status_code == 401


def test_staff_post_from_their_personal_link(app):
    run = start(app)
    shaymin = token_for(app, run["id"], "111", "Shaymin")
    dref = token_for(app, run["id"], "222", "Drefvelin")
    page = client(app).get("/reddit-ad/run", headers=shaymin).json()
    assert page["id"] == run["id"] and page["viewer"] == "Shaymin"

    # Opening a subreddit shows others who is posting it.
    client(app).post("/reddit-ad/run/claim", json={"subreddit": "smp"}, headers=shaymin)
    seen = {s["name"]: s for s in client(app).get("/reddit-ad/run", headers=dref).json()["subreddits"]}
    assert seen["smp"]["claimed_by"] == "Shaymin" and seen["mcservers"]["claimed_by"] == ""

    # The link names the subreddit; app share links work, tracking is dropped.
    res = client(app).post("/reddit-ad/run/post", json={"url": "https://www.reddit.com/r/SMP/s/Zz9?utm=1"}, headers=shaymin)
    assert res.status_code == 200, res.text
    after = {s["name"]: s for s in res.json()["subreddits"]}
    assert after["smp"] | {"posted_at": None} == after["smp"] | {
        "posted": True, "post_url": "https://www.reddit.com/r/smp/s/Zz9", "posted_by": "Shaymin",
        "claimed_by": "", "posted_at": None,
    }
    assert res.json()["posted"] == 1 and res.json()["status"] == "open"
    # It is also the subreddit's latest link for the panel and the next weeks.
    ad = {s["name"]: s for s in client(app).get("/reddit-ad/staff", headers=BOT).json()["subreddits"]}
    assert ad["smp"]["post_url"] == "https://www.reddit.com/r/smp/s/Zz9"

    for bad, detail in (("https://redd.it/abc", "bad_post_url"),
                        ("https://www.reddit.com/r/other/comments/1/x/", "unknown_subreddit")):
        assert client(app).post("/reddit-ad/run/post", json={"url": bad}, headers=dref).json() == {"detail": detail}


def test_the_run_is_done_when_every_subreddit_has_a_link(app):
    run = start(app)
    who = token_for(app, run["id"])
    for name in SEEDED:
        res = client(app).post("/reddit-ad/run/post", json={"url": f"https://www.reddit.com/r/{name}/comments/n{name[:3].lower()}/"}, headers=who)
    assert res.json()["status"] == "done" and res.json()["posted"] == 7
    # A closed run takes no more links, and its links can't be handed out again.
    res = client(app).post("/reddit-ad/run/post", json={"url": "https://www.reddit.com/r/smp/comments/again/"}, headers=who)
    assert res.status_code == 409 and res.json() == {"detail": "run_closed"}
    res = client(app).post(f"/reddit-ad/staff/runs/{run['id']}/access", json={"discord_user_id": "1", "name": "x"}, headers=BOT)
    assert res.json() == {"detail": "run_closed"}


def test_skip_names_who_skipped(app):
    run = start(app)
    res = client(app).post(f"/reddit-ad/staff/runs/{run['id']}/skip", json={"discord_user_id": "222", "name": "Drefvelin"}, headers=BOT)
    assert res.json()["status"] == "skipped" and res.json()["skipped_by"] == "Drefvelin"
    late = client(app).post(f"/reddit-ad/staff/runs/{run['id']}/access", json={"discord_user_id": "1", "name": "x"}, headers=BOT)
    assert late.status_code == 409 and late.json() == {"detail": "run_closed"}
    again = client(app).post(f"/reddit-ad/staff/runs/{run['id']}/skip", json={"discord_user_id": "1", "name": "x"}, headers=BOT)
    assert again.status_code == 409


def test_posting_links_are_checked(app):
    run = start(app)
    assert client(app).get("/reddit-ad/run", headers={"X-Reddit-Ad-Token": "made-up"}).json() == {"detail": "bad_link"}
    who = token_for(app, run["id"])
    assert client(app).get("/reddit-ad/run", headers=who).status_code == 200
    with database.connect() as conn:
        conn.execute("UPDATE reddit_ad_access SET expires_at = now() - interval '1 minute'")
    assert client(app).get("/reddit-ad/run", headers=who).status_code == 401


def test_signed_in_staff_can_use_the_posting_page(app, database):
    token = mod(database)
    assert client(app, token).get("/reddit-ad/run").json() == {"detail": "no_open_run"}
    run = start(app)
    page = client(app, token).get("/reddit-ad/run").json()
    assert page["id"] == run["id"] and page["viewer"] == "mod"
    assert client(app, token).post("/reddit-ad/run/claim", json={"subreddit": "smp"}).json() == {"detail": "bad_origin"}
    assert client(app, token).post("/reddit-ad/run/claim", json={"subreddit": "smp"}, headers=ORIGIN).status_code == 200


def test_old_claims_fade(app):
    run = start(app)
    who = token_for(app, run["id"])
    client(app).post("/reddit-ad/run/claim", json={"subreddit": "smp"}, headers=who)
    with database.connect() as conn:
        conn.execute("UPDATE reddit_ad_run_posts SET claimed_at = %s",
                     (datetime.now(timezone.utc) - timedelta(minutes=store.CLAIM_MINUTES + 1),))
    subs = {s["name"]: s for s in client(app).get("/reddit-ad/run", headers=who).json()["subreddits"]}
    assert subs["smp"]["claimed_by"] == ""


# --------------------
# Images
# --------------------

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
    assert start(app)["images"] == [image]
    bad = client(app, token).post(
        "/reddit-ad/staff/images", files={"file": ("x.png", b"not an image", "image/png")}, headers=ORIGIN
    )
    assert bad.json() == {"detail": "bad_image"}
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


def test_a_replaced_run_takes_no_writes_from_the_page(app, database):
    token = mod(database)
    old = start(app)
    start(app)
    res = client(app, token).post("/reddit-ad/run/post", json={"url": "https://www.reddit.com/r/smp/comments/a/", "run_id": old["id"]}, headers=ORIGIN)
    assert res.status_code == 409 and res.json() == {"detail": "run_closed"}
    res = client(app, token).post("/reddit-ad/run/claim", json={"subreddit": "smp", "run_id": old["id"]}, headers=ORIGIN)
    assert res.status_code == 409


def test_recasing_a_subreddit_keeps_its_settings_in_an_open_run(app, database):
    run = start(app)
    token = mod(database)
    ad = client(app).get("/reddit-ad/staff", headers=BOT).json()
    subs = [{k: s[k] for k in ("name", "title", "body", "flair", "images", "note")} for s in ad["subreddits"]]
    for sub in subs:
        if sub["name"] == "smp":
            sub["name"] = "SMP"
    client(app, token).put("/reddit-ad/staff", json={"enabled": True, "title": ad["title"], "body": ad["body"], "subreddits": subs}, headers=ORIGIN)
    detail = {s["name"]: s for s in client(app).get(f"/reddit-ad/staff/runs/{run['id']}", headers=BOT).json()["subreddits"]}
    assert detail["smp"]["body"].endswith("(/tfmc)")
    who = token_for(app, run["id"])
    client(app).post("/reddit-ad/run/post", json={"url": "https://www.reddit.com/r/smp/comments/new/"}, headers=who)
    saved = {s["name"]: s for s in client(app).get("/reddit-ad/staff", headers=BOT).json()["subreddits"]}
    assert saved["SMP"]["post_url"] == "https://www.reddit.com/r/smp/comments/new"
