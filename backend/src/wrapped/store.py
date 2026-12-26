"""Saved Wrapped pages and the links players share them by.

An edition is a folder build.py wrote under output/<map>/wrapped/. It is only
shown to players once `released` in its edition.json is true:

    python -m src.wrapped.store release <edition>
    python -m src.wrapped.store withdraw <edition>
    python -m src.wrapped.store maintenance server|players on|off

Both of its pages, the server's season and the players' own, start under
maintenance, and each stays down until it is switched on. Staff still see them
at /wrapped; shared links are down for everybody.
"""
from __future__ import annotations

import json
import os
import re
import secrets
import sys

from src import database
from src.scripts.util import dirs

EDITION_RE = re.compile(r"[a-z0-9-]{1,64}")
UUID_RE = re.compile(r"[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}")
TOKEN_RE = re.compile(r"[A-Za-z0-9_-]{16,64}")

# What a shared page shows. Where a player goes, when they play, their money and
# their nations stay on their own page: together they say who a character is.
SHARED = ("name", "archetype", "travel", "mined", "placed", "fights", "talk", "craft", "fish", "voyages", "ranks", "shelf", "typical")
SHARED_TIME = ("online", "active", "sessions", "days")
# A place among everyone says as much as the number behind it.
PRIVATE_RANKS = ("lore", "met", "earned")


def map_name() -> str:
    return os.environ.get("WRAPPED_MAP", "").strip() or "main"


def preview() -> bool:
    """Test sites only: open every page without signing in. Refused in production."""
    return os.environ.get("WRAPPED_PREVIEW", "").strip() == "1"


def root() -> str:
    return os.path.join(dirs.OUTPUT_DIR, map_name(), "wrapped")


def _read(*parts: str) -> dict | None:
    try:
        with open(os.path.join(root(), *parts), encoding="utf-8") as handle:
            return json.load(handle)
    except FileNotFoundError:
        return None


def edition_file(edition: str, name: str) -> str:
    return os.path.join(root(), edition, name)


def latest() -> dict | None:
    """The edition with the latest last day."""
    try:
        names = [name for name in os.listdir(root()) if EDITION_RE.fullmatch(name)]
    except FileNotFoundError:
        return None
    found = [edition for name in names if (edition := _read(name, "edition.json"))]
    return max(found, key=lambda edition: (edition["through"], edition["id"]), default=None)


def edition(name: str) -> dict | None:
    return _read(name, "edition.json") if EDITION_RE.fullmatch(name) else None


PAGES = ("server", "players")


def maintenance() -> dict[str, bool]:
    """Which pages are down for maintenance: all of them, until somebody says otherwise."""
    state = _read("maintenance.json") or {}
    return {page: state.get(page) is not False for page in PAGES}


def set_maintenance(page: str, on: bool) -> dict[str, bool]:
    from .build import _write

    if page not in PAGES:
        raise ValueError(page)
    state = {**maintenance(), page: on}
    _write(os.path.join(root(), "maintenance.json"), state)
    return state


def server(edition: str) -> dict | None:
    return _read(edition, "server.json")


def player(edition: str, uuid: str) -> dict | None:
    key = (uuid or "").strip().lower()
    return _read(edition, "players", f"{key}.json") if UUID_RE.fullmatch(key) else None


def players(edition: str) -> list[dict]:
    """Everyone with a page, for the test site's picker."""
    folder = os.path.join(root(), edition, "players")
    names = sorted(os.listdir(folder)) if os.path.isdir(folder) else []
    pages = [_read(edition, "players", name) for name in names if name.endswith(".json")]
    return sorted(({"uuid": page["uuid"], "name": page["name"], "minutes": page["time"]["active"]} for page in pages if page),
                  key=lambda row: -row["minutes"])


def public(page: dict) -> dict:
    return {**{key: page[key] for key in SHARED}, "time": {key: page["time"][key] for key in SHARED_TIME},
            "ranks": {board: place for board, place in page["ranks"].items() if board not in PRIVATE_RANKS}}


def share_token(edition: str, uuid: str) -> str | None:
    with database.connect() as conn:
        row = conn.execute("SELECT token FROM wrapped_shares WHERE edition = %s AND player_uuid = %s",
                           (edition, uuid)).fetchone()
    return row["token"] if row else None


def share(edition: str, uuid: str) -> str:
    """The player's link, made on first use. Asking again returns the same one."""
    with database.connect() as conn:
        conn.execute("INSERT INTO wrapped_shares (edition, player_uuid, token) VALUES (%s, %s, %s) "
                     "ON CONFLICT (edition, player_uuid) DO NOTHING", (edition, uuid, secrets.token_urlsafe(16)))
        return conn.execute("SELECT token FROM wrapped_shares WHERE edition = %s AND player_uuid = %s",
                            (edition, uuid)).fetchone()["token"]


def unshare(edition: str, uuid: str) -> None:
    with database.connect() as conn:
        conn.execute("DELETE FROM wrapped_shares WHERE edition = %s AND player_uuid = %s", (edition, uuid))


def shared(token: str) -> tuple[str, dict] | None:
    """(edition, public page) behind a link."""
    if not TOKEN_RE.fullmatch(token or ""):
        return None
    with database.connect() as conn:
        row = conn.execute("SELECT edition, player_uuid FROM wrapped_shares WHERE token = %s", (token,)).fetchone()
    page = player(row["edition"], row["player_uuid"]) if row else None
    return (row["edition"], public(page)) if page else None


def set_released(name: str, released: bool) -> None:
    from .build import _write

    found = edition(name)
    if found is None:
        raise SystemExit(f"No edition {name!r} in {root()}")
    _write(edition_file(name, "edition.json"), {**found, "released": released})


if __name__ == "__main__":
    if len(sys.argv) == 4 and sys.argv[1] == "maintenance" and sys.argv[2] in PAGES and sys.argv[3] in ("on", "off"):
        print(set_maintenance(sys.argv[2], sys.argv[3] == "on"))
        raise SystemExit
    if len(sys.argv) != 3 or sys.argv[1] not in ("release", "withdraw"):
        raise SystemExit("usage: python -m src.wrapped.store release|withdraw <edition>\n"
                         "       python -m src.wrapped.store maintenance server|players on|off")
    set_released(sys.argv[2], sys.argv[1] == "release")
    print(f"{sys.argv[2]}: {'released' if sys.argv[1] == 'release' else 'withdrawn'}")
