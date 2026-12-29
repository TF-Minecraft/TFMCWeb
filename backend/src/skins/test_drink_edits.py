"""Players editing their live drinks: who may, what may change, and how staff decide it."""

from __future__ import annotations

import io
import threading
from datetime import timedelta

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from PIL import Image

import src.skins.db as skins_db
from src.api import drinks_routes
from src.auth import testing
from src.characters.web_entitlements import upsert_web_entitlements
from src.skins import drink_edits, drinks
from src.skins.codes import issue_code, redeem_drink_code
from src.skins.drink_review_sheet import build_drink_review_sheet
from src.skins.drinks import DrinkError
from src.skins.testing import link

pytestmark = pytest.mark.usefixtures("postgres")

OWNER = "player-1"


def png() -> bytes:
    out = io.BytesIO()
    Image.new("RGBA", (16, 16), (200, 10, 10, 255)).save(out, "PNG")
    return out.getvalue()


@pytest.fixture(autouse=True)
def drinks_dir(postgres, tmp_path, monkeypatch):
    monkeypatch.setattr(skins_db, "DATA_DIR", tmp_path)
    monkeypatch.setattr(skins_db, "DRINKS_DIR", tmp_path / "drinks")
    link(OWNER, "1001", "TestPlayer", "Tester")
    drinks.replace_drink_catalog(
        {"ingredients": [{"id": "grape"}, {"id": "yeast"}], "effects_blacklist": ["command"], "version": 1}
    )
    rank(allow_drink_texture=True, allow_drink_message=True, name_colour_stops=2)
    return tmp_path / "drinks"


def rank(**perks) -> None:
    upsert_web_entitlements({"player_uuid": OWNER, **perks})


def pending_drink(name: str = "Red Ale", texture: bool = False, **recipe) -> str:
    session = redeem_drink_code(issue_code(OWNER, "drink")["code"])
    made = drinks.create_drink_submission(
        session,
        {
            "name": name,
            "names": ["Bad Ale", name, "Fine Ale"],
            "name_colours": ["#ff0000"],
            "ingredients": [{"id": "grape", "amount": 2}],
            "wood": "oak",
            "effects": [{"type": "nausea", "level": 1, "duration": 10}],
            "lore": ["A warm brew."],
            **({} if texture else {"color": "#AA0000"}),
            **recipe,
        },
        png_bytes=png() if texture else None,
    )
    return made["id"]


def apply(drink: str) -> None:
    assert drinks.mark_drinks_applied([drink]) == [drink]


def live_drink(name: str = "Red Ale", texture: bool = False, **recipe) -> str:
    drink = pending_drink(name, texture, **recipe)
    texture_id = drinks.approve_drink_submission(drink)["texture_id"]
    if texture:
        drinks.assign_drink_texture_cmd(texture_id, 20001, f"tfmc_drinks:{drink}")
    apply(drink)
    return drink


def edit(drink: str, **changes):
    return drink_edits.submit_drink_edit(drink, OWNER, changes)


def stored(drink: str) -> dict:
    [row] = testing.rows("SELECT * FROM drink_submissions WHERE id = %s", (drink,))
    return row


def statuses(drink: str) -> list[str]:
    return [r["status"] for r in testing.rows("SELECT status FROM drink_edits WHERE drink_id = %s ORDER BY id", (drink,))]


def refused(match: str, drink: str, **changes) -> None:
    before = statuses(drink)
    with pytest.raises(DrinkError, match=match):
        edit(drink, **changes)
    assert statuses(drink) == before


def age_edits(days: int) -> None:
    span = timedelta(days=days)
    testing.execute(
        "UPDATE drink_edits SET created_at = created_at - %s, reviewed_at = reviewed_at - %s", (span, span)
    )
    testing.execute("UPDATE drink_submissions SET created_at = created_at - %s", (span,))


# --- asking ---


def test_the_live_drink_stays_as_it_is_while_an_edit_waits():
    drink = live_drink()
    before = stored(drink)
    out = edit(drink, alcohol=-50)
    assert out["edit"]["status"] == "pending"
    assert out["recipe"]["alcohol"] == 0
    assert stored(drink) == before
    owner = drinks.get_drink_submission_for_owner(drink, OWNER)
    assert owner["status"] == "applied"
    assert owner["edit"]["status"] == "pending"


