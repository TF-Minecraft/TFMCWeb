"""Reddit ad API.

- Staff panel (website account, `manage_reddit_ad`): edit the ad and its images.
- Discord bot (`X-Staff-Key`): open the weekly run, read its progress, hand a
  staff member their personal posting-page link, and skip the week.
- Posting page (`X-Reddit-Ad-Token` from that link, or a panel account): read
  the run, mark a subreddit as being posted, and save the post link.
- Public: the ad's images.
"""
from __future__ import annotations

import logging

from fastapi import APIRouter, File, Header, HTTPException, Request, Response, UploadFile
from pydantic import BaseModel, Field

from src.api.staff_access import require_staff_account, staff_name
from src.reddit_ad import store
from src.skins.auth import HEADER_STAFF_KEY, require_staff_key

logger = logging.getLogger("reddit_ad.routes")

reddit_ad_router = APIRouter(prefix="/reddit-ad", tags=["reddit-ad"])

CAPABILITY = "manage_reddit_ad"
HEADER_TOKEN = "X-Reddit-Ad-Token"
IMAGE_CACHE = "public, max-age=300"


def _bot(x_staff_key: str | None) -> None:
    try:
        require_staff_key(x_staff_key)
    except Exception as e:
        raise HTTPException(status_code=401, detail="Invalid or missing staff key") from e


def _staff(request: Request, x_staff_key: str | None) -> None:
    """The bot's key, or a staff panel account. A wrong key never falls through to the session."""
    if x_staff_key is not None:
        _bot(x_staff_key)
        return
    require_staff_account(request, CAPABILITY)


def _poster(request: Request, token: str | None, *, write: bool = False) -> tuple[str, str]:
    """(run id, name) for the posting page: the bot's personal link, or a signed-in staff account."""
    if token is not None:
        try:
            found = store.access(token)
        except store.NotFound as e:
            raise HTTPException(status_code=401, detail=str(e)) from None
        return found["run_id"], found["name"]
    user = require_staff_account(request, CAPABILITY, write=write)
    run_id = store.open_run_id()
    if run_id is None:
        raise HTTPException(status_code=404, detail="no_open_run")
    return run_id, staff_name(user)[0]


def _bad(e: store.RedditAdError) -> HTTPException:
    return HTTPException(status_code=409 if str(e) == "run_closed" else 400, detail=str(e))


def _missing(e: store.NotFound) -> HTTPException:
    return HTTPException(status_code=404, detail=str(e))


# --------------------
# The ad (panel)
# --------------------

class SubredditIn(BaseModel):
    name: str = Field(max_length=60)
    title: str = Field(default="", max_length=store.MAX_TITLE)
    body: str = Field(default="", max_length=store.MAX_BODY)
    flair: str = Field(default="", max_length=64)
    images: bool = True
    # Shown on the posting page, e.g. a subreddit's automod step.
    note: str = Field(default="", max_length=500)
    # Left out: keep the stored link (one may have been saved since the panel loaded).
    post_url: str | None = Field(default=None, max_length=500)


class AdIn(BaseModel):
    enabled: bool = True
    title: str = Field(default="", max_length=store.MAX_TITLE)
    body: str = Field(default="", max_length=store.MAX_BODY)
    subreddits: list[SubredditIn] = Field(default_factory=list, max_length=store.MAX_SUBREDDITS)


@reddit_ad_router.get("/staff")
def get_ad(request: Request, x_staff_key: str | None = Header(default=None, alias=HEADER_STAFF_KEY)):
    _staff(request, x_staff_key)
    return store.get_ad()


@reddit_ad_router.put("/staff")
def save_ad(body: AdIn, request: Request):
    # Panel only: the bot never edits the ad, so the shared key isn't accepted here.
    user = require_staff_account(request, CAPABILITY, write=True)
    name, _ = staff_name(user)
    try:
        return store.save_ad(
            enabled=body.enabled,
            title=body.title,
            body=body.body,
            subreddits=[sub.model_dump() for sub in body.subreddits],
            actor=name,
        )
    except store.RedditAdError as e:
        raise _bad(e) from None


@reddit_ad_router.post("/staff/images")
def add_image(request: Request, file: UploadFile = File(...)):
    # Sync on purpose: FastAPI runs it in a worker thread, so decoding and the database stay off the event loop.
    require_staff_account(request, CAPABILITY, write=True)
    data = file.file.read(store.MAX_IMAGE_BYTES + 1)
    try:
        return store.add_image(file.filename or "image", data)
    except store.RedditAdError as e:
        raise _bad(e) from None


