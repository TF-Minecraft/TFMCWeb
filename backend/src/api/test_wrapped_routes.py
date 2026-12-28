"""Wrapped routes: unreleased editions, a player's own page, share links and the test-site switch."""
import json

import pytest
from fastapi import FastAPI

from src import database
from src.api import auth_routes, wrapped_routes
from src.api.prod_guard import assert_production_safe
from src.auth.test_admin import ORIGIN, account, audit_rows, client, discord_id_of
from src.scripts.util import dirs
from src.skins.testing import link

ANN, BOB = "11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222"


def page(uuid, name):
    empty = {key: {} for key in ("archetype", "travel", "mined", "fights", "talk", "craft", "ranks", "typical", "voyages")}
    return {**empty, "uuid": uuid, "name": name, "placed": 1, "fish": 0, "shelf": [], "cells": [[1, 1, 9]], "money": {"earned": 5},
            "nations": [{"id": "A"}], "hours": [1], "calendar": [1], "busiest": None, "characters": 2,
            "time": {"online": 9, "active": 8, "sessions": 1, "longest": 9, "days": 1}}


@pytest.fixture
def edition(tmp_path, monkeypatch):
    monkeypatch.setattr(dirs, "OUTPUT_DIR", str(tmp_path))
    monkeypatch.delenv("WRAPPED_PREVIEW", raising=False)
    folder = tmp_path / "main" / "wrapped" / "season-5"
    (folder / "players").mkdir(parents=True)

    def release(released):
        (folder / "edition.json").write_text(json.dumps(
            {"id": "season-5", "title": "T", "through": "2026-12-27", "released": released}))

    (folder / "server.json").write_text('{"players": 2}')
    (folder / "map.json").write_text('{"days": []}')
    (folder / "faces.png").write_bytes(b"png")
    (folder / "players" / f"{ANN}.json").write_text(json.dumps(page(ANN, "Ann")))
    (folder.parent / "maintenance.json").write_text('{"server": false, "players": false}')
    release(True)
    return release


@pytest.fixture
def app(postgres, monkeypatch, edition):
    monkeypatch.setenv("DISCORD_AUTH_ENABLED", "1")
    monkeypatch.setenv("DISCORD_CLIENT_ID", "client-id")
    monkeypatch.setenv("DISCORD_CLIENT_SECRET", "client-secret")
    monkeypatch.setenv("DISCORD_GUILD_ID", "999999999999999999")
    monkeypatch.setenv("SITE_PUBLIC_URL", "https://www.tfminecraft.net")
    monkeypatch.delenv("DISCORD_REDIRECT_URI", raising=False)
    monkeypatch.delenv("PS_PRODUCTION", raising=False)
    app = FastAPI()
    app.include_router(auth_routes.auth_router)
    app.include_router(wrapped_routes.wrapped_router)
    return app


def signed_in(app, name, uuid=None, role="player"):
    token = account(None, name, role=role)[1]
    if uuid:
        link(uuid, discord_id_of(name))
    return client(app, token)


def test_unreleased_edition_is_hidden_from_everyone_but_staff(app, edition):
    edition(False)
    ann = signed_in(app, "ann", ANN)
    for browser in (client(app), ann):
        for path in ("/wrapped", "/wrapped/map", "/wrapped/faces", "/wrapped/me", "/wrapped/preview/players"):
            assert browser.get(path).status_code == 404, path
    assert ann.post("/wrapped/me/share", headers=ORIGIN).status_code == 404
    mod = signed_in(app, "mod", role="mod")
    assert mod.get("/wrapped").json()["server"] == {"players": 2}
    assert mod.get("/wrapped/map").status_code == 200
    assert mod.get("/wrapped/faces").headers["content-type"] == "image/png"


def test_own_page_needs_a_sign_in_a_link_and_enough_play(app):
    assert client(app).get("/wrapped/me").status_code == 401
    unlinked = signed_in(app, "cat").get("/wrapped/me")
    assert (unlinked.status_code, unlinked.json()["detail"]) == (409, "not_linked")
    bob = signed_in(app, "bob", BOB).get("/wrapped/me")
    assert (bob.status_code, bob.json()["detail"]) == (404, "no_page")
    ann = signed_in(app, "ann", ANN).get("/wrapped/me")
    assert ann.json()["page"]["name"] == "Ann" and ann.json()["share"] is None
    assert ann.headers["cache-control"] == "private, no-store"