def test_only_the_owner_edits_only_a_live_drink():
    waiting = pending_drink("Not Yet")
    refused("Only a live drink", waiting, alcohol=5)
    drinks.approve_drink_submission(waiting)
    refused("Only a live drink", waiting, alcohol=5)
    drink = live_drink()
    with pytest.raises(DrinkError, match="not found"):
        drink_edits.submit_drink_edit(drink, "player-2", {"alcohol": 5})
    with pytest.raises(DrinkError, match="not found"):
        drink_edits.submit_drink_edit("nope", OWNER, {"alcohol": 5})


def test_one_edit_waits_at_a_time():
    drink = live_drink()
    edit(drink, alcohol=5)
    refused("already waiting", drink, alcohol=6)
    # Another drink has its own.
    edit(live_drink("Other Ale"), alcohol=5)


def test_two_edits_at_once_leave_one_waiting():
    drink = live_drink()
    results = []

    def ask(alcohol: int) -> None:
        try:
            edit(drink, alcohol=alcohol)
            results.append("in")
        except DrinkError as error:
            results.append(str(error))

    threads = [threading.Thread(target=ask, args=(n,)) for n in (5, 6)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    assert sorted(results) == ["An edit of this drink is already waiting for review", "in"]


def test_three_days_between_approved_edits():
    drink = live_drink()
    edit(drink, alcohol=5)
    drinks.approve_drink_submission(drink)
    apply(drink)
    refused("3 days after", drink, alcohol=6)
    assert drinks.get_drink_submission_for_owner(drink, OWNER)["edit"]["next_edit_at"]
    age_edits(3)
    assert drinks.get_drink_submission_for_owner(drink, OWNER)["edit"]["next_edit_at"] is None
    edit(drink, alcohol=6)


def test_a_denied_edit_does_not_count():
    drink = live_drink()
    edit(drink, alcohol=5)
    drinks.deny_drink_submission(drink, "Too weak")
    state = drinks.get_drink_submission_for_owner(drink, OWNER)["edit"]
    assert (state["status"], state["deny_reason"], state["next_edit_at"]) == ("denied", "Too weak", None)
    edit(drink, alcohol=6)


def test_a_new_drink_under_a_deleted_drinks_id_starts_fresh():
    drink = live_drink()
    edit(drink, alcohol=5)
    drinks.approve_drink_submission(drink)
    drinks.revoke_drink_submission(drink)
    assert live_drink() == drink
    assert drinks.get_drink_submission_for_owner(drink, OWNER)["edit"]["status"] is None
    edit(drink, alcohol=6)
    assert statuses(drink) == ["approved", "pending"]


def test_an_edit_uses_no_token_and_starts_no_cooldown():
    drink = live_drink()
    codes = testing.rows("SELECT * FROM login_codes ORDER BY id")
    edit(drink, alcohol=5)
    drinks.deny_drink_submission(drink, "No")
    edit(drink, alcohol=6)
    drinks.approve_drink_submission(drink)
    assert testing.rows("SELECT * FROM login_codes ORDER BY id") == codes


# --- what may change ---


def test_an_edit_that_changes_nothing_is_refused():
    drink = live_drink()
    # The website sends back a wood index and a lower case colour.
    testing.execute(
        "UPDATE drink_submissions SET recipe = recipe || '{\"wood\": \"oak\"}' WHERE id = %s", (drink,)
    )
    recipe = stored(drink)["recipe"]
    refused("Nothing was changed", drink)
    refused("Nothing was changed", drink, **recipe)
    refused("Nothing was changed", drink, wood="2", color="#aa0000")


@pytest.mark.parametrize(
    "change",
    [
        {"name": "Blue Ale"},
        {"names": "Bad/Blue Ale/Fine"},
        {"name_colours": ["#00ff00"]},
        {"name_good_colours": []},
    ],
)
def test_names_and_their_colours_are_locked(change):
    refused("name colours can't be changed", live_drink(), alcohol=5, **change)


def test_colour_and_texture_do_not_switch():
    coloured = live_drink()
    for blank in (None, "", "   "):
        refused("can't switch", coloured, color=blank)
    refused("can't switch", live_drink("Tex", texture=True), color="#112233")


def test_edits_pass_the_same_checks_as_a_new_drink():
    drink = live_drink()
    refused("-100 to 100", drink, alcohol=-101)
    refused("allowlist", drink, ingredients=[{"id": "stone", "amount": 1}])
    refused("not allowed", drink, effects=["command"])
    refused("not allowed", drink, playercommands=["op me"])


def test_fields_left_out_keep_their_value():
    drink = live_drink(drink_title="Cheers", glint=True)
    before = stored(drink)["recipe"]
    edit(drink, alcohol=-50)
    drinks.approve_drink_submission(drink)
    assert stored(drink)["recipe"] == {**before, "alcohol": -50}


def test_a_full_length_lore_line_survives_an_edit():
    drink = live_drink("Long Ale", lore=["x" * 48])
    before = stored(drink)["recipe"]
    assert before["lore"] == [{"text": "§7" + "x" * 48}]

    refused("at most 48", drink, lore=["x" * 49])
    refused("at most 48", drink, lore=["§7" + "y" * 48])
    # Left out, as an unchanged line, and as the form sends it.
    for lore in ({}, {"lore": before["lore"]}, {"lore": ["§7" + "x" * 48]}):
        edit(drink, alcohol=-50, **lore)
        after = testing.rows("SELECT recipe_after FROM drink_edits WHERE drink_id = %s ORDER BY id DESC", (drink,))
        assert after[0]["recipe_after"]["lore"] == before["lore"]
        drinks.deny_drink_submission(drink, "No")


def test_a_lapsed_rank_keeps_what_it_has_but_adds_nothing():
    drink = live_drink(
        "Rich Ale",
        texture=True,
        drink_message="Cheers",
        drink_message_colours=["#ff0000", "#00ff00"],
        lore=[{"text": "Fine", "colours": ["#ff0000", "#00ff00"]}],
    )
    plain = live_drink("Plain Ale")
    rank(allow_drink_texture=False, allow_drink_message=False, name_colour_stops=0)
    kept = stored(drink)["recipe"]

    refused("drink messages", plain, drink_message="Hi")
    refused("drink messages", drink, drink_message="Hi")
    refused("drink messages", drink, drink_message_colours=[])
    refused("lore colours", drink, lore=[{"text": "New", "colours": ["#ff0000"]}])
    refused("drink_title_colours", plain, drink_title="T", drink_title_colours=["#ff0000"])

    edit(drink, **{**kept, "alcohol": 5})
    drinks.deny_drink_submission(drink, "No")
    # Taking the message off is fine too.
    edit(drink, drink_message=None, drink_message_colours=[])


# --- deciding ---


def test_approving_an_edit_applies_it_under_the_same_key(drinks_dir):
    drink = live_drink("Tex", texture=True)
    before = stored(drink)
    edit(drink, alcohol=-50)
    result = drinks.approve_drink_submission(drink)
    # An unchanged texture is not a new pack.
    assert (result["id"], result["status"], result["display_name"]) == (drink, "approved", "Tex (edit)")

    row = stored(drink)
    assert row["applied_at"] is None
    assert row["recipe"]["alcohol"] == -50
    for key in ("display_name", "texture_id", "created_at", "code_id"):
        assert row[key] == before[key]
    assert '"alcohol": -50' in (drinks_dir / "submissions" / drink / "recipe.json").read_text(encoding="utf-8")

    [listed] = drinks.list_drinks_pending_apply()
    assert (listed["id"], listed["display_name"], listed["texture"]["cmd"]) == (drink, "Tex", 20001)
    assert listed["recipe"]["alcohol"] == -50
    apply(drink)
    assert statuses(drink) == ["approved"]
    with pytest.raises(DrinkError, match="Only pending"):
        drinks.approve_drink_submission(drink)


def test_a_failed_file_write_undoes_the_approval(monkeypatch):
    drink = live_drink()
    edit(drink, alcohol=5)
    before = stored(drink)

    def broken(*_args, **_kwargs):
        raise OSError("disk full")

    monkeypatch.setattr("pathlib.Path.write_text", broken)
    with pytest.raises(OSError):
        drinks.approve_drink_submission(drink)
    assert stored(drink) == before
    assert statuses(drink) == ["pending"]


def test_denying_an_edit_leaves_the_drink_live():
    drink = live_drink()
    before = stored(drink)
    edit(drink, alcohol=5)
    result = drinks.deny_drink_submission(drink, "Too strong")
    assert (result["status"], result["deny_reason"], result["discord_user_id"]) == ("denied", "Too strong", "1001")
    assert stored(drink) == before
    assert drinks.list_pending_drinks() == []
    with pytest.raises(DrinkError, match="Only pending"):
        drinks.deny_drink_submission(drink, "Again")
    assert stored(drink) == before


def test_revoking_a_drink_closes_its_waiting_edit_and_keeps_the_history():
    drink = live_drink()
    edit(drink, alcohol=5)
    drinks.deny_drink_submission(drink, "No")
    edit(drink, alcohol=6)
    drinks.revoke_drink_submission(drink)
    assert statuses(drink) == ["denied", "closed"]
    assert drinks.list_pending_drinks() == []


def test_staff_see_the_edit_under_the_drinks_own_id():
    drink = live_drink("Tex", texture=True)
    new = pending_drink("New Ale")
    edit(drink, alcohol=-50)
    listed = {row["id"]: row for row in drinks.list_pending_drinks()}
    assert set(listed) == {drink, new}
    assert listed[new]["display_name"] == "New Ale"
    row = listed[drink]
    assert (row["display_name"], row["status"], row["recipe"]["alcohol"]) == ("Tex (edit)", "pending", -50)
    assert row["new_texture"] is False
    assert row["minecraft_name"] == "TestPlayer"

    # The cog forgets a "submitted" id and posts it again.
    note = drinks.list_undelivered_drink_notifications()[-1]
    assert (note["type"], note["submission_id"], note["discord_user_id"]) == ("submitted", drink, "1001")


# --- review sheet ---


def test_the_sheet_lists_changes_and_usage():
    drink = live_drink()
    other = live_drink("Other Ale")
    edit(drink, alcohol=3)
    drinks.approve_drink_submission(drink)
    apply(drink)
    age_edits(40)
    edit(drink, alcohol=4)
    drinks.deny_drink_submission(drink, "No")
    edit(other, alcohol=1)
    edit(drink, alcohol=-50, wood=0, lore=[], color="#00ff00", ingredients=[{"id": "yeast", "amount": 1}])
    assert drink_edits.review_lines(drink_edits.waiting_edit(drink)) == [
        "Ingredients: grape x2 -> yeast x1",
        "Wood: oak -> any",
        "Alcohol: 3 -> -50",
        "Colour: #aa0000 -> #00ff00",
        "Lore: §7A warm brew. -> none",
        "This drink's edits: 1 approved, 1 denied (last 30 days: 0 approved, 1 denied)",
        "This player's edits, all drinks, last 30 days: 3 including this one",
    ]


def test_the_sheet_is_redrawn_for_an_edit_and_after_it():
    drink = pending_drink()
    first = build_drink_review_sheet(drink)
    drinks.approve_drink_submission(drink)
    apply(drink)
    edit(drink, color="#00FF00", lore=["word " * 9, "x" * 48])
    sheet = build_drink_review_sheet(drink)
    assert sheet != first
    assert Image.open(io.BytesIO(sheet)).width == 640
    drinks.deny_drink_submission(drink, "No")
    assert build_drink_review_sheet(drink) == first
    edit(drink, color="#00FF00")
    drinks.approve_drink_submission(drink)
    assert build_drink_review_sheet(drink) not in (first, sheet)


# --- route ---


def test_the_route_needs_a_profile_session(monkeypatch):
    drink = live_drink()
    session = {"player_uuid": OWNER, "scope": "drink"}
    monkeypatch.setattr(drinks_routes, "get_session", lambda token: session if token == "good" else None)
    app = FastAPI()
    app.include_router(drinks_routes.drinks_router)
    client = TestClient(app)

    def post(recipe, token="good", target=drink):
        headers = {"Authorization": f"Bearer {token}"}
        return client.post(f"/drinks/submissions/{target}/edit", json={"recipe": recipe}, headers=headers)

    assert post({"alcohol": -50}, token="bad").status_code == 401
    assert post({"alcohol": -50}).status_code == 403
    session["scope"] = "profile"
    assert post({"alcohol": -50}, target="nope").status_code == 404
    assert post({}).status_code == 400
    out = post({"alcohol": -50})
    assert (out.status_code, out.json()["edit"]["status"]) == (200, "pending")
