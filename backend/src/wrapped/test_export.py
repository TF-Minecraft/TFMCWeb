"""The exporter: idle time, sessions, money and nations, from small copies of the server's files."""
import json
import sqlite3

from src.wrapped import export

OPENED = 1789776000  # 2026-09-19 00:00 UTC
PLAYER, OTHER = "11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222"
CHARACTER = "33333333-3333-4333-8333-333333333333"


def coreprotect(path, rows):
    conn = sqlite3.connect(path)
    conn.executescript(
        "CREATE TABLE co_world (id INTEGER, world TEXT); CREATE TABLE co_user (id INTEGER PRIMARY KEY, time INTEGER, user TEXT, uuid TEXT);"
        "CREATE TABLE co_session (time INTEGER, user INTEGER, wid INTEGER, x INTEGER, y INTEGER, z INTEGER, action INTEGER);"
        "INSERT INTO co_world VALUES (1, 'TFMC_Map'), (2, 'lobby');")
    conn.executemany("INSERT INTO co_user VALUES (?, 0, 'name', ?)", [(1, PLAYER), (2, OTHER), (3, None)])
    conn.executemany("INSERT INTO co_session VALUES (?, ?, ?, ?, 64, ?, ?)", rows)
    conn.commit()
    conn.close()
    return str(path)


def ledger(path):
    conn = sqlite3.connect(path)
    conn.executescript("CREATE TABLE operations (op_id TEXT, status TEXT, reason TEXT); CREATE TABLE legs (op_id TEXT, account TEXT, cents INTEGER);")
    entries = [
        # Withdrawn before, or put back by command: not earned again.
        ("coin:w", "APPLIED", "earn", [(f"char:{CHARACTER}:pouch", 57600), ("guildtax:g", 6400), ("server:mint", -64000)]),
        ("topouch:1", "APPLIED", "earn", [(f"char:{CHARACTER}:pouch", 9000), ("server:mint", -9000)]),
        # Dropped by the game.
        ("coin:d", "APPLIED", "earn", [(f"char:{CHARACTER}:pouch", 43), ("server:mint", -43)]),
        ("coin:e", "APPLIED", "earn", [(f"char:{CHARACTER}:pouch", 257), ("server:mint", -257)]),
        ("a", "APPLIED", "earn", [(f"char:{CHARACTER}:pouch", 500), ("server:mint", -500)]),
        ("b", "REFUSED", "earn", [(f"char:{CHARACTER}:pouch", 9000)]),
        ("c", "APPLIED", "shop:buy", [(f"char:{CHARACTER}:pouch", -100), ("char:stranger:bank", 90), ("guildtax:x", 10)]),
        ("d", "APPLIED", "shop:buy", [(f"char:{CHARACTER}:bank", 270), ("char:stranger:pouch", -300)]),
        ("e", "APPLIED", "deposit", [(f"char:{CHARACTER}:bank", 400), (f"char:{CHARACTER}:pouch", -400)]),
    ]
    for op, status, reason, legs in entries:
        conn.execute("INSERT INTO operations VALUES (?, ?, ?)", (op, status, reason))
        conn.executemany("INSERT INTO legs VALUES (?, ?, ?)", [(op, *leg) for leg in legs])
    conn.commit()
    conn.close()
    return str(path)


def test_movement_leaves_out_idle_time_and_splits_sessions(tmp_path):
    walking = [(OPENED + 60 * n, 1, 1, 200 * n, 10, export.PING) for n in range(3)]
    # Standing still: the first pings count, then the player is idle.
    still = [(OPENED + 60 * (3 + n), 1, 1, 400, 10, export.PING) for n in range(10)]
    later = [(OPENED + 90_000, 1, 2, 5, 5, export.PING)]
    ignored = [(OPENED - 60, 1, 1, 0, 0, export.PING), (OPENED, 1, 1, 0, 0, 1), (OPENED, 3, 1, 0, 0, export.PING)]
    path = coreprotect(tmp_path / "database.db", walking + still + later + ignored)

    moved, pings_from = export.movement(path, "TFMC_Map", OPENED, pause=0)

    assert pings_from == OPENED

    assert set(moved) == {PLAYER}
    person = moved[PLAYER]
    assert person["minutes"] == 14
    assert person["active"] == 3 + export.IDLE_PINGS - 1 + 1
    assert (person["sessions"], person["longest"]) == (2, 13)
    assert person["days"] == {"2026-09-19": 7, "2026-09-20": 1}
    assert person["hours"][0] == 7 and person["hours"][1] == 1
    # The lobby minute has no square on the map.
    assert person["cells"] == [[0, 0, 1], [1, 0, 1], [3, 0, 5]]


