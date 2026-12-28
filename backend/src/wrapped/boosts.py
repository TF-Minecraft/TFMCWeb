"""Count what each supporter's XP boosts gave everybody, from the game server's own files.

Runs on the game host, not in the backend, and uses only the standard library:

    sudo -n -u amp ionice -c3 python3 -I - <minecraft-dir> 2026-09-19 2026-12-27 < boosts.py > boosts.json

`/tfmc booster` doubles profession XP for everyone for an hour. Nothing records
XP as it is earned, so this works it out from the blocks broken while a boost
ran: CoreProtect says who broke what, and MMOCore's professions say what a block
is worth. A boost doubles that, so what it added is the blocks' own XP. Smelting,
fishing and animals are left out, since nothing says when they happened.

A second boost does not double again: MMOCore adds its hour to the end of the
first (BoosterManager.register), so every minute has one supporter to thank.
Boosts live in memory, and a restart ends them.

CoreProtect uses a rollback journal, so a reader holds off the server's writer
(see src/coreprotect/reader.py). Each query here is one block type over a few
hours, by index, on its own connection with a pause after it.
"""
from __future__ import annotations

import collections
import datetime
import glob
import gzip
import json
import os
import re
import sqlite3
import sys
import time
import urllib.parse

BOOST_SECONDS = 3600
PAUSE_SECONDS = 0.06
QUERY_SECONDS = 0.5
# Boosts that ran one after another are read together, up to this long.
MAX_RUN_SECONDS = 4 * 3600
# Plain stone and the like: thousands of rows for a fiftieth of a point each.
MIN_BLOCK_XP = 0.5

_THANKS = re.compile(r"^\[(\d\d:\d\d:\d\d)\] \[[^\]]*\]: Thank you, (\w+), for supporting TFMC!")
_START = re.compile(r"^\[(\d\d:\d\d:\d\d)\] \[[^\]]*\]: Starting minecraft server version")
_BLOCK = re.compile(r"^\s*- *['\"]mineblock\{([^}]*)\}['\"]", re.MULTILINE)


def read_logs(folder: str, opened: str, through: str) -> tuple[list[tuple[int, str]], list[int]]:
    """((when, who) for every boost, when the server started), in time order."""
    boosts, starts = [], []
    for path in glob.glob(os.path.join(folder, "????-??-??-*.log.gz")):
        day = os.path.basename(path)[:10]
        if not opened <= day <= through:
            continue
        with gzip.open(path, "rt", encoding="utf-8", errors="replace") as handle:
            for line in handle:
                if found := _THANKS.match(line):
                    boosts.append((_at(day, found[1]), found[2]))
                elif found := _START.match(line):
                    starts.append(_at(day, found[1]))
    return sorted(boosts), sorted(starts)


def _at(day: str, clock: str) -> int:
    return int(datetime.datetime.fromisoformat(f"{day}T{clock}+00:00").timestamp())


def windows(boosts: list[tuple[int, str]], starts: list[int]) -> list[tuple[int, int, str]]:
    """(from, to, who) for each boost: they queue, and a restart ends the queue."""
    out: list[tuple[int, int, str]] = []
    free = 0
    for at, who in boosts:
        begin = max(at, free)
        restart = next((start for start in starts if start > at), None)
        end = begin + BOOST_SECONDS
        if restart is not None:
            begin, end = min(begin, restart), min(end, restart)
        free = end
        out.append((begin, end, who))
    return out


def runs(shown: list[tuple[int, int, str]]) -> list[list[tuple[int, int, str]]]:
    """Boosts that followed straight on from each other."""
    out: list[list[tuple[int, int, str]]] = []
    for window in shown:
        if window[0] == window[1]:
            continue
        if out and out[-1][-1][1] == window[0] and window[1] - out[-1][0][0] <= MAX_RUN_SECONDS:
            out[-1].append(window)
        else:
            out.append([window])
    return out


