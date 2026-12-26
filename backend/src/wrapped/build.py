"""Turn a game-server export into the saved pages Wrapped serves.

    python -m src.wrapped.build --export export.json --map main --edition season-5-first-100-days \\
        --title "The First 100 Days" --opened 2026-09-19 --through 2026-12-26 --faces faces

Writes output/<map>/wrapped/<edition>/: edition.json, server.json, map.json, faces.png and
players/<uuid>.json. An edition starts unreleased; see store.py.
"""
from __future__ import annotations

import argparse
import collections
import gzip
import json
import os
import re
import struct
import tempfile
from datetime import date, timedelta

import numpy as np

from src.scripts.util import dirs

from . import faces
from .awards import ARCHETYPES, AWARDS, TOOLS

# Less than this much time actually moving is a visit, not a season.
MIN_ACTIVE_MINUTES = 60
NEWCOMER_MINUTES = 300
# A square is only on the public map once this many players have been there.
MIN_PEOPLE_PER_CELL = 5
MAP_PIXELS = 400
WATER = {"sea", "water"}
TRAVEL = {
    "foot": ("walk_one_cm", "sprint_one_cm", "crouch_one_cm"),
    "horse": ("horse_one_cm",),
    "water": ("swim_one_cm", "walk_under_water_one_cm", "walk_on_water_one_cm", "boat_one_cm"),
    "climb": ("climb_one_cm",),
}
CHANNELS = {
    "rp": ("messages_rp",),
    "action": ("messages_action",),
    "whisper": ("messages_whisper",),
    "shout": ("messages_shout", "messages_yell"),
    "ooc": ("messages_ooc", "messages_looc", "messages_fooc", "messages_gooc"),
}
# Players name their own alloys. These stay off the public page; a player's own page shows all of theirs.
_RUDE = re.compile(r"shit|shity|fuck|piss|crack|meth|fent|suck|tightasf|feca|bumight|^ass$|^lick$|cock|dick|cunt|"
                   r"rape|nigg|fagg|retard|hitler|nazi|porn|^sex", re.IGNORECASE)
# Accolades are jokes and mishaps rather than discoveries.
_NOT_LORE = {"achievements"}
_COLOUR = re.compile(r"§x(?:§[0-9a-fA-F]){6}|§.")
_NOT_PLACED = re.compile(
    "|".join(f"{end}$" for end in TOOLS)
    + r"|^(shears|bow|crossbow|shield|fishing_rod|flint_and_steel|spyglass|paper|map|filled_map|.*bucket|.*_seeds|"
    r"bread|.*cooked_.*|apple|.*_apple|carrot|potato|baked_potato|beetroot|.*_soup|.*_stew|cookie|melon_slice|"
    r".*berries|bone_meal|stick|potion|.*_potion|ender_pearl|snowball|egg|written_book|writable_book|leather.*|"
    r"beef|porkchop|mutton|chicken|rabbit|cod|salmon|rotten_flesh|honey_bottle|experience_bottle|.*_helmet|"
    r".*_chestplate|.*_leggings|.*_boots|.*_dye|name_tag|lead|clock|compass|firework_rocket|trident|mace|brush)$"
)


def label(key: str) -> str:
    return key.replace("_", " ").capitalize()


def plain(text: str) -> str:
    return _COLOUR.sub("", str(text or "")).strip()


def matches(pattern: str, key: str) -> bool:
    if pattern == "*":
        return True
    if pattern.startswith("*"):
        return key.endswith(pattern[1:])
    if pattern.endswith("*"):
        return key.startswith(pattern[:-1])
    return key == pattern


def counters(player: dict, source: str) -> dict[str, int]:
    if source == "season":
        return season(player)
    if source.startswith("tfmc:"):
        return player.get("tfmc", {}).get(source[5:], {})
    return player["stats"].get(source, {})


def season(player: dict) -> dict[str, int]:
    return {"voyages": sum((player.get("voyages") or {}).values()), "lore": len(player.get("lore") or []),
            "met": (player.get("people") or {}).get("met", 0), "forged": len(player.get("alloys") or [])}