def test_nothing_after_the_last_day_is_counted(tmp_path):
    path = coreprotect(tmp_path / "database.db", [(OPENED + 60 * n, 1, 1, 200 * n, 10, export.PING) for n in range(5)])
    moved, _ = export.movement(path, "TFMC_Map", OPENED, pause=0, until=OPENED + 120)
    assert moved[PLAYER]["minutes"] == 2


def test_logins_stand_in_for_pings_until_those_begin(tmp_path):
    hour = 3600
    path = coreprotect(tmp_path / "database.db", [
        (OPENED + hour, 1, 1, 0, 0, export.LOGIN), (OPENED + 2 * hour, 1, 1, 0, 0, export.LOGOUT),
        # A crash: this login has no logout, so only the next one counts.
        (OPENED + 5 * hour, 1, 1, 0, 0, export.LOGIN), (OPENED + 30 * hour, 1, 1, 0, 0, export.LOGIN),
        (OPENED + 30 * hour + 600, 1, 1, 0, 0, export.LOGOUT), (OPENED + 31 * hour, 1, 1, 0, 0, export.LOGOUT),
        (OPENED + 48 * hour, 1, 1, 7, 7, export.PING), (OPENED + 49 * hour, 1, 1, 7, 7, export.LOGIN),
        (OPENED + 50 * hour, 1, 1, 7, 7, export.LOGOUT)])
    moved, pings_from = export.movement(path, "TFMC_Map", OPENED, pause=0)
    person = moved[PLAYER]
    assert pings_from == OPENED + 48 * hour
    assert person["days"] == {"2026-09-19": 60, "2026-09-20": 10, "2026-09-21": 1}
    assert (person["sessions"], person["longest"], person["cells"]) == (3, 60, [[0, 0, 1]])


def test_a_locked_slice_is_retried_smaller(tmp_path, monkeypatch):
    path = coreprotect(tmp_path / "database.db", [(OPENED + n, 1, 1, n, n, export.PING) for n in range(300)])
    real, calls = export.query, []

    def flaky(where, statement, params=(), seconds=1):
        calls.append(params)
        if len(calls) == 1:
            raise sqlite3.OperationalError("database is locked")
        return real(where, statement, params, seconds)

    monkeypatch.setattr(export, "query", flaky)
    monkeypatch.setattr(export.time, "sleep", lambda _seconds: None)
    rows = [row for part in export.slices(path, 300, pause=0) for row in part]
    assert len(rows) == 300
    assert calls[1][1] - calls[1][0] == export.SLICE_ROWS // 2


def test_money_counts_applied_earnings_and_shop_sales(tmp_path):
    out = export.money(ledger(tmp_path / "ledger.db"), {CHARACTER: PLAYER})
    assert out == {PLAYER: {"earned": 800, "spent": 100, "sold": 270}}


def test_nations_follow_characters_to_their_player(tmp_path):
    (tmp_path / "Psyche.json").write_text(json.dumps(
        {"id": "Psyche", "leader": "nobody", "guilds": [{"leader": "x", "members": [CHARACTER]}]}))
    (tmp_path / "Empty.json").write_text(json.dumps({"id": "Empty", "guilds": None}))
    assert export.nations(str(tmp_path), {CHARACTER: PLAYER}) == {PLAYER: ["Psyche"]}


def test_voyages_belong_to_the_player_who_took_the_helm(tmp_path):
    (tmp_path / "older").mkdir()
    (tmp_path / "older" / "log_01.txt").write_text(
        "[Fri Sep 18 10:00:00 UTC 2026] Ann entered captain seat of Windrider at 1.0x, 2.0z\n"
        "[Sat Sep 19 10:00:00 UTC 2026] Ann entered captain seat of \u00a7l\u00a7eWindrider at 1.0x, 2.0z\n", encoding="utf-8")
    (tmp_path / "log.txt").write_text(
        "[Sun Sep 20 10:00:00 UTC 2026] ann entered captain seat of Simple Locomotive at -1.0x, 2.0z\n"
        "[Sun Sep 20 10:00:00 UTC 2026] Stranger entered captain seat of Scout at 1.0x, 2.0z\n", encoding="utf-8")
    assert export.voyages(str(tmp_path), OPENED, {PLAYER: "Ann"}) == {PLAYER: {"Windrider": 1, "Simple Locomotive": 1}}


