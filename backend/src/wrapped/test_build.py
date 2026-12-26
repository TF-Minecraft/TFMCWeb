"""Ranks, archetypes, the nation history and what the server page may show."""
import gzip
import json
import struct

import numpy as np
import pytest
from PIL import Image

from src.scripts.util import dirs
from src.wrapped import build, faces, store

DAYS = ("2026-09-19", "2026-09-20", "2026-09-21")


def uid(n):
    return f"{n:08d}-0000-4000-8000-000000000000"


def player(name="Ann", active=600, custom=None, mined=None, used=None, tfmc=None, money=None, nations=(), cells=(), days=None):
    return {
        "name": name, "characters": 1, "nations": list(nations), "money": money, "tfmc": tfmc or {},
        "stats": {"custom": custom or {}, "mined": mined or {}, "used": used or {}},
        "movement": {"minutes": active + 30, "active": active, "sessions": 2, "longest": 90,
                     "days": days or {DAYS[0]: active}, "hours": [active] + [0] * 23, "cells": [list(c) for c in cells]},
    }


def history():
    return build.realm([
        (DAYS[0], {}),
        (DAYS[1], {"A": {"name": "Ash", "rgb": "1,2,3", "provinces": [1, 2]}, "B": {"name": "Bay", "rgb": "4,5,6", "provinces": [3]}}),
        (DAYS[2], {"A": {"name": "Ashfall", "rgb": "1,2,3", "provinces": [2, 3]}}),
    ])


def made(players, banned=(), exclude=frozenset()):
    export = {"players": players, "banned": list(banned)}
    return build.build(export, history(), DAYS[0], DAYS[-1], exclude)


def test_ranks_share_ties_and_skip_zero():
    assert build.rank_all({"a": 5, "b": 9, "c": 5, "d": 0}) == {
        "a": {"rank": 2, "of": 4}, "b": {"rank": 1, "of": 4}, "c": {"rank": 2, "of": 4}}


def test_banned_excluded_and_brief_players_take_no_place():
    pages = made({uid(1): player(mined={"stone": 5}), uid(2): player(mined={"stone": 50}),
                  uid(3): player(mined={"stone": 500}), uid(4): player(active=20, mined={"stone": 5000})},
                 banned=[uid(2)], exclude=frozenset({uid(3)}))
    assert set(pages["players"]) == {uid(1)}
    assert pages["players"][uid(1)]["ranks"]["mined"] == {"rank": 1, "of": 1}
    # The short visit still counts towards the server's own totals.
    assert pages["server"]["players"] == 2 and pages["server"]["mined"]["total"] == 5005


def test_archetype_is_what_a_player_ranks_best_at():
    pages = made({uid(1): player(mined={"stone": 900}, custom={"fish_caught": 3}),
                  uid(2): player(mined={"stone": 90}, custom={"fish_caught": 30}),
                  uid(3): player(active=120, mined={"stone": 9000})})
    kinds = {key: page["archetype"]["id"] for key, page in pages["players"].items()}
    assert kinds == {uid(1): "miner", uid(2): "fisher", uid(3): "newcomer"}
    assert made({uid(1): player()})["players"][uid(1)]["archetype"]["title"]


def test_arrivals_count_who_came_later():
    pages = made({uid(1): player(days={DAYS[0]: 600}), uid(2): player(days={DAYS[1]: 600, DAYS[2]: 5}),
                  uid(3): player(active=10, days={DAYS[2]: 10})})
    assert pages["players"][uid(1)]["arrived"] == {"day": DAYS[0], "before": 2, "of": 3}
    assert pages["players"][uid(2)]["arrived"]["before"] == 1
    assert pages["server"]["arrivals"] == [1, 2, 3]
    assert pages["players"][uid(1)]["typical"]["active"] == 600