def slug(vessel: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", vessel.lower()).strip("_")


def fleet(voyages: dict[str, int], count: int) -> dict:
    rows = sorted(voyages.items(), key=lambda row: (-row[1], row[0]))
    return {"total": sum(voyages.values()), "top": [{"id": slug(name), "label": name, "count": n} for name, n in rows[:count]]}


def total(player: dict, source: str, patterns: tuple[str, ...]) -> int:
    return sum(
        value for key, value in counters(player, source).items() if any(matches(pattern, key) for pattern in patterns)
    )


def top(values: dict[str, int], count: int) -> list[dict]:
    ordered = sorted(((key, n) for key, n in values.items() if n > 0), key=lambda row: (-row[1], row[0]))
    return [{"id": key, "label": label(key), "count": n} for key, n in ordered[:count]]


def travel(player: dict) -> dict[str, float]:
    custom = player["stats"].get("custom", {})
    return {mode: round(sum(custom.get(key, 0) for key in keys) / 100_000, 1) for mode, keys in TRAVEL.items()}


def talk(player: dict) -> dict[str, int]:
    said = counters(player, "tfmc:rpcharacters")
    return {name: sum(said.get(key, 0) for key in keys) for name, keys in CHANNELS.items()}


def placed(player: dict) -> int:
    return sum(n for key, n in counters(player, "used").items() if not _NOT_PLACED.search(key))


def active(player: dict) -> int:
    return (player.get("movement") or {}).get("active", 0)


def kills(player: dict) -> int:
    custom = player["stats"].get("custom", {})
    return custom.get("mob_kills", 0) + custom.get("player_kills", 0)


MEASURES = {
    "active": active,
    "mined": lambda p: sum(counters(p, "mined").values()),
    "placed": placed,
    "travelled": lambda p: sum(travel(p).values()),
    "speech": lambda p: total(p, "tfmc:rpcharacters", ("messages_rp",)),
    "kills": kills,
    "fish": lambda p: total(p, "custom", ("fish_caught",)),
    "logs": lambda p: total(p, "mined", ("*_log",)),
    "farmed": lambda p: total(p, "mined", ("wheat", "carrots", "potatoes", "beetroots"))
    + total(p, "used", ("*_seeds",)) + total(p, "custom", ("animals_bred",)),
    "crafted": lambda p: total(p, "tfmc:advancedcrafting", ("hits_*", "alloys_crafted")),
    "sold": lambda p: (p.get("money") or {}).get("sold", 0),
    "earned": lambda p: (p.get("money") or {}).get("earned", 0),
    "voyages": lambda p: season(p)["voyages"],
    "lore": lambda p: season(p)["lore"],
    "met": lambda p: season(p)["met"],
    "deaths": lambda p: total(p, "custom", ("deaths",)),
}
BOARDS = ("active", "mined", "placed", "travelled", "speech", "kills", "voyages", "lore", "met", "earned")


def rank_all(values: dict[str, float]) -> dict[str, dict]:
    """Rank among everyone, ties sharing the better place. Nobody ranks for doing nothing."""
    ordered = sorted(values.values(), reverse=True)
    first: dict[float, int] = {}
    for index, value in enumerate(ordered, 1):
        first.setdefault(value, index)
    return {
        uuid: {"rank": first[value], "of": len(ordered)} for uuid, value in values.items() if value > 0
    }


def seed(text: str) -> int:
    value = 2166136261
    for char in text:
        value = ((value ^ ord(char)) * 16777619) & 0xFFFFFFFF
    return value


def archetype(uuid: str, player: dict, ranks: dict[str, dict[str, dict]]) -> dict:
    kind = "newcomer"
    if active(player) >= NEWCOMER_MINUTES:
        order = [name for name in ARCHETYPES if name != "newcomer"]
        placed_at = [(ranks[ARCHETYPES[name][0]][uuid]["rank"], order.index(name), name)
                     for name in order if uuid in ranks[ARCHETYPES[name][0]]]
        if placed_at:
            kind = min(placed_at)[2]
    _, title, lines = ARCHETYPES[kind]
    return {"id": kind, "title": title, "line": lines[(seed(uuid) // 7) % len(lines)]}


def shelf(uuid: str, values: dict[str, dict[str, int]], ranks: dict[str, dict[str, dict]]) -> list[dict]:
    rows = []
    for index, (key, title, unit, *_rest) in enumerate(AWARDS):
        place = ranks[key].get(uuid)
        if place is None:
            continue
        value = values[key][uuid]
        shown = round(value / 100_000, 1) if unit == "km" else value
        if shown:
            rows.append((place["rank"], index, {"id": key, "title": title, "unit": unit, "value": shown, **place}))
    return [row for _, _, row in sorted(rows, key=lambda row: row[:2])[:6]]


def busiest(days: dict[str, int]) -> dict | None:
    if not days:
        return None
    day = max(sorted(days), key=lambda key: days[key])
    return {"day": day, "minutes": days[day]}


def arrivals(everyone: list[dict]) -> list[str]:
    """Each player's first day, oldest first."""
    return sorted(min(days) for player in everyone if (days := (player.get("movement") or {}).get("days")))


def arrival_counts(everyone: list[dict], opened: str, through: str) -> list[int]:
    """How many of the season's players had arrived by the end of each day."""
    new, total, out = collections.Counter(arrivals(everyone)), 0, []
    for count in series(new, opened, through):
        total += count
        out.append(total)
    return out


def median(values: list[float]) -> float:
    ordered = sorted(values)
    return ordered[len(ordered) // 2] if ordered else 0


def series(days: dict[str, int], opened: str, through: str) -> list[int]:
    start, end = date.fromisoformat(opened), date.fromisoformat(through)
    return [days.get((start + timedelta(days=n)).isoformat(), 0) for n in range((end - start).days + 1)]


# --------------------
# The realm's history, from the map chronicle's daily snapshots
# --------------------
def _province_ids(value) -> list[int]:
    if isinstance(value, str):
        value = value.strip("[]").split(",")
    return [int(item) for item in value or [] if str(item).strip()]


def read_chronicle(map_name: str, opened: str, through: str) -> list[tuple[str, dict[str, dict]]]:
    folder = os.path.join(dirs.OUTPUT_DIR, map_name, "chronicle")
    days = []
    for day in sorted(os.listdir(folder)):
        path = os.path.join(folder, day, "nation.json.gz")
        if not opened <= day <= through or not os.path.isfile(path):
            continue
        with gzip.open(path, "rt", encoding="utf-8") as handle:
            nations = json.load(handle)
        days.append((day, {
            key: {"name": plain(row.get("name")) or key, "rgb": row.get("rgb") or "128,128,128",
                  "provinces": _province_ids(row.get("provinces"))}
            for key, row in nations.items()
        }))
    return days


def realm(days: list[tuple[str, dict[str, dict]]]) -> dict:
    """Each nation's life, and the map as changes from one day to the next."""
    nations: dict[str, dict] = {}
    order: list[str] = []
    changes, owners = [], {}
    for index, (_day, snapshot) in enumerate(days):
        now = {}
        for key, row in snapshot.items():
            if key not in nations:
                order.append(key)
                nations[key] = {"id": key, "sizes": [0] * len(days)}
            nations[key].update(name=row["name"], rgb=row["rgb"])
            nations[key]["sizes"][index] = len(row["provinces"])
            for province in row["provinces"]:
                now[province] = order.index(key)
        changes.append(sorted([p, now.get(p, -1)] for p in owners.keys() | now.keys() if owners.get(p, -1) != now.get(p, -1)))
        owners = now
    for key, nation in nations.items():
        present = [i for i, (_day, snapshot) in enumerate(days) if key in snapshot]
        peak = max(nation["sizes"])
        nation.update(first=days[present[0]][0], last=days[present[-1]][0], standing=present[-1] == len(days) - 1,
                      peak=peak, peak_day=days[nation["sizes"].index(peak)][0], size=nation["sizes"][-1])
    return {"days": [day for day, _ in days], "nations": [nations[key] for key in order], "changes": changes}


def water(map_name: str) -> set[int]:
    """Provinces that are sea or lake, which nobody can hold."""
    path = dirs.defines_file(map_name, "provinces.txt")
    if not os.path.isfile(path):
        return set()
    with open(path, encoding="utf-8") as handle:
        rows = re.findall(r"(?m)^\s*(\d+)\s*=\s*[^;]*;\s*(\w+)", handle.read())
    return {int(province) for province, terrain in rows if terrain.lower() in WATER}


def grid_runs(map_name: str) -> dict:
    """The province map at MAP_PIXELS across, run-length encoded row by row. Water is province 0."""
    with gzip.open(dirs.defines_file(map_name, "province_id_grid_q4.bin.gz"), "rb") as handle:
        width, height = struct.unpack("<ii", handle.read(8))
        ids = np.frombuffer(handle.read(), dtype="<u2").reshape(height, width)
    step = max(1, width // MAP_PIXELS)
    small = ids[step // 2 :: step, step // 2 :: step]
    flat = np.where(np.isin(small, sorted(water(map_name))), 0, small).ravel()
    starts = np.flatnonzero(np.concatenate(([True], flat[1:] != flat[:-1])))
    lengths = np.diff(np.append(starts, flat.size))
    runs = np.stack((flat[starts], lengths), axis=1).ravel()
    return {"width": int(small.shape[1]), "height": int(small.shape[0]), "blocks": int(width * 4), "runs": runs.tolist()}


# --------------------
# Pages
# --------------------
def page(uuid: str, player: dict, opened: str, through: str, ranks: dict, awards: dict, award_ranks: dict,
         nations: dict[str, dict], first_days: list[str], typical: dict[str, float],
         codex: dict, places: dict[str, int]) -> dict:
    custom = player["stats"].get("custom", {})
    movement = player["movement"]
    craft = counters(player, "tfmc:advancedcrafting")
    purse = player.get("money")
    days = {day: n for day, n in movement["days"].items() if opened <= day <= through}
    return {
        "uuid": uuid,
        "name": player.get("name") or "Unknown player",
        "archetype": archetype(uuid, player, ranks),
        "time": {"online": movement["minutes"], "active": movement["active"], "sessions": movement["sessions"],
                 "longest": movement["longest"], "days": len(days)},
        "arrived": {"day": min(movement["days"]), "before": sum(1 for day in first_days if day > min(movement["days"])),
                    "of": len(first_days)} if movement["days"] else None,
        "typical": typical,
        "calendar": series(days, opened, through),
        "busiest": busiest(days),
        "hours": movement["hours"],
        "cells": movement["cells"],
        "travel": travel(player),
        "mined": {"total": MEASURES["mined"](player), "top": top(counters(player, "mined"), 7)},
        "placed": placed(player),
        "fights": {"mobs": custom.get("mob_kills", 0), "players": custom.get("player_kills", 0),
                   "deaths": custom.get("deaths", 0), "top": top(counters(player, "killed"), 3),
                   "nemesis": next(iter(top(counters(player, "killed_by"), 1)), None)},
        "talk": talk(player),
        "craft": {"alloys": craft.get("alloys_crafted", 0), "items": craft.get("items_crafted", 0),
                  "strikes": sum(n for key, n in craft.items() if key.startswith("hits_"))},
        "money": {key: round(cents / 100) for key, cents in purse.items()} if purse else None,
        "fish": custom.get("fish_caught", 0),
        "characters": player.get("characters", 0),
        "voyages": fleet(player.get("voyages") or {}, 5),
        "lore": discoveries(player, codex),
        "cast": player.get("cast") or [],
        "people": faces.met(player.get("people"), places),
        "pets": player.get("pets") or [],
        "alloys": player.get("alloys") or [],
        "nations": [nations[key] for key in player.get("nations", []) if key in nations],
        "ranks": {name: ranks[name][uuid] for name in BOARDS if uuid in ranks[name]},
        "shelf": shelf(uuid, awards, award_ranks),
    }


def codex_of(export: dict, everyone: list[dict]) -> dict:
    """The lore there is to find, and how many players have found each entry."""
    entries = {key: row for key, row in (export.get("lore") or {}).items() if row["category"] not in _NOT_LORE}
    found = collections.Counter(key for player in everyone for key in player.get("lore") or [] if key in entries)
    return {"entries": entries, "found": found}


def discoveries(player: dict, codex: dict) -> dict:
    """A player's lore. Names only what they have found themselves."""
    mine = sorted((key for key in player.get("lore") or [] if key in codex["entries"]),
                  key=lambda key: (codex["found"][key], key))
    return {"found": len(mine), "of": len(codex["entries"]),
            "rarest": [{"name": codex["entries"][key]["name"], "by": codex["found"][key]} for key in mine[:3]]}


def server_page(everyone: list[dict], ranked: dict[str, dict], history: dict, export: dict, codex: dict, opened: str, through: str) -> dict:
    """The whole server. Names no player."""
    def add(source: str) -> collections.Counter:
        out: collections.Counter = collections.Counter()
        for player in everyone:
            out.update(counters(player, source))
        return out

    custom, mined, killed = add("custom"), add("mined"), add("killed")
    said = [talk(player) for player in everyone]
    craft = add("tfmc:advancedcrafting")
    minutes: collections.Counter = collections.Counter()
    people: collections.Counter = collections.Counter()
    hours = [0] * 24
    cells: dict[tuple, list[int]] = collections.defaultdict(lambda: [0, 0])
    for player in everyone:
        movement = player.get("movement") or {}
        for day, count in movement.get("days", {}).items():
            if opened <= day <= through:
                minutes[day] += count
                people[day] += 1
        for hour, count in enumerate(movement.get("hours", [])):
            hours[hour] += count
        for x, z, count in movement.get("cells", []):
            cells[(x, z)][0] += count
            cells[(x, z)][1] += 1
    counts = [sum(1 for nation in history["nations"] if nation["sizes"][i]) for i in range(len(history["days"]))]
    peak = max(counts, default=0)
    largest = max(history["nations"], key=lambda nation: nation["peak"], default=None)
    sailed: collections.Counter = collections.Counter()
    races: collections.Counter = collections.Counter()
    classes: collections.Counter = collections.Counter()
    lost = 0
    for player in everyone:
        sailed.update(player.get("voyages") or {})
        folk = player.get("people") or {}
        classes.update({name: n for name, n in (folk.get("classes") or {}).items() if name})
        races.update({race: n for race, n in (folk.get("races") or {}).items() if race})
        lost += folk.get("lost", 0)
    alloys = export.get("alloys") or {"tried": 0, "scrap": 0, "names": []}
    return {
        "voyages": {**fleet(sailed, 6), "captains": sum(1 for player in everyone if player.get("voyages"))},
        "alloys": {"tried": alloys["tried"], "scrap": alloys["scrap"], "named": len(alloys["names"]),
                   "names": [alloy for alloy in alloys["names"] if len(alloy["name"]) > 2 and not _RUDE.search(alloy["name"])]},
        "lore": {"found": sum(codex["found"].values()), "entries": len(codex["entries"]),
                 "rare": sum(1 for count in codex["found"].values() if count == 1),
                 "hidden": len(codex["entries"]) - len(codex["found"])},
        "races": [{"id": race, "count": n} for race, n in races.most_common()],
        "classes": [{"id": name, "count": n} for name, n in classes.most_common()],
        "lost": lost,
        "players": len(everyone),
        "ranked": len(ranked),
        "hours_online": round(custom["play_time"] / 72_000),
        "hours_active": round(sum(active(player) for player in everyone) / 60),
        "calendar": series(minutes, opened, through),
        "people": series(people, opened, through),
        "arrivals": arrival_counts(everyone, opened, through),
        "busiest": busiest(minutes),
        "hours": hours,
        "cells": [[x, z, n] for (x, z), (n, who) in sorted(cells.items()) if who >= MIN_PEOPLE_PER_CELL],
        "mined": {"total": sum(mined.values()), "top": top(mined, 7)},
        "placed": sum(placed(player) for player in everyone),
        "travel": {mode: round(sum(travel(player)[mode] for player in everyone)) for mode in TRAVEL},
        "fights": {"mobs": custom["mob_kills"], "players": custom["player_kills"], "deaths": custom["deaths"],
                   "top": top(killed, 4), "killers": top(add("killed_by"), 4)},
        "talk": {channel: sum(row[channel] for row in said) for channel in CHANNELS},
        "craft": {"alloys": craft["alloys_crafted"], "items": craft["items_crafted"],
                  "strikes": sum(n for key, n in craft.items() if key.startswith("hits_"))},
        "money": {key: round(sum((player.get("money") or {}).get(key, 0) for player in everyone) / 100)
                  for key in ("earned", "spent")},
        "fish": custom["fish_caught"],
        "characters": sum(player.get("characters", 0) for player in everyone),
        "nations": {"founded": len(history["nations"]), "standing": counts[-1] if counts else 0, "peak": peak,
                    "peak_day": history["days"][counts.index(peak)] if counts else None, "counts": counts,
                    "largest": {k: largest[k] for k in ("name", "rgb", "peak", "peak_day")} if largest else None},
    }


def build(export: dict, history: dict, opened: str, through: str, exclude: frozenset[str] = frozenset(),
          places: dict[str, int] | None = None) -> dict:
    banned = set(export.get("banned") or [])
    known = export.get("lore") or {}
    for player in export["players"].values():
        player["lore"] = [key for key in player.get("lore") or []
                          if key in known and known[key]["category"] not in _NOT_LORE]
    everyone = {uuid: player for uuid, player in export["players"].items() if uuid not in banned and uuid not in exclude}
    ranked = {uuid: player for uuid, player in everyone.items() if active(player) >= MIN_ACTIVE_MINUTES}
    ranks = {name: rank_all({uuid: measure(player) for uuid, player in ranked.items()})
             for name, measure in MEASURES.items()}
    awards = {row[0]: {uuid: total(player, row[3], row[4]) for uuid, player in ranked.items()} for row in AWARDS}
    award_ranks = {key: rank_all(values) for key, values in awards.items()}
    nations = {nation["id"]: nation for nation in history["nations"]}
    first_days = arrivals(list(everyone.values()))
    codex = codex_of(export, list(everyone.values()))
    typical = {name: median([MEASURES[name](player) for player in ranked.values()]) for name in BOARDS}
    typical["earned"] = round(median([(player.get("money") or {}).get("earned", 0) for player in ranked.values()]) / 100)
    return {
        "server": {**server_page(list(everyone.values()), ranked, history, export, codex, opened, through),
                   "faces": len(places or {})},
        "players": {uuid: page(uuid, player, opened, through, ranks, awards, award_ranks, nations,
                               first_days, typical, codex, places or {})
                    for uuid, player in ranked.items()},
    }


def _write(path: str, value) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    handle, temporary = tempfile.mkstemp(dir=os.path.dirname(path), suffix=".tmp")
    with os.fdopen(handle, "w", encoding="utf-8") as out:
        json.dump(value, out, separators=(",", ":"), ensure_ascii=False)
    os.chmod(temporary, 0o644)
    os.replace(temporary, path)


def save(folder: str, edition: dict, pages: dict, world_map: dict, picture: bytes) -> None:
    """Replace an edition's pages, dropping players it no longer has. Keeps its released state."""
    players = os.path.join(folder, "players")
    for uuid, value in pages["players"].items():
        _write(os.path.join(players, f"{uuid}.json"), value)
    for name in os.listdir(players) if os.path.isdir(players) else []:
        if name.endswith(".json") and name[:-5] not in pages["players"]:
            os.remove(os.path.join(players, name))
    _write(os.path.join(folder, "server.json"), pages["server"])
    _write(os.path.join(folder, "map.json"), world_map)
    with open(os.path.join(folder, "faces.png"), "wb") as out:
        out.write(picture)
    current = os.path.join(folder, "edition.json")
    if os.path.isfile(current):
        with open(current, encoding="utf-8") as handle:
            edition["released"] = bool(json.load(handle).get("released"))
    _write(current, edition)


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--export", required=True)
    parser.add_argument("--map", default="main")
    parser.add_argument("--edition", required=True)
    parser.add_argument("--title", required=True)
    parser.add_argument("--opened", required=True)
    parser.add_argument("--through", required=True)
    parser.add_argument("--money-from", help="First day in the denar ledger, when it is after --opened")
    parser.add_argument("--faces", required=True, help="Folder that keeps the players' skin faces; missing ones are fetched")
    parser.add_argument("--exclude", help="File of player UUIDs to leave out, one per line (alts, staff characters)")
    args = parser.parse_args(argv)
    dirs.validate_map(args.map)
    if not re.fullmatch(r"[a-z0-9-]{1,64}", args.edition):
        parser.error("--edition may use only a-z, 0-9 and -")
    with open(args.export, encoding="utf-8") as handle:
        export = json.load(handle)
    exclude = frozenset()
    if args.exclude:
        with open(args.exclude, encoding="utf-8") as handle:
            exclude = frozenset(line.split("#")[0].strip().lower() for line in handle) - {""}
    history = realm(read_chronicle(args.map, args.opened, args.through))
    banned = set(export.get("banned") or [])
    shown = [uuid for uuid in export["players"] if uuid not in banned and uuid not in exclude]
    faces.fetch(shown, args.faces)
    picture, places = faces.atlas(shown, args.faces, args.edition)
    pages = build(export, history, args.opened, args.through, exclude, places)
    days = (date.fromisoformat(args.through) - date.fromisoformat(args.opened)).days + 1
    edition = {"id": args.edition, "title": args.title, "opened": args.opened, "through": args.through, "days": days,
               "built_at": export["exported_at"], "cell": export["cell"], "places_from": export.get("places_from"), "money_from": args.money_from,
               "released": False}
    world_map = {"grid": grid_runs(args.map), **history}
    save(os.path.join(dirs.OUTPUT_DIR, args.map, "wrapped", args.edition), edition, pages, world_map, picture)
    print(f"{args.edition}: {len(pages['players'])} player pages, {len(history['nations'])} nations, {days} days")


if __name__ == "__main__":
    main()
