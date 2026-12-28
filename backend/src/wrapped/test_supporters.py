"""A supporter's part of their page: who counts, what they made, and what a shared page may show of it."""
import json
from datetime import datetime, timezone

import pytest
from PIL import Image
from psycopg.types.json import Jsonb

from src import database
from src.scripts.util import dirs
from src.wrapped import store, supporters

ANN, BOB, CAT = (f"{n}{n}{n}{n}{n}{n}{n}{n}-1111-4111-8111-111111111111" for n in "123")
SEASON = "season-5"


def give(uuid, rank, expiry=0, contexts=None):
    with database.connect() as conn:
        conn.execute("INSERT INTO lp_user_nodes (uuid, key, value, contexts, expiry) VALUES (%s, %s, true, %s, %s)",
                     (uuid, f"group.{rank}", Jsonb(contexts or {}), expiry))


@pytest.fixture
def edition(tmp_path, monkeypatch):
    monkeypatch.setattr(dirs, "OUTPUT_DIR", str(tmp_path / "output"))
    monkeypatch.setattr(supporters, "DATA_DIR", tmp_path / "data")
    monkeypatch.setattr(supporters, "DRINKS_DIR", tmp_path / "data" / "drinks")
    folder = tmp_path / "output" / "main" / "wrapped" / SEASON
    (folder / "players").mkdir(parents=True)
    (folder / "edition.json").write_text(json.dumps({"id": SEASON, "opened": "2026-09-19", "through": "2026-12-27"}))
    for uuid, name in ((ANN, "Ann"), (BOB, "Bob"), (CAT, "Cat")):
        (folder / "players" / f"{uuid}.json").write_text(json.dumps({"uuid": uuid, "name": name, "time": {"active": 9}}))
    return folder


def test_the_draft_takes_the_best_rank_on_record(postgres, edition):
    with database.connect() as conn:
        conn.execute("INSERT INTO patreon_applied (target, subject, tiers, ever_granted) VALUES "
                     "('luckperms', %s, '[\"noble\"]', true), ('discord', '99', '[\"ascended\"]', true)", (ANN,))
        # Bob's rank ended: only the change that took it away still names it.
        conn.execute("INSERT INTO patreon_changes (target, subject, add_tier, remove_tiers, generation, created_at, acked_at) "
                     "VALUES ('luckperms', %s, NULL, '[\"gilded\"]', 1, now(), now())", (BOB,))
    give(ANN, "ascended")
    rows = supporters.draft(SEASON, {CAT: {}, "nobody": {}})
    assert [row[:3] for row in rows] == [("Ann", ANN, "ascended"), ("Bob", BOB, "gilded"), ("Cat", CAT, "ascended")]
    assert "please check" in rows[2][3]


def test_the_list_takes_names_or_uuids_and_says_what_it_could_not_read():
    text = f"player,rank,patreon\nann,Noble,\nAnn,ascended,77\nNobody,noble,\n{BOB},gilded,\nCat,royal,\n"
    assert supporters.read_list(text, {ANN: "Ann", BOB: "Bob", CAT: "Cat"}) == (
        {ANN: "ascended", BOB: "gilded"}, {ANN: "77"}, ["Nobody noble", "Cat royal"])


def test_the_rank_in_game_leaves_out_what_ended_or_is_for_another_server(postgres):
    give(ANN, "gilded")
    give(ANN, "ascended", expiry=1)
    give(ANN, "legacy", contexts={"server": ["dev"]})
    with database.connect() as conn:
        assert store.rank_now(ANN, conn) == "gilded"
        assert store.rank_now(BOB, conn) is None


def test_a_member_with_no_linked_account_is_looked_up_on_patreon(postgres, edition):
    supporters.save(SEASON, supporters.pages({ANN: "gilded"}, {}, {"from": None}, {ANN: "77"}))
    page = {"uuid": ANN}
    assert store.with_supporter(SEASON, page)["supporter"]["current"] is False
    with database.connect() as conn:
        conn.execute("INSERT INTO patreon_members (member_id, patreon_user_id, data, last_tier, updated_at) VALUES ('m', '77', '{}', 'gilded', now())")
    shown = store.with_supporter(SEASON, page)["supporter"]
    assert (shown["rank"], shown["current"], "patreon" in shown) == ("gilded", True, False)
    # A payment that failed keeps the tier on record, but not the rank.
    with database.connect() as conn:
        conn.execute("UPDATE patreon_members SET declined_since = now()")
    assert store.with_supporter(SEASON, page)["supporter"]["current"] is False


