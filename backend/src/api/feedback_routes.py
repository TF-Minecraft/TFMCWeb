"""The feedback box: one public route for players, the staff inbox and the Discord notices.

Players' sending, answering, code lookups and the staff list are all `POST /feedback`, with
the action, type and reply code in the body, so the visitor log shows the same line for each.
server.py drops that route's access log lines. Nothing here logs a request or its error.
"""
from __future__ import annotations

import re
from datetime import date

import psycopg
from fastapi import APIRouter, Header, HTTPException, Request, Response
from psycopg_pool import PoolTimeout
from pydantic import BaseModel, Field, StrictBool
from starlette.concurrency import run_in_threadpool

from src import database
from src.api.auth_routes import _config, current_user, require_same_origin
from src.api.request_body import read_json_body
from src.api.staff_access import require_staff_account
from src.feedback import limits, settings, store
from src.skins.auth import AuthError, require_staff_key
from src.skins.discord_link import get_link_for_discord_id

feedback_router = APIRouter(prefix="/feedback", tags=["feedback"])

CAPABILITY = "use_feedback"
BODY_LIMIT = 64 * 1024
_MINECRAFT_NAME = re.compile(r"[A-Za-z0-9_]{3,16}")


def _run(work):
    """Run a store call; its refusals and the database's become plain codes, without the
    original error, whose text could hold part of the message."""
    try:
        return work()
    except store.FeedbackError as exc:
        raise HTTPException(exc.status, detail=exc.code) from None
    except (psycopg.Error, PoolTimeout):
        raise HTTPException(503, detail="feedback_unavailable") from None


# --------------------
# Players
# --------------------

def _sender(body: dict, request: Request) -> dict:
    """Who the message is from. Only `linked` ever looks at the session cookie."""
    who = body.get("sender", "anonymous")
    if who == "anonymous":
        return {"sender_kind": "anonymous"}
    if who == "typed":
        name = body.get("name")
        name = name.strip() if isinstance(name, str) else ""
        if not _MINECRAFT_NAME.fullmatch(name):
            raise HTTPException(400, detail="bad_minecraft_name")
        return {"sender_kind": "typed", "sender_name": name}
    if who == "linked":
        config = _config()
        require_same_origin(request, config)
        user = current_user(request, config)
        if user["acting_user_id"] is not None:
            raise HTTPException(403, detail="viewing_as_player")
        link = get_link_for_discord_id(user["discord_user_id"])
        name = str((link or {}).get("minecraft_name") or "").strip()
        if not name:
            raise HTTPException(409, detail="not_linked")
        return {"sender_kind": "linked", "sender_name": name}
    raise HTTPException(400, detail="bad_request")


def _send(body: dict, request: Request) -> dict:
    to = body.get("to")
    if to != "all" and not (isinstance(to, list) and len(to) <= 100):
        raise HTTPException(400, detail="bad_request")
    sender = _sender(body, request)
    store.send(code=body.get("code"), kind=body.get("kind"), text=body.get("text"), place=body.get("place"),
               steps=body.get("steps"), picked=None if to == "all" else to, **sender)
    return {"ok": True}


_ACTIONS = {
    "staff": lambda body, request: {"staff": store.staff_list()},
    "send": _send,
    "answer": lambda body, request: store.answer(body.get("code"), body.get("text")),
    "lookup": lambda body, request: store.look_up(body.get("code")),
}


@feedback_router.post("")
async def feedback(request: Request, response: Response):
    response.headers["Cache-Control"] = "no-store"
    if not settings.is_open():
        raise HTTPException(503, detail="feedback_closed")
    if request.headers.get("sec-fetch-site", "same-origin") not in {"same-origin", "same-site"}:
        raise HTTPException(403, detail="cross_site_request")
    body = await read_json_body(request, BODY_LIMIT)
    action = body.get("action") if isinstance(body, dict) else None
    if not isinstance(action, str) or action not in _ACTIONS:
        raise HTTPException(400, detail="bad_request")
    try:
        limits.check(action, limits.client_address(request))
    except limits.TooMany as exc:
        raise HTTPException(429, detail=f"too_many_{exc}") from None
    return await run_in_threadpool(_run, lambda: _ACTIONS[action](body, request))


# --------------------
# Staff inbox
# --------------------

class ReplyIn(BaseModel):
    text: str = Field(..., max_length=store.TEXT_MAX * 2)


class CloseIn(BaseModel):
    spam: StrictBool = False


def _reader(request: Request, response: Response, *, write: bool = False) -> int:
    response.headers["Cache-Control"] = "no-store"
    return require_staff_account(request, CAPABILITY, write=write)["user_id"]


@feedback_router.get("/inbox")
def get_inbox(request: Request, response: Response, closed: bool = False):
    reader = _reader(request, response)

    def work():
        with database.transaction(read_only=True) as conn:
            return {"messages": store.inbox(conn, reader, closed=closed)}
    return _run(work)


@feedback_router.get("/inbox/{message_id}")
def get_message(message_id: str, request: Request, response: Response):
    reader = _reader(request, response)

    def work():
        with database.transaction(read_only=True) as conn:
            return store.detail(conn, reader, message_id)
    return _run(work)


@feedback_router.post("/inbox/{message_id}/reply")
def reply_to_message(message_id: str, body: ReplyIn, request: Request, response: Response):
    reader = _reader(request, response, write=True)
    return _run(lambda: store.reply(reader, message_id, body.text))


@feedback_router.post("/inbox/{message_id}/close")
def close_message(message_id: str, body: CloseIn, request: Request, response: Response):
    reader = _reader(request, response, write=True)
    return _run(lambda: store.close(reader, message_id, spam=body.spam))


# --------------------
# Discord bot
# --------------------

class TargetIn(BaseModel):
    target: str = Field(..., pattern=r"^(channel|\d{15,20})$")


class SentIn(TargetIn):
    until: date


def _bot(key: str | None) -> None:
    try:
        require_staff_key(key)
    except AuthError:
        raise HTTPException(401, detail="Invalid or missing staff key") from None


@feedback_router.post("/notices")
def get_notices(x_staff_key: str | None = Header(default=None)):
    """Who has news today, and whether the form is open (for posting the link to it)."""
    _bot(x_staff_key)
    return _run(lambda: {"open": settings.is_open(), "targets": sorted(store.notices())})


@feedback_router.post("/notices/check")
def check_notice(body: TargetIn, x_staff_key: str | None = Header(default=None)):
    """The count for one target, worked out again right before the bot sends it."""
    _bot(x_staff_key)
    return _run(lambda: store.notice_count(body.target))


@feedback_router.post("/notices/sent")
def notice_sent(body: SentIn, x_staff_key: str | None = Header(default=None)):
    _bot(x_staff_key)
    _run(lambda: store.notice_sent(body.target, body.until))
    return {"ok": True}