def test_lore_is_gathered_over_a_players_characters(tmp_path):
    names, found = tmp_path / "categories", tmp_path / "characters"
    names.mkdir(), found.mkdir()
    (names / "poi.yml").write_text(
        "config:\n  thing:\n    name: \"no\"\n# note\ndiscoveries:\n  hasa:\n    inventory_items:\n      blocked:\n"
        "        name: \"&c???\"\n    name: \"#3c44aa&lOutpost Hasa\"\n    description:\n      - \"x\"\n")
    (found / f"{CHARACTER}.yml").write_text("categories:\n  poi:\n    discoveries:\n    - hasa;31/10/2026;0\n")
    (found / "stranger.yml").write_text("    - other;31/10/2026;0\n")
    assert export.lore_names(str(names)) == {"hasa": {"category": "poi", "name": "Outpost Hasa"}}
    assert export.lore(str(found), {CHARACTER: PLAYER}) == {PLAYER: ["hasa"]}


def test_people_met_are_counted_once_and_never_named(tmp_path):
    folder = tmp_path / PLAYER
    folder.mkdir()
    for name, met, status in (("a", {"x": 1, "y": 2}, "ALIVE"), ("b", {"y": 3}, "DEAD")):
        (folder / f"{name}.json").write_text(json.dumps(
            {"name": "Secret Name", "conversation-last-at": met, "race": "elf", "class": "MAGE", "status": status}))
    owners = {"a": PLAYER, "b": PLAYER, "x": "other"}
    assert export.people(str(tmp_path), owners) == {PLAYER: {"met": 2, "met_with": ["other"], "races": {"elf": 2}, "classes": {"mage": 2}, "lost": 1}}


def test_alloys_and_who_forged_them(tmp_path):
    for folder in ("alloys", "forged-alloys", "alloy-recipes/bronze"):
        (tmp_path / folder).mkdir(parents=True)
    (tmp_path / "alloys" / "starsteel.json").write_text('{"name": "Starsteel", "model": 8.0, "colour scheme": "mixed"}')
    (tmp_path / "alloys" / "wispwood.json").write_text('{"name": "Wispwood", "model": 23.0, "colour scheme": "wood"}')
    (tmp_path / "forged-alloys" / f"{PLAYER}.json").write_text('["starsteel", "deleted"]')
    (tmp_path / "alloy-recipes" / "bronze" / "a.idx").write_text("combo=a\nresult=scrap\n")
    (tmp_path / "alloy-recipes" / "bronze" / "b.idx").write_text("combo=b\nresult=starsteel\n")
    steel, wood = {"name": "Starsteel", "look": 2}, {"name": "Wispwood", "look": 48}
    assert export.alloys(str(tmp_path)) == {"tried": 2, "scrap": 1, "names": [steel, wood], "forged": {PLAYER: [steel]}}


def test_a_players_own_cast_is_listed_by_time_played(tmp_path):
    traits = tmp_path / "personality.yml"
    traits.write_text('brave:\n    name: "#87d65cBrave"\n    description:\n        - "x"\ncraven:\n    name: "#d65c5cCraven"\n')
    folder = tmp_path / "characters" / PLAYER
    folder.mkdir(parents=True)
    (folder / "a.json").write_text(json.dumps({"name": "Ann", "race": "ELF", "class": "MAGE", "traits": ["con1"]}))
    (folder / "b.json").write_text(json.dumps(
        {"name": "Bryn", "race": "human", "class": "ARCANE_ARCHER", "traits": ["brave", "str1", "craven"], "status": "DEAD",
         "online-playtime-seconds": 7200.0, "conversation-last-at": {"x": 1}, "created-at": OPENED,
         "died-at-ms": (OPENED + 86400) * 1000}))
    first, second = export.cast(str(tmp_path / "characters"), export.trait_names(str(traits)))[PLAYER]
    assert first == {"name": "Bryn", "race": "human", "class": "arcane_archer", "minutes": 120, "met": 1,
                     "traits": ["Brave", "Craven"], "created": "2026-09-19", "dead": True, "died": "2026-09-20"}
    assert (second["name"], second["created"], second["died"], second["traits"]) == ("Ann", None, None, [])