def skin(folder, uuid, name, kind, files, when="2026-10-05", status="applied", **more):
    path = folder / "data" / "skins" / name
    path.mkdir(parents=True)
    for file, content in files.items():
        if isinstance(content, tuple):
            Image.new("RGBA", content, "red").save(path / file)
        else:
            (path / file).write_text(json.dumps(content))
    with database.connect() as conn:
        conn.execute("SET LOCAL session_replication_role = replica")
        row = {"id": name, "player_uuid": uuid, "code_id": 1, "kind": kind, "slug": name, "display_name": name.title(),
               "status": status, "dir_path": f"skins/{name}", "created_at": datetime.fromisoformat(when).replace(tzinfo=timezone.utc),
               **{key: Jsonb(value) if isinstance(value, list) else value for key, value in more.items()}}
        conn.execute(f"INSERT INTO skin_submissions ({', '.join(row)}) VALUES ({', '.join(['%s'] * len(row))})", list(row.values()))


def test_items_are_what_went_live_in_the_season(postgres, edition, tmp_path):
    cube = {"from": [0, 0, 0], "to": [1, 1, 1], "name": "editor only", "faces": {"up": {"uv": [0, 0, 1, 1], "texture": "#0"}}}
    skin(tmp_path, ANN, "hat", "helmet_3d", {"hat.json": {"elements": [cube]}, "hat.png": (64, 64)}, when="2026-11-05")
    # Four frames in a strip: only the first is shown.
    skin(tmp_path, ANN, "sword", "handheld", {"sword.png": (16, 64), "sword.png.mcmeta": {"animation": {}}})
    skin(tmp_path, ANN, "plate", "armor_set", {f"iron_{piece}.png": (16, 16) for piece in supporters.PIECES}, tiers=["iron"])
    skin(tmp_path, ANN, "waiting", "handheld", {"waiting.png": (16, 16)}, status="pending")
    skin(tmp_path, ANN, "before", "handheld", {"before.png": (16, 16)}, when="2026-09-01")
    skin(tmp_path, BOB, "lost", "handheld", {})
    with database.connect() as conn:
        conn.execute("SET LOCAL session_replication_role = replica")
        conn.execute("INSERT INTO drink_submissions (id, player_uuid, code_id, slug, display_name, recipe, status, dir_path, created_at) "
                     "VALUES ('tea', %s, 1, 'tea', 'Tea', '{\"color\": \"#aabbcc\"}', 'applied', '', '2026-10-01')", (ANN,))
        made, failed = supporters.items(conn, "2026-09-19", "2026-12-27")
    assert [(one["id"], one["name"]) for one in made[ANN]] == [
        ("drink:tea", "Tea"), ("skin:sword", "Sword"), ("skin:plate", "Plate"), ("skin:hat", "Hat")]
    tea, sword, plate, hat = (one["look"] for one in made[ANN])
    assert tea == {"tint": "#aabbcc"}
    assert len(plate["pieces"]) == 4
    assert hat["model"] == [{key: cube[key] for key in ("from", "to", "faces")}]
    import base64
    import io
    assert Image.open(io.BytesIO(base64.b64decode(sword["flat"].split(",")[1]))).size == (16, 16)
    assert BOB not in made and failed[0].startswith("lost:")


def test_a_rebuild_drops_who_left_the_list(edition):
    shown = supporters.pages({ANN: "noble", BOB: "ascended"}, {}, {"from": "2026-09-28", "players": {BOB: {"xp": 5}}})
    supporters.save(SEASON, shown)
    supporters.save(SEASON, supporters.pages({BOB: "ascended"}, {}, {"from": "2026-09-28", "players": {BOB: {"xp": 5}}}))
    folder = edition / "supporters"
    assert [path.name for path in folder.iterdir()] == [f"{BOB}.json"]
    assert json.loads((folder / f"{BOB}.json").read_text()) == {
        "held": "ascended", "supporters": {"ascended": 1}, "items": [], "boosts": {"xp": 5, "from": "2026-09-28"}}