@reddit_ad_router.delete("/staff/images/{image_id}")
def delete_image(image_id: int, request: Request):
    require_staff_account(request, CAPABILITY, write=True)
    if not store.delete_image(image_id):
        raise HTTPException(status_code=404, detail="image_not_found")
    return {"deleted": True}


@reddit_ad_router.get("/images/{image_id}")
def image(image_id: int):
    row = store.get_image(image_id)
    if row is None:
        raise HTTPException(status_code=404, detail="image_not_found")
    return Response(content=bytes(row["data"]), media_type=row["content_type"], headers={"Cache-Control": IMAGE_CACHE})


# --------------------
# Weekly runs (bot)
# --------------------

class PersonIn(BaseModel):
    discord_user_id: str = Field(max_length=20)
    name: str = Field(max_length=100)


@reddit_ad_router.post("/staff/runs")
def start_run(x_staff_key: str | None = Header(default=None, alias=HEADER_STAFF_KEY)):
    _bot(x_staff_key)
    try:
        return store.start_run()
    except store.RedditAdError as e:
        raise _bad(e) from None


@reddit_ad_router.get("/staff/runs/{run_id}")
def get_run(run_id: str, x_staff_key: str | None = Header(default=None, alias=HEADER_STAFF_KEY)):
    _bot(x_staff_key)
    try:
        return store.get_run(run_id)
    except store.NotFound as e:
        raise _missing(e) from None


@reddit_ad_router.post("/staff/runs/{run_id}/access")
def grant_access(run_id: str, body: PersonIn, x_staff_key: str | None = Header(default=None, alias=HEADER_STAFF_KEY)):
    _bot(x_staff_key)
    try:
        token = store.grant_access(run_id, body.discord_user_id, body.name)
    except store.NotFound as e:
        raise _missing(e) from None
    except store.RedditAdError as e:
        raise _bad(e) from None
    return {"token": token, "path": f"/reddit-post?t={token}"}


@reddit_ad_router.post("/staff/runs/{run_id}/skip")
def skip_run(run_id: str, body: PersonIn, x_staff_key: str | None = Header(default=None, alias=HEADER_STAFF_KEY)):
    _bot(x_staff_key)
    try:
        return store.skip_run(run_id, body.name)
    except store.NotFound as e:
        raise _missing(e) from None
    except store.RedditAdError as e:
        raise _bad(e) from None


# --------------------
# Posting page
# --------------------

class ClaimIn(BaseModel):
    subreddit: str = Field(max_length=60)
    # The run on the page: a write for a run that has since been replaced is refused.
    run_id: str | None = Field(default=None, max_length=20)


class PostIn(BaseModel):
    url: str = Field(max_length=500)
    run_id: str | None = Field(default=None, max_length=20)


def _same_run(run_id: str, shown: str | None) -> None:
    if shown is not None and shown != run_id:
        raise HTTPException(status_code=409, detail="run_closed")


@reddit_ad_router.get("/run")
def posting_run(request: Request, x_reddit_ad_token: str | None = Header(default=None, alias=HEADER_TOKEN)):
    run_id, name = _poster(request, x_reddit_ad_token)
    try:
        return store.get_run(run_id, viewer=name)
    except store.NotFound as e:
        raise _missing(e) from None


@reddit_ad_router.post("/run/claim")
def posting_claim(body: ClaimIn, request: Request, x_reddit_ad_token: str | None = Header(default=None, alias=HEADER_TOKEN)):
    run_id, name = _poster(request, x_reddit_ad_token, write=True)
    _same_run(run_id, body.run_id)
    try:
        return store.claim(run_id, body.subreddit, name)
    except store.NotFound as e:
        raise _missing(e) from None
    except store.RedditAdError as e:
        raise _bad(e) from None


@reddit_ad_router.post("/run/post")
def posting_link(body: PostIn, request: Request, x_reddit_ad_token: str | None = Header(default=None, alias=HEADER_TOKEN)):
    run_id, name = _poster(request, x_reddit_ad_token, write=True)
    _same_run(run_id, body.run_id)
    try:
        return store.record_post(run_id, body.url, name)
    except store.NotFound as e:
        raise _missing(e) from None
    except store.RedditAdError as e:
        raise _bad(e) from None
