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
# Supporter ranks, lowest first: LuckPerms groups of the same names.
RANKS = ("noble", "gilded", "ascended", "legacy")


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


def best(ranks) -> str | None:
    """The highest supporter rank among these."""
    return max((rank for rank in ranks if rank in RANKS), key=RANKS.index, default=None)


def rank_now(uuid: str, conn) -> str | None:
    """The supporter rank a player holds in game at this moment."""
    rows = conn.execute("SELECT key, contexts FROM lp_user_nodes WHERE lower(uuid) = %s AND key = ANY(%s) AND value "
                        "AND (expiry = 0 OR expiry > extract(epoch FROM now()))",
                        (uuid, [f"group.{rank}" for rank in RANKS])).fetchall()
    # A rank given on another server only, such as Dev, does not count.
    return best(row["key"].removeprefix("group.") for row in rows if "main" in (row["contexts"].get("server") or ["main"]))


def patreon_now(patreon_id: str, conn) -> str | None:
    """The tier somebody pays for on Patreon, for those who never linked their Minecraft account to it."""
    row = conn.execute("SELECT last_tier FROM patreon_members WHERE patreon_user_id = %s AND declined_since IS NULL",
                       (patreon_id,)).fetchone()
    return best([row["last_tier"]]) if row else None


def with_supporter(edition: str, page: dict) -> dict:
    """The page with its supporter's part, if they held a rank that season: see supporters.py."""
    found = _read(edition, "supporters", f"{page['uuid']}.json")
    if found is None:
        return page
    with database.connect() as conn:
        now = rank_now(page["uuid"], conn) or (patreon_now(found["patreon"], conn) if found.get("patreon") else None)
    return {**page, "supporter": {**{key: value for key, value in found.items() if key not in ("held", "patreon")},
                                   # Once it ends, the best rank they held that season, as a former supporter.
                                   "rank": now or found["held"], "current": now is not None}}


def public(page: dict, item: str | None = None) -> dict:
    """What a shared page shows. Of what a supporter made, only the one thing they chose:
    whoever knows an item from the game also knows the character who carries it."""
    out = {**{key: page[key] for key in SHARED}, "time": {key: page["time"][key] for key in SHARED_TIME},
           "ranks": {board: place for board, place in page["ranks"].items() if board not in PRIVATE_RANKS}}
    if supporter := page.get("supporter"):
        # Its id is made from its name, so that stays behind too.
        chosen = [{**one, "id": "shown", "name": ""} for one in supporter["items"] if one["id"] == item]
        out["supporter"] = {**supporter, "items": chosen}
    return out


def share_row(edition: str, uuid: str) -> dict:
    """The player's link and what they chose to show there, both None while it is private."""
    with database.connect() as conn:
        row = conn.execute("SELECT token, item FROM wrapped_shares WHERE edition = %s AND player_uuid = %s",
                           (edition, uuid)).fetchone()
    return {"share": row["token"], "item": row["item"]} if row else {"share": None, "item": None}


def share(edition: str, uuid: str, item: str | None = None) -> dict:
    """The player's link, made on first use. Asking again keeps it and changes what it shows."""
    with database.connect() as conn:
        return dict(conn.execute(
            "INSERT INTO wrapped_shares (edition, player_uuid, token, item) VALUES (%s, %s, %s, %s) "
            "ON CONFLICT (edition, player_uuid) DO UPDATE SET item = excluded.item RETURNING token AS share, item",
            (edition, uuid, secrets.token_urlsafe(16), item)).fetchone())


def unshare(edition: str, uuid: str) -> None:
    with database.connect() as conn:
        conn.execute("DELETE FROM wrapped_shares WHERE edition = %s AND player_uuid = %s", (edition, uuid))


def shared(token: str) -> tuple[str, dict] | None:
    """(edition, public page) behind a link."""
    if not TOKEN_RE.fullmatch(token or ""):
        return None
    with database.connect() as conn:
        row = conn.execute("SELECT edition, player_uuid, item FROM wrapped_shares WHERE token = %s", (token,)).fetchone()
    page = player(row["edition"], row["player_uuid"]) if row else None
    return (row["edition"], public(with_supporter(row["edition"], page), row["item"])) if page else None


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
