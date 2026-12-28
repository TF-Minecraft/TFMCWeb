"""The extra part of a supporter's page: what they added to the game and what their XP boosts gave everybody.

    python -m src.wrapped.supporters draft --edition season-5-first-100-days > supporters.csv
    python -m src.wrapped.supporters build --edition season-5-first-100-days --list supporters.csv --boosts boosts.json

`draft` lists everyone our records say held a rank. Records begin on 3 October
2026 and miss some, so somebody checks the list and adds to it. `build` writes
output/<map>/wrapped/<edition>/supporters/<uuid>.json, beside the pages build.py
makes and untouched by a rebuild of those. boosts.json comes from boosts.py.

An item's art is kept inside its file, small as it is, so it is shown only where
the page itself may be.
"""
from __future__ import annotations

import argparse
import base64
import collections
import csv
import io
import json
import os
import re
import sys
from datetime import date, timedelta

from PIL import Image

from src import database
from src.skins.db import DATA_DIR, DRINKS_DIR
from src.wrapped import store
from src.wrapped.build import _write, plain

FLAT = {"handheld", "large_handheld", "bow", "large_bow", "crossbow"}
PIECES = ("helmet", "chestplate", "leggings", "boots")


# --------------------
# Who
# --------------------
def recorded(conn) -> dict[str, tuple[str, str]]:
    """Player UUID -> (the best rank on record, where from)."""
    found: dict[str, set[str]] = collections.defaultdict(set)
    for row in conn.execute("SELECT subject, tiers FROM patreon_applied WHERE target = 'luckperms' AND ever_granted"):
        found[row["subject"].lower()].update(row["tiers"] or [])
    for row in conn.execute("SELECT subject, add_tier, remove_tiers FROM patreon_changes "
                            "WHERE target = 'luckperms' AND acked_at IS NOT NULL"):
        found[row["subject"].lower()].update([row["add_tier"], *(row["remove_tiers"] or [])])
    out = {uuid: (best, "patreon") for uuid, tiers in found.items() if (best := store.best(tiers))}
    for uuid in [row["uuid"].lower() for row in conn.execute("SELECT DISTINCT uuid FROM lp_user_nodes WHERE key = ANY(%s)",
                                                             ([f"group.{rank}" for rank in store.RANKS],))]:
        now = store.rank_now(uuid, conn)
        if now and (uuid not in out or store.RANKS.index(now) > store.RANKS.index(out[uuid][0])):
            out[uuid] = (now, "in game")
    return out


def draft(edition: str, boosts: dict) -> list[tuple[str, str, str, str]]:
    """(name, UUID, rank, where from) for everybody with a page."""
    with database.connect() as conn:
        found = recorded(conn)
    for uuid in boosts:
        # Only Ascended and Legacy can give one.
        found.setdefault(uuid, ("ascended", "gave a boost, no rank on record: please check"))
    names = {row["uuid"]: row["name"] for row in store.players(edition)}
    return sorted(((names[uuid], uuid, *row) for uuid, row in found.items() if uuid in names), key=lambda row: row[0].lower())


def read_list(text: str, names: dict[str, str]) -> tuple[dict[str, str], dict[str, str], list[str]]:
    """(UUID -> rank, UUID -> Patreon user id, lines nobody could be found for).

    Columns: `player`, a name or UUID, or `uuid`; `rank`; and `patreon`, only for a member whose accounts are not linked."""
    by_name = {name.lower(): uuid for uuid, name in names.items()}
    ranks, patreon, unknown = {}, {}, []
    for row in csv.DictReader(io.StringIO(text)):
        fields = {(key or "").strip().lower(): (value or "").strip() for key, value in row.items() if isinstance(value, str)}
        who, rank = fields.get("uuid") or fields.get("player", ""), fields.get("rank", "").lower()
        uuid = who.lower() if who.lower() in names else by_name.get(who.lower())
        if uuid is None or rank not in store.RANKS:
            unknown.append(f"{who} {rank}".strip())
        elif uuid not in ranks or store.RANKS.index(rank) > store.RANKS.index(ranks[uuid]):
            ranks[uuid] = rank
        if uuid and fields.get("patreon"):
            patreon[uuid] = fields["patreon"]
    return ranks, patreon, unknown


# --------------------
# What they made
# --------------------
def picture(path: str) -> str:
    """A texture as a data URL; an animated one as its first frame."""
    with Image.open(path) as image:
        frame = image.convert("RGBA")
    if os.path.isfile(f"{path}.mcmeta"):
        with open(f"{path}.mcmeta", encoding="utf-8") as handle:
            animation = json.load(handle).get("animation") or {}
        width = min(animation.get("width") or frame.width, frame.width)
        frame = frame.crop((0, 0, width, min(animation.get("height") or width, frame.height)))
    out = io.BytesIO()
    frame.save(out, "PNG", optimize=True)
    return "data:image/png;base64," + base64.b64encode(out.getvalue()).decode()


def model(path: str) -> list[dict]:
    """A model's cubes, without what only its editor needs."""
    with open(path, encoding="utf-8") as handle:
        elements = json.load(handle)["elements"]
    return [{key: element[key] for key in ("from", "to", "rotation", "faces") if element.get(key)} for element in elements]


