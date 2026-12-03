"""Reddit ad API.

Staff edit the ad in the panel (website account). The Discord bot reads it and
saves post links with the shared X-Staff-Key. The image and open routes are
public: the bot's subreddit buttons point at /reddit-ad/open/<name>, which
sends staff to Reddit's new-post page with the ad filled in.
"""
from __future__ import annotations

import logging

from fastapi import APIRouter, File, Header, HTTPException, Request, Response, UploadFile
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, Field

from src.api.staff_access import require_staff_account, staff_name
from src.reddit_ad import store
from src.skins.auth import HEADER_STAFF_KEY, require_staff_key

logger = logging.getLogger("reddit_ad.routes")

reddit_ad_router = APIRouter(prefix="/reddit-ad", tags=["reddit-ad"])

CAPABILITY = "manage_reddit_ad"
IMAGE_CACHE = "public, max-age=300"


def _staff(request: Request, x_staff_key: str | None, *, write: bool = False) -> dict | None:
    """The bot's key, or a staff panel account. A wrong key never falls through to the session."""
    if x_staff_key is not None:
        try:
            require_staff_key(x_staff_key)
        except Exception as e:
            raise HTTPException(status_code=401, detail="Invalid or missing staff key") from e
        return None
    return require_staff_account(request, CAPABILITY, write=write)


def _bad(e: store.RedditAdError) -> HTTPException:
    return HTTPException(status_code=400, detail=str(e))


class SubredditIn(BaseModel):
    name: str = Field(max_length=60)
    title: str = Field(default="", max_length=store.MAX_TITLE)
    flair: str = Field(default="", max_length=64)
    # Left out: keep the stored link (the bot may have saved a newer one since the panel loaded).
    post_url: str | None = Field(default=None, max_length=500)


class AdIn(BaseModel):
    enabled: bool = True
    title: str = Field(default="", max_length=store.MAX_TITLE)
    body: str = Field(default="", max_length=store.MAX_BODY)
    subreddits: list[SubredditIn] = Field(default_factory=list, max_length=store.MAX_SUBREDDITS)


class LinkIn(BaseModel):
    subreddit: str = Field(max_length=60)
    url: str = Field(max_length=500)


class LinksIn(BaseModel):
    links: list[LinkIn] = Field(min_length=1, max_length=store.MAX_SUBREDDITS)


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


@reddit_ad_router.post("/staff/links")
def save_links(body: LinksIn, request: Request, x_staff_key: str | None = Header(default=None, alias=HEADER_STAFF_KEY)):
    _staff(request, x_staff_key, write=True)
    try:
        return {"subreddits": store.record_links([link.model_dump() for link in body.links])}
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


@reddit_ad_router.get("/open/{name}")
def open_subreddit(name: str):
    target = store.open_link(name)
    if target is None:
        raise HTTPException(status_code=404, detail="unknown_subreddit")
    return RedirectResponse(target, status_code=302, headers={"Cache-Control": "no-store"})