def test_nobody_opens_another_players_page(app, edition, tmp_path):
    (tmp_path / "main" / "wrapped" / "season-5" / "players" / f"{BOB}.json").write_text(json.dumps(page(BOB, "Bob")))
    ann, bob = signed_in(app, "ann", ANN), signed_in(app, "bob", BOB)
    assert (ann.get("/wrapped/me").json()["page"]["uuid"], bob.get("/wrapped/me").json()["page"]["uuid"]) == (ANN, BOB)
    # Asking for somebody else changes nothing: the page comes from the sign-in alone.
    assert ann.get("/wrapped/me", params={"uuid": BOB, "player": BOB, "u": BOB}).json()["page"]["uuid"] == ANN
    for browser in (client(app), ann, signed_in(app, "boss", role="admin")):
        for path in (f"/wrapped/me/{BOB}", f"/wrapped/players/{BOB}", f"/wrapped/shared/{BOB}", "/wrapped/preview/players",
                     f"/wrapped/preview/players/{BOB}"):
            assert browser.get(path).status_code == 404, path
    # Signed out, there is only the server's page.
    assert client(app).get("/wrapped").json()["server"] == {"players": 2}
    assert client(app).get("/wrapped/me").status_code == 401


def test_a_page_is_public_only_while_shared(app, edition):
    ann = signed_in(app, "ann", ANN)
    assert ann.post("/wrapped/me/share").status_code == 403
    token = ann.post("/wrapped/me/share", headers=ORIGIN).json()["share"]
    assert ann.post("/wrapped/me/share", headers=ORIGIN).json()["share"] == token
    assert ann.get("/wrapped/me").json()["share"] == token

    shared = client(app).get(f"/wrapped/shared/{token}").json()["page"]
    assert shared["name"] == "Ann"
    assert not {"uuid", "cells", "money", "nations", "hours", "calendar"} & set(shared)

    edition(False)
    assert client(app).get(f"/wrapped/shared/{token}").status_code == 404
    edition(True)
    assert ann.delete("/wrapped/me/share", headers=ORIGIN).json() == {"share": None, "item": None}
    assert client(app).get(f"/wrapped/shared/{token}").status_code == 404
    assert client(app).get("/wrapped/shared/nonsense").status_code == 404


def test_a_supporter_shares_their_rank_and_only_the_item_they_chose(app, tmp_path):
    ann = signed_in(app, "ann", ANN)
    assert "supporter" not in ann.get("/wrapped/me").json()["page"]
    folder = tmp_path / "main" / "wrapped" / "season-5" / "supporters"
    folder.mkdir()
    items = [{"id": f"skin:ann_{name}", "name": f"Secret {name}", "kind": "skin", "look": {"flat": name}} for name in ("bow", "hat")]
    (folder / f"{ANN}.json").write_text(json.dumps({"held": "gilded", "supporters": {"gilded": 1}, "boosts": None, "items": items}))
    own = ann.get("/wrapped/me").json()
    # Their rank has ended, so this is the season's, and says so.
    assert own["page"]["supporter"]["current"] is False
    assert (own["page"]["supporter"]["rank"], len(own["page"]["supporter"]["items"]), own["item"]) == ("gilded", 2, None)
    with database.connect() as conn:
        conn.execute("INSERT INTO lp_user_nodes (uuid, key, value, contexts, expiry) VALUES (%s, 'group.ascended', true, '{}', 0)", (ANN,))
    now = ann.get("/wrapped/me").json()["page"]["supporter"]
    assert (now["rank"], now["current"]) == ("ascended", True)

    token = ann.post("/wrapped/me/share", headers=ORIGIN).json()["share"]
    shared = client(app).get(f"/wrapped/shared/{token}").json()["page"]["supporter"]
    assert (shared["rank"], shared["current"], shared["items"]) == ("ascended", True, [])

    assert ann.post("/wrapped/me/share", headers=ORIGIN, json={"item": "skin:bob_axe"}).status_code == 404
    assert ann.post("/wrapped/me/share", headers=ORIGIN, json={"item": "skin:ann_hat"}).json() == {"share": token, "item": "skin:ann_hat"}
    assert ann.get("/wrapped/me").json()["item"] == "skin:ann_hat"
    answer = client(app).get(f"/wrapped/shared/{token}")
    assert [item["look"] for item in answer.json()["page"]["supporter"]["items"]] == [{"flat": "hat"}]
    # Neither its name nor its id, which could tell whose character carries it.
    assert "Secret" not in answer.text and "ann_" not in answer.text