def block_xp(folder: str) -> dict[str, float]:
    """Block -> the profession XP it gives, the middle of its range."""
    out = {}
    for path in glob.glob(os.path.join(folder, "*.yml")):
        with open(path, encoding="utf-8") as handle:
            for settings in _BLOCK.findall(handle.read()):
                fields = dict(field.split("=", 1) for field in settings.split(";"))
                amounts = [float(part) for part in fields["amount"].split("-")]
                value = sum(amounts) / len(amounts)
                if value >= MIN_BLOCK_XP:
                    out[f"minecraft:{fields['type'].lower()}"] = value
    return out


def query(path: str, statement: str, params: tuple = (), pause: float = PAUSE_SECONDS) -> list[tuple]:
    """One statement on its own connection, so no lock outlives it. A busy database is tried again."""
    for attempt in range(40):
        conn = sqlite3.connect(f"file:{urllib.parse.quote(path)}?mode=ro", uri=True, timeout=1.5, isolation_level=None)
        # The first tries give up early; a slow disk gets longer.
        deadline = time.monotonic() + QUERY_SECONDS * (1 + attempt // 5)
        conn.set_progress_handler(lambda until=deadline: int(time.monotonic() > until), 1000)
        try:
            return conn.execute(statement, params).fetchall()
        except sqlite3.OperationalError:
            if attempt == 39:
                raise
        finally:
            conn.close()
            time.sleep(pause)
    raise AssertionError("unreachable")


def count(path: str, shown: list[tuple[int, int, str]], worth: dict[str, float], pause: float = PAUSE_SECONDS) -> dict:
    """Who gave how many boosts, what they were worth and to how many others, by player UUID."""
    types = [(key, worth[name]) for key, name in query(path, "SELECT id, material FROM co_material_map", pause=pause)
             if name in worth]
    users = {key: (name, uuid) for key, name, uuid in
             query(path, "SELECT id, user, uuid FROM co_user WHERE uuid IS NOT NULL", pause=pause)}
    # Under every name they have had: the logs keep the one they used that day.
    owner = {name.lower(): uuid for uuid, name in query(path, "SELECT uuid, user FROM co_username_log ORDER BY time", pause=pause)}
    owner.update({name.lower(): uuid for name, uuid in users.values()})
    given = collections.defaultdict(lambda: {"boosts": 0, "minutes": 0.0, "xp": 0.0, "people": set()})
    for begin, end, who in shown:
        uuid = owner.get(who.lower())
        if uuid is None:
            print(f"No account for {who}", file=sys.stderr)
            continue
        given[uuid]["boosts"] += 1
        given[uuid]["minutes"] += (end - begin) / 60
    parts = runs(shown)
    for number, run in enumerate(parts, 1):
        for key, value in types:
            rows = query(path, "SELECT time, user FROM co_block WHERE type = ? AND time >= ? AND time < ? AND action = 0",
                         (key, run[0][0], run[-1][1]), pause)
            for at, user in rows:
                who = next(name for begin, end, name in run if begin <= at < end)
                booster = owner.get(who.lower())
                if booster is None or user not in users:
                    continue
                given[booster]["xp"] += value
                if users[user][1] != booster:
                    given[booster]["people"].add(users[user][1])
        print(f"{number}/{len(parts)}", file=sys.stderr, flush=True)
    return {uuid: {"boosts": row["boosts"], "minutes": round(row["minutes"]), "xp": round(row["xp"]),
                   "people": len(row["people"])} for uuid, row in given.items()}


def main(root: str, opened: str, through: str) -> dict:
    boosts, starts = read_logs(os.path.join(root, "logs"), opened, through)
    if not boosts:
        return {"from": None, "players": {}}
    first = datetime.datetime.fromtimestamp(boosts[0][0], datetime.timezone.utc).date().isoformat()
    plugins = os.path.join(root, "plugins")
    return {"from": first, "players": count(os.path.join(plugins, "CoreProtect", "database.db"), windows(boosts, starts),
                                            block_xp(os.path.join(plugins, "MMOCore", "professions")))}


if __name__ == "__main__":
    os.nice(19)
    json.dump(main(*sys.argv[1:4]), sys.stdout, separators=(",", ":"))
