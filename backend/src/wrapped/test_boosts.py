"""Counting XP boosts: whose hour it was, what the blocks were worth and who earned from it."""
import gzip
import sqlite3

import pytest

from src.wrapped import boosts

ANN, BOB, CAT = (f"{n}{n}{n}{n}{n}{n}{n}{n}-1111-4111-8111-111111111111" for n in "123")
HOUR = 3600


def log(folder, name, *lines):
    with gzip.open(folder / name, "wt", encoding="utf-8") as handle:
        handle.write("\n".join(lines))


def test_logs_give_the_boosts_and_the_starts_within_the_season(tmp_path):
    thanks = "[{}] [Server thread/INFO]: Thank you, {}, for supporting TFMC!"
    log(tmp_path, "2026-09-18-1.log.gz", thanks.format("10:00:00", "Early"))
    log(tmp_path, "2026-10-02-1.log.gz", "[06:10:00] [ServerMain/INFO]: Starting minecraft server version 1.21.10",
        thanks.format("10:00:00", "Ann"),
        # Said by a player, not by the server.
        "[10:01:00] [Server thread/INFO]: [RPCharacters] Bob in ooc: Thank you, Ann, for supporting TFMC!")
    found, starts = boosts.read_logs(str(tmp_path), "2026-09-19", "2026-12-27")
    assert [who for _, who in found] == ["Ann"]
    assert found[0][0] - starts[0] == 3 * HOUR + 50 * 60


def test_boosts_queue_up_and_a_restart_ends_them():
    shown = boosts.windows([(0, "Ann"), (600, "Bob"), (700, "Cat"), (9 * HOUR, "Ann")], [2 * HOUR + 60])
    assert shown == [(0, HOUR, "Ann"), (HOUR, 2 * HOUR, "Bob"), (2 * HOUR, 2 * HOUR + 60, "Cat"), (9 * HOUR, 10 * HOUR, "Ann")]
    assert [len(run) for run in boosts.runs(shown)] == [3, 1]


def test_a_boost_still_waiting_when_the_server_restarts_gives_nothing():
    shown = boosts.windows([(0, "Ann"), (60, "Bob"), (2000, "Cat")], [1800])
    assert shown[:2] == [(0, 1800, "Ann"), (1800, 1800, "Bob")]
    # The next one after the restart has the server to itself.
    assert shown[2] == (2000, 2000 + HOUR, "Cat")
    assert [[who for _, _, who in run] for run in boosts.runs(shown)] == [["Ann"], ["Cat"]]


def test_block_xp_takes_the_middle_and_leaves_out_plain_stone(tmp_path):
    (tmp_path / "crafter.yml").write_text(
        "exp-sources:\n  - 'smeltitem{type=STONE;amount=5-10}'\n  - 'mineblock{type=STONE;amount=0.02}'\n"
        "  - 'mineblock{type=IRON_ORE;amount=4-8}'\n#  - 'mineblock{type=DIRT;amount=9}'\n")
    assert boosts.block_xp(str(tmp_path)) == {"minecraft:iron_ore": 6}


@pytest.fixture
def database(tmp_path):
    path = tmp_path / "database.db"
    conn = sqlite3.connect(path)
    conn.executescript(
        "CREATE TABLE co_material_map (id INTEGER, material TEXT); CREATE TABLE co_user (id INTEGER, user TEXT, uuid TEXT);"
        "CREATE TABLE co_username_log (id INTEGER, time INTEGER, uuid TEXT, user TEXT);"
        "CREATE TABLE co_block (time INTEGER, user INTEGER, type INTEGER, action INTEGER);"
        "INSERT INTO co_material_map VALUES (1, 'minecraft:iron_ore'), (2, 'minecraft:dirt');")
    conn.executemany("INSERT INTO co_user VALUES (?, ?, ?)", [(1, "Ann", ANN), (2, "Bob", BOB), (3, "Cat", CAT), (4, "#tnt", None)])
    conn.execute("INSERT INTO co_username_log VALUES (1, 0, ?, 'OldAnn')", (ANN,))
    conn.executemany("INSERT INTO co_block VALUES (?, ?, ?, ?)", [
        (10, 1, 1, 0), (20, 2, 1, 0), (30, 2, 1, 0),
        # Placed, worth nothing, nobody's, and after the boost.
        (40, 3, 1, 1), (50, 3, 2, 0), (60, 4, 1, 0), (3 * HOUR, 3, 1, 0),
        # In Bob's hour, straight after.
        (HOUR, 3, 1, 0)])
    conn.commit()
    conn.close()
    return str(path)


def test_each_hour_is_counted_for_the_one_who_gave_it(database):
    shown = [(0, HOUR, "OldAnn"), (HOUR, 2 * HOUR, "Bob")]
    assert boosts.count(database, shown, {"minecraft:iron_ore": 6}, pause=0) == {
        # Ann's own ore was boosted too, but she is not one of the people she helped.
        ANN: {"boosts": 1, "minutes": 60, "xp": 18, "people": 1},
        BOB: {"boosts": 1, "minutes": 60, "xp": 6, "people": 1}}


def test_a_busy_database_is_tried_again(database, monkeypatch):
    real, calls = sqlite3.connect, []

    def flaky(*args, **kwargs):
        calls.append(args)
        if len(calls) < 3:
            raise_on = real(":memory:")
            raise_on.close()
            conn = real(":memory:")
            conn.execute("CREATE TABLE other (x)")
            return conn
        return real(*args, **kwargs)

    monkeypatch.setattr(boosts.sqlite3, "connect", flaky)
    assert boosts.query(database, "SELECT count(*) FROM co_block", pause=0) == [(8,)]
    assert len(calls) == 3
