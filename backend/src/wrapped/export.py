"""Reduce the game server's own files to the per-player totals Wrapped needs.

Runs on the game host, not in the backend, and uses only the standard library:

    sudo -n -u amp python3 -I - <minecraft-dir> 2026-09-19 2026-12-27 < export.py > export.json

The second date is the last day to count, for movement and voyages. The other
files only hold totals, so for an exact end <minecraft-dir> can be a copy of
them from the backup taken after that day.

Everything is opened read-only. Positions, chat and transactions are reduced to
counts here, so none of them leave the host: a player's movement becomes minutes
per day, minutes per hour and minutes per 128-block square.

CoreProtect uses a rollback journal, so a reader holds off the server's writer
(see src/coreprotect/reader.py). Its session log is therefore read in small
row-ID slices, each on its own connection with a pause after it, and none of its
other tables are touched apart from the short name lists.
"""
from __future__ import annotations

import collections
import datetime
import json
import math
import os
import re
import sqlite3
import sys
import time
import urllib.parse

CELL = 128
SLICE_ROWS = 4000
MIN_SLICE_ROWS = 125
SLICE_SECONDS = 0.8
PAUSE_SECONDS = 0.12
LOGOUT, LOGIN, PING = 0, 1, 2
# A player who has not moved for this many one-minute pings in a row is idle.
IDLE_PINGS = 5
# Before the server began logging pings, a login and its logout stand in for
# them. A longer stay than this means the logout was missed, so it is left out.
MAX_STAY_SECONDS = 16 * 3600
# Pings further apart than this belong to different sessions.
SESSION_GAP_SECONDS = 300
STAT_CATEGORIES = ("custom", "mined", "crafted", "used", "broken", "picked_up", "dropped", "killed", "killed_by")


def read_only(path: str, seconds: float) -> sqlite3.Connection:
    conn = sqlite3.connect(
        f"file:{urllib.parse.quote(path)}?mode=ro", uri=True, timeout=1.5, isolation_level=None
    )
    deadline = time.monotonic() + seconds
    conn.set_progress_handler(lambda: int(time.monotonic() > deadline), 1000)
    return conn


def query(path: str, statement: str, params: tuple = (), seconds: float = SLICE_SECONDS) -> list[tuple]:
    """One statement on its own connection, so no lock outlives it."""
    conn = read_only(path, seconds)
    try:
        return conn.execute(statement, params).fetchall()
    finally:
        conn.close()