def test_each_page_goes_down_for_maintenance_on_its_own(app):
    ann = signed_in(app, "ann", ANN)
    token = ann.post("/wrapped/me/share", headers=ORIGIN).json()["share"]
    admin = signed_in(app, "boss", role="admin")
    down = {"page": "players", "on": True}
    assert ann.put("/wrapped/maintenance", json=down, headers=ORIGIN).status_code == 403
    assert signed_in(app, "mod", role="mod").put("/wrapped/maintenance", json=down, headers=ORIGIN).status_code == 403
    assert admin.put("/wrapped/maintenance", json=down).status_code == 403
    assert admin.put("/wrapped/maintenance", json={"page": "other", "on": True}, headers=ORIGIN).status_code == 422
    assert admin.put("/wrapped/maintenance", json=down, headers=ORIGIN).json() == {
        "maintenance": {"server": False, "players": True}}

    assert (ann.get("/wrapped/me").status_code, ann.get("/wrapped/me").json()["detail"]) == (503, "maintenance")
    assert ann.post("/wrapped/me/share", headers=ORIGIN).status_code == 503
    assert client(app).get(f"/wrapped/shared/{token}").status_code == 503
    assert client(app).get("/wrapped").json()["server"] == {"players": 2}
    # Staff look at /wrapped itself; a link is down for them too.
    assert admin.get(f"/wrapped/shared/{token}").status_code == 503

    admin.put("/wrapped/maintenance", json={"page": "players", "on": False}, headers=ORIGIN)
    admin.put("/wrapped/maintenance", json={"page": "server", "on": True}, headers=ORIGIN)
    assert ann.get("/wrapped/me").status_code == 200
    seen, staff = ann.get("/wrapped").json(), admin.get("/wrapped").json()
    assert (seen["server"], seen["maintenance"]["server"], seen["can_manage"]) == (None, True, False)
    assert (staff["server"], staff["can_manage"]) == ({"players": 2}, True)
    rows = [row for row in audit_rows() if row["action"] == "wrapped.maintenance"]
    assert [row["detail"] for row in rows][:1] == [down] and len(rows) == 3


@pytest.mark.parametrize("released", [False, True])
def test_everything_is_down_for_all_but_staff_until_switched_on(app, edition, tmp_path, released):
    ann = signed_in(app, "ann", ANN)
    token = ann.post("/wrapped/me/share", headers=ORIGIN).json()["share"]
    edition(released)
    (tmp_path / "main" / "wrapped" / "maintenance.json").unlink()
    for browser in (client(app), ann):
        for path in ("/wrapped", "/wrapped/map", "/wrapped/faces", "/wrapped/me", f"/wrapped/shared/{token}"):
            assert (browser.get(path).status_code, browser.get(path).json()["detail"]) == (503, "maintenance"), path
        assert browser.post("/wrapped/me/share", headers=ORIGIN).status_code == 503
        assert browser.get("/wrapped/preview/players").status_code == 404
    mod = signed_in(app, "mod", BOB, role="mod")
    seen = mod.get("/wrapped").json()
    assert (seen["server"], seen["maintenance"]) == ({"players": 2}, {"server": True, "players": True})
    assert mod.get("/wrapped/map").status_code == mod.get("/wrapped/faces").status_code == 200
    assert mod.get("/wrapped/me").json()["detail"] == "no_page"
    assert mod.get(f"/wrapped/shared/{token}").status_code == 503
    assert mod.post("/wrapped/me/share", headers=ORIGIN).status_code == 503


def test_preview_switch_opens_pages_and_is_refused_in_production(app, edition, monkeypatch):
    assert client(app).get(f"/wrapped/preview/players/{ANN}").status_code == 404
    edition(False)
    monkeypatch.setenv("WRAPPED_PREVIEW", "1")
    assert client(app).get("/wrapped").json()["preview"] is True
    assert client(app).get("/wrapped/preview/players").json()["players"] == [{"uuid": ANN, "name": "Ann", "minutes": 8}]
    assert "cells" in client(app).get(f"/wrapped/preview/players/{ANN}").json()["page"]
    assert "cells" not in client(app).get(f"/wrapped/preview/players/{ANN}?shared=true").json()["page"]
    monkeypatch.setenv("PS_PRODUCTION", "1")
    with pytest.raises(RuntimeError, match="WRAPPED_PREVIEW"):
        assert_production_safe()


def test_wrapped_routes_come_before_the_map_routes():
    import server

    paths = [getattr(route, "path", "") for route in server.app.routes]
    if "/wrapped/map" in paths:
        assert paths.index("/wrapped/map") < min(i for i, path in enumerate(paths) if path.startswith("/{"))
