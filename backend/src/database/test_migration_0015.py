"""0015 on data written at 0014: submitted codes start the cooldown from their submission."""

import psycopg
from psycopg.rows import dict_row

from src.database import migrate


def _at(version: str, url: str, monkeypatch) -> None:
    files = [m for m in migrate.discover() if m.version <= version]
    monkeypatch.setattr(migrate, "discover", lambda directory=None: files)
    migrate.migrate(url)
    monkeypatch.undo()


def _code(conn, code_hash: str, scope: str) -> int:
    return conn.execute(
        "INSERT INTO login_codes (code_hash, player_uuid, scope, created_at, expires_at) "
        "VALUES (%s, 'p', %s, '2026-11-30T22:18:10Z', '2026-12-02T22:18:10Z') RETURNING id",
        (code_hash, scope),
    ).fetchone()[0]


def test_0015_dates_only_submitted_codes(scratch_database, monkeypatch):
    url = scratch_database
    _at("0014", url, monkeypatch)
    with psycopg.connect(url) as conn:
        skin, drink, unused, staff = (_code(conn, h, s) for h, s in (
            ("skin", "skin"), ("drink", "drink"), ("unused", "skin"), ("staff", "skin_staff")))
        conn.execute("INSERT INTO skin_submissions (id, player_uuid, code_id, kind, slug, display_name, status, "
                     "dir_path, created_at) VALUES ('s', 'p', %s, 'handheld', 's', 'S', 'approved', 's', "
                     "'2026-12-01T10:00:00Z')", (skin,))
        conn.execute("INSERT INTO skin_submissions (id, player_uuid, code_id, kind, slug, display_name, status, "
                     "dir_path, created_at) VALUES ('t', 'p', %s, 'handheld', 't', 'T', 'approved', 't', "
                     "'2026-12-01T11:00:00Z')", (staff,))
        conn.execute("INSERT INTO drink_submissions (id, player_uuid, code_id, slug, display_name, recipe, status, "
                     "dir_path, created_at) VALUES ('d', 'p', %s, 'd', 'D', '{}', 'pending', 'd', "
                     "'2026-12-01T12:00:00Z')", (drink,))
    migrate.migrate(url)
    with psycopg.connect(url, row_factory=dict_row) as conn:
        rows = {r["id"]: r["submitted"] for r in conn.execute(
            "SELECT id, to_char(submitted_at AT TIME ZONE 'UTC', 'DD HH24') AS submitted FROM login_codes")}
    assert rows == {skin: "01 10", drink: "01 12", unused: None, staff: None}