def test_season_extras_rank_and_stay_private():
    codex = {"mythril": {"category": "research", "name": "Mythril"}, "hasa": {"category": "poi", "name": "Hasa"},
             "gone": {"category": "poi", "name": "Gone"}, "gg": {"category": "achievements", "name": "GG"}}
    ann, bob = player("Ann"), player("Bob")
    ann.update(voyages={"Windrider": 9, "Simple Locomotive": 2}, lore=["gg", "hasa", "mythril"], alloys=["Shitter"],
               people={"met": 4, "races": {"elf": 2, "": 1}, "classes": {"mage": 2}, "lost": 1})
    bob.update(lore=["gg", "hasa"])
    export = {"players": {uid(1): ann, uid(2): bob}, "lore": codex,
              "alloys": {"tried": 9, "scrap": 6, "names": [{"name": name, "look": 1} for name in ("Shitter", "Starsteel", "_")]}}
    pages = build.build(export, history(), DAYS[0], DAYS[-1])
    page, server = pages["players"][uid(1)], pages["server"]
    assert page["voyages"] == {"total": 11, "top": [{"id": "windrider", "label": "Windrider", "count": 9},
                                                    {"id": "simple_locomotive", "label": "Simple Locomotive", "count": 2}]}
    assert page["lore"] == {"found": 2, "of": 3, "rarest": [{"name": "Mythril", "by": 1}, {"name": "Hasa", "by": 2}]}
    assert page["ranks"]["met"] == {"rank": 1, "of": 2} and page["alloys"] == ["Shitter"]
    assert server["alloys"] == {"tried": 9, "scrap": 6, "named": 3, "names": [{"name": "Starsteel", "look": 1}]}
    assert server["lore"] == {"found": 3, "entries": 3, "rare": 1, "hidden": 1}
    assert server["classes"] == [{"id": "mage", "count": 2}]
    assert (server["races"], server["lost"], server["voyages"]["captains"]) == ([{"id": "elf", "count": 2}], 1, 1)
    assert not {"lore", "people", "pets", "alloys", "money", "cast"} & set(store.public(page))
    assert "met" in page["ranks"] and not {"lore", "met", "earned"} & set(store.public(page)["ranks"])


def test_faces_never_say_who_was_met():
    many = [f"p{i}" for i in range(12)]
    places = {uuid: 11 - i for i, uuid in enumerate(many)}
    folk = {"met": 20, "met_with": many, "lost": 0}
    assert faces.met(folk, places) == {"met": 20, "lost": 0, "faces": list(range(12))}
    assert faces.met({**folk, "met_with": many[:3]}, places)["faces"] == []
    assert faces.met(None, places) is None


def test_every_award_and_archetype_is_complete():
    assert len({row[0] for row in build.AWARDS}) == len(build.AWARDS)
    for kind, (measure, title, lines) in build.ARCHETYPES.items():
        assert title and lines and (measure in build.MEASURES or kind == "newcomer")


def test_distances_show_in_kilometres_and_tools_are_not_placed():
    page = made({uid(1): player(custom={"walk_one_cm": 1_250_000, "horse_one_cm": 200_000},
                                used={"iron_pickaxe": 999, "stone_bricks": 7, "bread": 4, "wheat_seeds": 5})})["players"][uid(1)]
    assert page["travel"]["foot"] == 12.5 and page["travel"]["horse"] == 2.0
    assert page["placed"] == 7
    walk = next(row for row in page["shelf"] if row["id"] == "walk")
    assert (walk["value"], walk["unit"], walk["rank"]) == (12.5, "km", 1)


def test_realm_history_records_changes_and_fallen_nations():
    realm = history()
    assert realm["changes"] == [[], [[1, 0], [2, 0], [3, 1]], [[1, -1], [3, 0]]]
    ash, bay = realm["nations"]
    assert (ash["name"], ash["standing"], ash["first"], ash["peak_day"]) == ("Ashfall", True, DAYS[1], DAYS[1])
    assert (bay["standing"], bay["last"], bay["size"], bay["peak"]) == (False, DAYS[1], 0, 1)
    pages = made({uid(1): player(nations=["A", "gone"])})
    assert [nation["id"] for nation in pages["players"][uid(1)]["nations"]] == ["A"]
    assert pages["server"]["nations"]["counts"] == [0, 2, 1]