def look(row: dict, folder: str) -> dict | None:
    """How a skin is shown, or None if its files are not what its kind says."""
    kind, stem = row["kind"], os.path.join(folder, row["slug"])
    if kind in FLAT:
        return {"flat": picture(f"{stem}.png")}
    if kind == "book":
        return {"flat": picture(f"{stem}_signed.png")}
    if kind == "armor_set":
        # The best tier that is all flat pictures; some helmets are models.
        for tier in reversed(row["tiers"] or []):
            paths = [os.path.join(folder, f"{tier}_{piece}.png") for piece in PIECES]
            if all(os.path.isfile(path) for path in paths[1:]) and tier not in (row["helmet_3d_tiers"] or []):
                return {"pieces": [picture(path) for path in paths if os.path.isfile(path)]}
        tier = (row["tiers"] or [""])[-1]
        return {"pieces": [picture(os.path.join(folder, f"{tier}_{piece}.png")) for piece in PIECES[1:]]}
    if kind == "vehicle":
        paths = [f"{stem}_{n}.png" for n in range(32)]
        return {"vehicle": row["base_set"], "textures": [picture(path) for path in paths if os.path.isfile(path)]}
    return {"model": model(f"{stem}.json"), "texture": picture(f"{stem}.png")}


def items(conn, opened: str, through: str) -> tuple[dict[str, list[dict]], list[str]]:
    """(Player UUID -> what went live, newest last, skins that could not be read)."""
    out: dict[str, list[dict]] = collections.defaultdict(list)
    failed = []
    until = (date.fromisoformat(through) + timedelta(days=1)).isoformat()
    span = "realm_id = 'main' AND status = 'applied' AND created_at >= %s AND created_at < %s ORDER BY created_at"
    rows = conn.execute("SELECT id, player_uuid, kind, slug, display_name, base_set, tiers, helmet_3d_tiers, dir_path, created_at "
                        f"FROM skin_submissions WHERE NOT staff AND {span}", (opened, until)).fetchall()
    made = []
    for row in rows:
        try:
            made.append((row, "skin", look(row, os.path.join(DATA_DIR, row["dir_path"]))))
        except (OSError, ValueError, KeyError) as err:
            failed.append(f"{row['id']}: {err}")
    for row in conn.execute(f"SELECT id, player_uuid, display_name, recipe, texture_id, created_at FROM drink_submissions WHERE {span}",
                            (opened, until)).fetchall():
        path = os.path.join(DRINKS_DIR, "submissions", row["id"], "texture.png")
        colour = str((row["recipe"] or {}).get("color") or "")
        shown = {"flat": picture(path)} if row["texture_id"] and os.path.isfile(path) else {
            "tint": colour if re.fullmatch(r"#[0-9a-fA-F]{6}", colour) else "#385dc6"}
        made.append((row, "drink", shown))
    for row, kind, shown in sorted(made, key=lambda one: one[0]["created_at"]):
        out[row["player_uuid"].lower()].append(
            {"id": f"{kind}:{row['id']}", "name": plain(row["display_name"]), "kind": kind, "look": shown})
    return dict(out), failed


# --------------------
# Pages
# --------------------
def pages(ranks: dict[str, str], made: dict[str, list[dict]], boosts: dict, patreon: dict[str, str] | None = None) -> dict[str, dict]:
    count = collections.Counter(ranks.values())
    everyone = {rank: count[rank] for rank in reversed(store.RANKS) if count[rank]}
    given = boosts.get("players") or {}
    return {uuid: {"held": rank, "supporters": everyone, "items": made.get(uuid, []),
                   "boosts": {**given[uuid], "from": boosts["from"]} if uuid in given else None,
                   **({"patreon": patreon[uuid]} if uuid in (patreon or {}) else {})}
            for uuid, rank in ranks.items()}


def save(edition: str, shown: dict[str, dict]) -> None:
    """Replace the edition's supporters, dropping those no longer on the list."""
    folder = store.edition_file(edition, "supporters")
    os.makedirs(folder, exist_ok=True)
    for uuid, value in shown.items():
        _write(os.path.join(folder, f"{uuid}.json"), value)
    for name in os.listdir(folder):
        if name.endswith(".json") and name[:-5] not in shown:
            os.remove(os.path.join(folder, name))


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("action", choices=("draft", "build"))
    parser.add_argument("--edition", required=True)
    parser.add_argument("--boosts", help="What boosts.py counted")
    parser.add_argument("--list", help="The checked list of supporters")
    args = parser.parse_args(argv)
    edition = store.edition(args.edition)
    if edition is None:
        parser.error(f"no edition {args.edition!r}")
    boosts = {"from": None, "players": {}}
    if args.boosts:
        with open(args.boosts, encoding="utf-8") as handle:
            boosts = json.load(handle)
    if args.action == "draft":
        out = csv.writer(sys.stdout)
        out.writerow(("player", "uuid", "rank", "from"))
        out.writerows(draft(args.edition, boosts["players"]))
        return
    if not args.list:
        parser.error("build needs --list")
    with open(args.list, encoding="utf-8-sig") as handle:
        ranks, patreon, unknown = read_list(handle.read(), {row["uuid"]: row["name"] for row in store.players(args.edition)})
    with database.connect() as conn:
        made, failed = items(conn, edition["opened"], edition["through"])
    shown = pages(ranks, made, boosts, patreon)
    save(args.edition, shown)
    print(f"{args.edition}: {len(shown)} supporters, {sum(bool(row['items']) for row in shown.values())} with items, "
          f"{sum(bool(row['boosts']) for row in shown.values())} who gave boosts")
    for title, lines in (("No page or no such rank", unknown), ("Items left out", failed)):
        if lines:
            print(f"{title}:", *lines, sep="\n  ")


if __name__ == "__main__":
    main()