def slices(path: str, last: int, pause: float = PAUSE_SECONDS):
    """Rows of co_session in row-ID order. A slow or locked slice is retried smaller."""
    start, size, failures = 0, SLICE_ROWS, 0
    while start < last:
        try:
            rows = query(
                path,
                "SELECT time, user, wid, x, y, z, action FROM co_session WHERE rowid > ? AND rowid <= ? ORDER BY rowid",
                (start, start + size),
            )
        except sqlite3.OperationalError:
            failures += 1
            if failures > 40:
                raise
            size = max(MIN_SLICE_ROWS, size // 2)
            time.sleep(1)
            continue
        yield rows
        start += size
        failures = 0
        size = min(SLICE_ROWS, size * 2)
        time.sleep(pause)


class Movement:
    """One player's pings, folded as they arrive in time order."""

    def __init__(self) -> None:
        self.minutes = 0
        self.active = 0
        self.sessions = 0
        self.longest = 0
        self.days: collections.Counter = collections.Counter()
        self.hours = [0] * 24
        self.cells: collections.Counter = collections.Counter()
        self._at = 0
        self._place: tuple | None = None
        self._still = 0
        self._session_start = 0
        self._login = 0

    def login(self, at: int) -> None:
        self._login = at

    def logout(self, at: int) -> None:
        """Time online before pings were logged: it has no places, and idle time cannot be told apart."""
        start, self._login = self._login, 0
        if not start or not 0 < at - start <= MAX_STAY_SECONDS:
            return
        minutes = range(start, at, 60)
        self.sessions += 1
        self.longest = max(self.longest, len(minutes))
        self.minutes += len(minutes)
        for minute in minutes:
            self._count(minute)

    def _count(self, at: int) -> None:
        self.active += 1
        when = datetime.datetime.fromtimestamp(at, datetime.timezone.utc)
        self.days[when.date().isoformat()] += 1
        self.hours[when.hour] += 1

    def ping(self, at: int, place: tuple, cell: tuple | None) -> None:
        if at - self._at > SESSION_GAP_SECONDS:
            self.sessions += 1
            self._session_start = at
            self._still = 0
            self._place = None
        self._still = self._still + 1 if place == self._place else 0
        self._at, self._place = at, place
        self.minutes += 1
        self.longest = max(self.longest, (at - self._session_start) // 60 + 1)
        if self._still >= IDLE_PINGS:
            return
        self._count(at)
        if cell is not None:
            self.cells[cell] += 1

    def result(self) -> dict:
        return {
            "minutes": self.minutes,
            "active": self.active,
            "sessions": self.sessions,
            "longest": self.longest,
            "days": dict(sorted(self.days.items())),
            "hours": self.hours,
            "cells": [[x, z, n] for (x, z), n in sorted(self.cells.items())],
        }


def movement(path: str, world: str, since: int, pause: float = PAUSE_SECONDS,
             until: float = math.inf) -> tuple[dict[str, dict], int | None]:
    """(player UUID -> movement, when pings began)."""
    worlds = {name: wid for wid, name in query(path, "SELECT id, world FROM co_world")}
    users = {uid: uuid for uid, uuid in query(path, "SELECT id, uuid FROM co_user WHERE uuid IS NOT NULL")}
    last = query(path, "SELECT max(rowid) FROM co_session")[0][0] or 0
    people: dict[str, Movement] = collections.defaultdict(Movement)
    pings_from = None
    for rows in slices(path, last, pause):
        for at, user, wid, x, y, z, action in rows:
            uuid = users.get(user)
            if uuid is None or not since <= at < until:
                continue
            if action != PING:
                if pings_from is None and action in (LOGIN, LOGOUT):
                    (people[uuid].login if action == LOGIN else people[uuid].logout)(at)
                continue
            pings_from = pings_from or at
            cell = (x // CELL, z // CELL) if wid == worlds.get(world) else None
            people[uuid].ping(at, (wid, x, y, z), cell)
    return {uuid: person.result() for uuid, person in people.items() if person.minutes}, pings_from


def vanilla_stats(folder: str) -> dict[str, dict]:
    out = {}
    for name in sorted(os.listdir(folder)):
        if not name.endswith(".json"):
            continue
        with open(os.path.join(folder, name), encoding="utf-8") as handle:
            stats = json.load(handle).get("stats", {})
        out[name[:-5]] = {
            category: {key.split(":", 1)[-1]: value for key, value in stats.get(f"minecraft:{category}", {}).items()}
            for category in STAT_CATEGORIES
        }
    return out


def tfmc_stats(path: str) -> dict[str, dict]:
    out: dict[str, dict] = {}
    for uuid, category, key, value in query(
        path, "SELECT player_uuid, category, stat_key, value FROM stat_totals", seconds=10
    ):
        out.setdefault(uuid, {}).setdefault(category, {})[key] = value
    return out


def character_owners(folder: str) -> dict[str, str]:
    """Character UUID -> player UUID."""
    owners = {}
    for player in os.listdir(folder):
        for name in os.listdir(os.path.join(folder, player)):
            if name.endswith(".json"):
                owners[name[:-5]] = player
    return owners


def money(path: str, owners: dict[str, str]) -> dict[str, dict]:
    """Cents each player's characters earned from play, spent in shops and sold for.

    Earned is what the game dropped and the market paid. The ledger also says
    `earn` when somebody picks up coins that were withdrawn before, so those are
    left out: withdrawn coins are whole denars, and dropped ones are fractions.
    The ledger is in WAL mode, where readers do not hold off the writer.
    """
    out: dict[str, dict] = collections.defaultdict(lambda: {"earned": 0, "spent": 0, "sold": 0})
    earned = query(
        path,
        "SELECT l.account, sum(l.cents) FROM operations o JOIN legs l ON l.op_id = o.op_id "
        "LEFT JOIN legs m ON m.op_id = o.op_id AND m.account = 'server:mint' "
        "WHERE o.status = 'APPLIED' AND o.reason = 'earn' AND l.account LIKE 'char:%' AND l.cents > 0 "
        "AND o.op_id NOT LIKE 'topouch:%' "
        "AND (o.op_id NOT LIKE 'coin:%' OR m.cents > -200 OR m.cents % 100 != 0) GROUP BY 1",
        seconds=45,
    )
    traded = query(
        path,
        "SELECT l.account, sum(max(l.cents, 0)), sum(min(l.cents, 0)) FROM operations o "
        "JOIN legs l ON l.op_id = o.op_id WHERE o.status = 'APPLIED' AND o.reason = 'shop:buy' "
        "AND l.account LIKE 'char:%' GROUP BY 1",
        seconds=45,
    )
    for account, gained in earned:
        if player := owners.get(account.split(":")[1]):
            out[player]["earned"] += gained
    for account, gained, lost in traded:
        if player := owners.get(account.split(":")[1]):
            out[player]["sold"] += gained
            out[player]["spent"] -= lost
    return dict(out)


def nations(folder: str, owners: dict[str, str]) -> dict[str, list[str]]:
    """Player UUID -> ids of the nations their characters belong to now."""
    out: dict[str, set] = collections.defaultdict(set)
    for name in os.listdir(folder):
        if not name.endswith(".json"):
            continue
        with open(os.path.join(folder, name), encoding="utf-8") as handle:
            nation = json.load(handle)
        members = {nation.get("leader")}
        for guild in nation.get("guilds") or []:
            members.add(guild.get("leader"))
            members.update(guild.get("members") or [])
        for member in members:
            if member in owners:
                out[owners[member]].add(nation["id"])
    return {player: sorted(ids) for player, ids in out.items()}


_FORMAT = re.compile(r"§x(?:§[0-9a-fA-F]){6}|[§&][0-9a-fk-orA-FK-OR]|#[0-9a-fA-F]{6}")
_VOYAGE = re.compile(r"\[\w+ (\w+ +\d+) [\d:]+ \w+ (\d{4})\] (\S+) entered captain seat of (.*?) at -?[\d.]")
_LORE = re.compile(r"- '?([A-Za-z0-9_]+);")


def plain(text: str) -> str:
    return _FORMAT.sub("", text).strip()


def _files(folder: str, end: str):
    for name in sorted(os.listdir(folder)) if os.path.isdir(folder) else []:
        if name.endswith(end):
            yield name[: -len(end)], os.path.join(folder, name)


def _json(path: str):
    with open(path, encoding="utf-8") as handle:
        return json.load(handle)


def voyages(folder: str, since: int, players: dict[str, str], until: float = math.inf) -> dict[str, dict[str, int]]:
    """Player UUID -> vessel -> times they took its captain's seat."""
    by_name = {name.lower(): uuid for uuid, name in players.items()}
    out: dict[str, collections.Counter] = collections.defaultdict(collections.Counter)
    logs = [path for _, path in _files(os.path.join(folder, "older"), ".txt")] + [os.path.join(folder, "log.txt")]
    for path in logs:
        if not os.path.isfile(path):
            continue
        with open(path, encoding="utf-8", errors="replace") as handle:
            for day, year, name, vessel in _VOYAGE.findall(handle.read()):
                at = datetime.datetime.strptime(f"{day} {year} +0000", "%b %d %Y %z").timestamp()
                if since <= at < until and name.lower() in by_name:
                    out[by_name[name.lower()]][plain(vessel)] += 1
    return {uuid: dict(count) for uuid, count in out.items()}


def lore_names(folder: str) -> dict[str, dict]:
    """Codex entry -> its category and shown name. Read by indentation: the host has no YAML library."""
    out = {}
    for category, path in _files(folder, ".yml"):
        entry, inside = None, False
        with open(path, encoding="utf-8") as handle:
            for line in handle:
                if re.match(r"\S", line) and not line.startswith("#"):
                    inside = line.startswith("discoveries:")
                elif inside and (found := re.match(r"  (\w+):\s*$", line)):
                    entry = found[1]
                elif inside and entry and (found := re.match(r"    name: *[\"']?(.*?)[\"']?\s*$", line)):
                    out[entry] = {"category": category, "name": plain(found[1])}
    return out


def lore(folder: str, owners: dict[str, str]) -> dict[str, list[str]]:
    """Player UUID -> codex entries any of their characters found."""
    out: dict[str, set] = collections.defaultdict(set)
    for character, path in _files(folder, ".yml"):
        if character in owners:
            with open(path, encoding="utf-8", errors="replace") as handle:
                out[owners[character]].update(_LORE.findall(handle.read()))
    return {uuid: sorted(found) for uuid, found in out.items()}


def trait_names(path: str) -> dict[str, str]:
    """Personality trait id -> its name, from the plugin's own list."""
    out, current = {}, None
    if not os.path.isfile(path):
        return out
    with open(path, encoding="utf-8", errors="replace") as handle:
        for line in handle:
            if found := re.match(r"(\w+):\s*$", line):
                current = found[1]
            elif current and current not in out and (found := re.match(r"\s+name: *[\"']?(.*?)[\"']?\s*$", line)):
                out[current] = plain(found[1])
    return out


def cast(folder: str, traits: dict[str, str]) -> dict[str, list[dict]]:
    """Player UUID -> their characters, the most played first. Names them, so only their player may see it."""
    day = lambda seconds: datetime.datetime.fromtimestamp(seconds, datetime.timezone.utc).date().isoformat()  # noqa: E731
    out = {}
    for player in os.listdir(folder):
        mine = []
        for _, path in _files(os.path.join(folder, player), ".json"):
            character = _json(path)
            died = character.get("died-at-ms")
            mine.append({
                "name": plain(character.get("name") or ""),
                "race": str(character.get("race") or "").lower(),
                "class": str(character.get("class") or "").lower(),
                "minutes": round((character.get("online-playtime-seconds") or 0) / 60),
                "met": len(character.get("conversation-last-at") or {}),
                "traits": [traits[key] for key in character.get("traits") or [] if key in traits],
                "created": day(character["created-at"]) if character.get("created-at") else None,
                "dead": character.get("status") == "DEAD",
                "died": day(died / 1000) if died else None,
            })
        out[player] = sorted(mine, key=lambda one: -one["minutes"])
    return out


def people(folder: str, owners: dict[str, str]) -> dict[str, dict]:
    """Player UUID -> how many characters theirs have talked to and whose, and what theirs were. No names.

    build.py turns `met_with` into anonymous faces; it must never reach a page."""
    out = {}
    for player in os.listdir(folder):
        met, races, classes, lost = set(), collections.Counter(), collections.Counter(), 0
        for _, path in _files(os.path.join(folder, player), ".json"):
            character = _json(path)
            met.update(character.get("conversation-last-at") or {})
            races[str(character.get("race") or "").lower()] += 1
            classes[str(character.get("class") or "").lower()] += 1
            lost += character.get("status") == "DEAD"
        met_with = sorted({owners[character] for character in met if character in owners} - {player})
        out[player] = {"met": len(met), "met_with": met_with, "races": dict(races), "classes": dict(classes), "lost": lost}
    return out


def pets(path: str, owners: dict[str, str]) -> dict[str, list[dict]]:
    out: dict[str, list] = collections.defaultdict(list)
    if not os.path.isfile(path):
        return {}
    with open(path, encoding="utf-8") as handle:
        for owner, kind, name in re.findall(r"(?m)^    owner: (\S+)\n    type: (\w+)\n    name: (.*)$", handle.read()):
            out[owners.get(owner, owner)].append({"type": kind, "name": plain(name.strip("'\""))})
    return dict(out)


def alloys(folder: str) -> dict:
    """Every mixture tried on the server, and the alloys players named.

    `look` is the alloy's place in frontend/public/wrapped/alloys.png.
    """
    results = collections.Counter()
    for where, _, files in os.walk(os.path.join(folder, "alloy-recipes")):
        for name in files:
            with open(os.path.join(where, name), encoding="utf-8") as handle:
                found = re.search(r"result=(.*)", handle.read())
            results["scrap" if found and found[1].strip() == "scrap" else "alloy"] += 1
    named = {}
    for key, path in _files(os.path.join(folder, "alloys"), ".json"):
        alloy = _json(path)
        # Its item's model: 6 to 53 are the custom ingots, and 23 to 38 the custom woods.
        look = int(alloy.get("model") or 0) - (23 - 48 if alloy.get("colour scheme") == "wood" else 6)
        named[key] = {"name": plain(alloy.get("name") or key), "look": min(63, max(0, look))}
    return {"tried": sum(results.values()), "scrap": results["scrap"],
            "names": sorted(named.values(), key=lambda alloy: alloy["name"]),
            "forged": {uuid: [named[key] for key in _json(path) if key in named]
                       for uuid, path in _files(os.path.join(folder, "forged-alloys"), ".json")}}


def names(path: str) -> dict[str, str]:
    with open(path, encoding="utf-8") as handle:
        return {row["uuid"]: row["name"] for row in json.load(handle)}


def export(root: str, opened: str, through: str | None = None, world: str = "TFMC_Map") -> dict:
    plugins = os.path.join(root, "plugins")
    midnight = lambda day: int(datetime.datetime.fromisoformat(day).replace(tzinfo=datetime.timezone.utc).timestamp())  # noqa: E731
    since, until = midnight(opened), midnight(through) + 86_400 if through else math.inf
    owners = character_owners(os.path.join(plugins, "RPCharacters", "data", "characterdata"))
    characters = collections.Counter(owners.values())
    stats = vanilla_stats(os.path.join(root, world, "stats"))
    tfmc = tfmc_stats(os.path.join(plugins, "TFMCCore", "stats.db"))
    purse = money(os.path.join(plugins, "DenarEconomy", "ledger.db"), owners)
    homes = nations(os.path.join(plugins, "SimpleFactions", "Data"), owners)
    moves, pings_from = movement(os.path.join(plugins, "CoreProtect", "database.db"), world, since, until=until)
    known = names(os.path.join(root, "usercache.json"))
    sailed = voyages(os.path.join(plugins, "VehicleFramework", "logs"), since, known, until)
    found = lore(os.path.join(plugins, "Codex", "characters"), owners)
    folk = people(os.path.join(plugins, "RPCharacters", "data", "characterdata"), owners)
    actors = cast(os.path.join(plugins, "RPCharacters", "data", "characterdata"),
                  trait_names(os.path.join(plugins, "RPCharacters", "traits", "personality-traits.yml")))
    companions = pets(os.path.join(plugins, "CompanionPets", "pets.yml"), owners)
    metals = alloys(os.path.join(plugins, "AdvancedCrafting", "data"))
    forged = metals.pop("forged")
    with open(os.path.join(root, "banned-players.json"), encoding="utf-8") as handle:
        banned = sorted(row["uuid"] for row in json.load(handle))
    return {
        "opened": opened,
        "exported_at": int(time.time()),
        "cell": CELL,
        "places_from": datetime.datetime.fromtimestamp(pings_from, datetime.timezone.utc).date().isoformat()
        if pings_from else None,
        "banned": banned,
        "alloys": metals,
        "lore": lore_names(os.path.join(plugins, "Codex", "categories")),
        "players": {
            uuid: {
                "name": known.get(uuid),
                "stats": stats[uuid],
                "tfmc": tfmc.get(uuid, {}),
                "money": purse.get(uuid),
                "nations": homes.get(uuid, []),
                "characters": characters.get(uuid, 0),
                "movement": moves.get(uuid),
                "voyages": sailed.get(uuid, {}),
                "lore": found.get(uuid, []),
                "people": folk.get(uuid),
                "cast": actors.get(uuid, []),
                "pets": companions.get(uuid, []),
                "alloys": forged.get(uuid, []),
            }
            for uuid in stats
        },
    }


if __name__ == "__main__":
    os.nice(19)
    json.dump(export(*sys.argv[1:4]), sys.stdout, separators=(",", ":"))