def test_server_page_names_nobody_and_hides_quiet_places():
    crowd = {uid(n): player(name=f"Player{n}", cells=[(1, 1, 5)] + ([(9, 9, 50)] if n < 4 else [])) for n in range(5)}
    server = made(crowd)["server"]
    assert server["cells"] == [[1, 1, 25]]
    assert "Player" not in json.dumps(server)


def test_public_page_keeps_private_things_out():
    page = made({uid(1): player(money={"earned": 100, "spent": 0, "sold": 0}, nations=["A"], cells=[(1, 1, 5)])})["players"][uid(1)]
    public = store.public(page)
    for private in ("uuid", "cells", "hours", "calendar", "busiest", "money", "nations", "characters", "arrived"):
        assert private in page and private not in public
    assert "longest" not in public["time"]


@pytest.fixture
def folders(tmp_path, monkeypatch):
    monkeypatch.setattr(dirs, "OUTPUT_DIR", str(tmp_path / "output"))
    monkeypatch.setattr(dirs, "DEFINES_DIR", str(tmp_path / "defines"))
    (tmp_path / "defines" / "main").mkdir(parents=True)
    ids = np.zeros((8, 8), dtype="<u2")
    ids[:, 4:] = 7
    with gzip.open(tmp_path / "defines" / "main" / "province_id_grid_q4.bin.gz", "wb") as out:
        out.write(struct.pack("<ii", 8, 8) + ids.tobytes())
    for day in DAYS:
        folder = tmp_path / "output" / "main" / "chronicle" / day
        folder.mkdir(parents=True)
        with gzip.open(folder / "nation.json.gz", "wt") as out:
            json.dump({"A": {"name": "§x§a§3§a§1§8§4Ash", "rgb": "1,2,3", "provinces": "[1, 2]"}}, out)
    return tmp_path


def test_water_is_no_mans_land(folders):
    (folders / "defines" / "main" / "provinces.txt").write_text("6 = 1,2,3;plains;5\n7 = 4,5,6;sea;0\n8 = 7,8,9;Water;0\n")
    assert build.water("main") == {7, 8}
    assert set(build.grid_runs("main")["runs"][::2]) == {0}


def test_command_writes_an_unreleased_edition_and_rebuilds_keep_its_state(folders):
    export = folders / "export.json"
    args = ["--export", str(export), "--edition", "season-5", "--title", "T", "--opened", DAYS[0], "--through", DAYS[-1],
            "--faces", str(folders / "faces")]
    (folders / "faces").mkdir()
    for uuid in (uid(1), uid(2)):
        Image.new("RGB", (64, 64), "#804020").save(folders / "faces" / f"{uuid}.png")
    export.write_text(json.dumps({"exported_at": 1, "cell": 128, "banned": [], "players": {uid(1): player(), uid(2): player()}}))
    build.main(args)
    edition = store.latest()
    assert (edition["id"], edition["released"], edition["days"]) == ("season-5", False, 3)
    world_map = json.loads((folders / "output/main/wrapped/season-5/map.json").read_text())
    assert world_map["nations"][0]["name"] == "Ash"
    runs = world_map["grid"]["runs"]
    assert sum(runs[1::2]) == 64 and set(runs[::2]) == {0, 7}

    with Image.open(store.edition_file("season-5", "faces.png")) as sheet:
        assert sheet.size == (160, 8) and sheet.getpixel((9, 1)) == (128, 64, 32)

    store.set_released("season-5", True)
    export.write_text(json.dumps({"exported_at": 2, "cell": 128, "banned": [uid(2)], "players": {uid(1): player(), uid(2): player()}}))
    build.main(args)
    assert store.latest()["released"] is True
    assert store.player("season-5", uid(1)) and store.player("season-5", uid(2)) is None
    assert store.player("season-5", "../edition") is None
