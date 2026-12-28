"""TFMC Wrapped API: the server's page, the signed-in player's own page, and shared pages.

Until an edition is released every route answers 404 except to website staff.
A page under maintenance answers 503, again except to staff, and with both down
so does every route. Shared pages are then down for staff too.
"""
from __future__ import annotations

import os
from typing import Literal

from fastapi import APIRouter, Header, HTTPException, Request, Response
from fastapi import Path as PathParam

from src.api.auth_routes import _config, current_user, require_same_origin
from src.api.http_headers import conditional_file_response
from src.api.staff_access import require_staff_account
from pydantic import BaseModel, Field

from src import database
from src.auth import audit, roles
from src.auth.players import canonical_uuid
from src.skins.discord_link import get_link_for_discord_id
from src.wrapped import store

wrapped_router = APIRouter(prefix="/wrapped", tags=["wrapped"])

PRIVATE = "private, no-store"


def _viewer(request: Request) -> dict | None:
    try:
        return current_user(request, _config())
    except HTTPException:
        return None


def _staff(request: Request) -> bool:
    return store.preview() or roles.is_staff((_viewer(request) or {}).get("role"))


def _open(request: Request, page: str) -> None:
    if store.maintenance()[page] and not _staff(request):
        raise HTTPException(503, detail="maintenance")


def _sharing_open() -> None:
    """Nobody, staff included, makes or opens a link while the players' pages are down."""
    if store.maintenance()["players"]:
        raise HTTPException(503, detail="maintenance")


def _visible(request: Request, edition: dict | None) -> dict:
    if all(store.maintenance().values()) and not _staff(request):
        raise HTTPException(503, detail="maintenance")
    if edition is None:
        raise HTTPException(404, detail="no_edition")
    if not edition["released"] and not _staff(request):
        raise HTTPException(404, detail="no_edition")
    return edition


def _own_page(request: Request, edition: dict) -> dict:
    _open(request, "players")
    user = current_user(request, _config())
    link = get_link_for_discord_id(str(user.get("discord_user_id") or ""))
    uuid = canonical_uuid((link or {}).get("player_uuid"))
    if uuid is None:
        raise HTTPException(409, detail="not_linked")
    page = store.player(edition["id"], uuid)
    if page is None:
        raise HTTPException(404, detail="no_page")
    return store.with_supporter(edition["id"], page)


@wrapped_router.get("")
def get_wrapped(request: Request, response: Response) -> dict:
    edition = _visible(request, store.latest())
    response.headers["Cache-Control"] = PRIVATE
    staff, down = _staff(request), store.maintenance()
    return {
        "edition": edition,
        # The way in still opens while this page is down, for the players' own pages.
        "server": store.server(edition["id"]) if staff or not down["server"] else None,
        "maintenance": down,
        "can_manage": store.preview() or roles.can((_viewer(request) or {}).get("role"), "manage_wrapped"),
        "preview": store.preview(),
    }


class MaintenanceBody(BaseModel):
    page: Literal["server", "players"]
    on: bool


@wrapped_router.put("/maintenance")
def put_maintenance(request: Request, body: MaintenanceBody) -> dict:
    if store.preview():
        return {"maintenance": store.set_maintenance(body.page, body.on)}
    actor = require_staff_account(request, "manage_wrapped", write=True)
    state = store.set_maintenance(body.page, body.on)
    with database.connect() as conn:
        audit.record(conn, actor=actor, action="wrapped.maintenance", outcome="ok",
                     detail={"page": body.page, "on": body.on})
    return {"maintenance": state}


@wrapped_router.get("/map")
def get_map(request: Request, if_none_match: str | None = Header(default=None)):
    edition = _visible(request, store.latest())
    return conditional_file_response(store.edition_file(edition["id"], "map.json"), media_type="application/json",
                                     if_none_match=if_none_match)


@wrapped_router.get("/faces")
def get_faces(request: Request, if_none_match: str | None = Header(default=None)):
    """Everyone's skin faces in one picture; see src/wrapped/faces.py."""
    edition = _visible(request, store.latest())
    path = store.edition_file(edition["id"], "faces.png")
    if not os.path.isfile(path):
        raise HTTPException(404, detail="no_faces")
    return conditional_file_response(path, media_type="image/png", if_none_match=if_none_match)


@wrapped_router.get("/me")
def get_own_page(request: Request, response: Response) -> dict:
    edition = _visible(request, store.latest())
    page = _own_page(request, edition)
    response.headers["Cache-Control"] = PRIVATE
    return {"edition": edition, "page": page, **store.share_row(edition["id"], page["uuid"])}


class ShareBody(BaseModel):
    # One of the things the player added to the game, to show on the shared page.
    item: str | None = Field(default=None, max_length=200)


@wrapped_router.post("/me/share")
def share_own_page(request: Request, body: ShareBody | None = None) -> dict:
    require_same_origin(request, _config())
    _sharing_open()
    edition = _visible(request, store.latest())
    page = _own_page(request, edition)
    item = body.item if body else None
    if item and item not in {one["id"] for one in (page.get("supporter") or {}).get("items", [])}:
        raise HTTPException(404, detail="no_item")
    return store.share(edition["id"], page["uuid"], item)


@wrapped_router.delete("/me/share")
def unshare_own_page(request: Request) -> dict:
    require_same_origin(request, _config())
    edition = _visible(request, store.latest())
    store.unshare(edition["id"], _own_page(request, edition)["uuid"])
    return {"share": None, "item": None}


@wrapped_router.get("/shared/{token}")
def get_shared_page(request: Request, response: Response, token: str = PathParam(max_length=64)) -> dict:
    _sharing_open()
    found = store.shared(token)
    if found is None:
        raise HTTPException(404, detail="no_page")
    edition = _visible(request, store.edition(found[0]))
    response.headers["Cache-Control"] = PRIVATE
    return {"edition": edition, "page": found[1]}


def _preview_edition() -> dict:
    edition = store.latest() if store.preview() else None
    if edition is None:
        raise HTTPException(404, detail="Not Found")
    return edition


@wrapped_router.get("/preview/players")
def preview_players() -> dict:
    return {"players": store.players(_preview_edition()["id"])}


@wrapped_router.get("/preview/players/{uuid}")
def preview_player(uuid: str = PathParam(max_length=36), shared: bool = False) -> dict:
    edition = _preview_edition()
    page = store.player(edition["id"], uuid)
    if page is None:
        raise HTTPException(404, detail="no_page")
    page = store.with_supporter(edition["id"], page)
    return {"edition": edition, "page": store.public(page) if shared else page, "share": None, "item": None}
