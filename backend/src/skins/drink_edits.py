"""Players' edits to their live drinks.

An edit waits in `drink_edits` while the live drink stays as it is. Staff see it in the pending
list under the drink's own id, and the usual approve and deny calls decide it. The drink's row is
never set back to 'pending': denying a pending drink deletes it.
"""

from __future__ import annotations

import json
from datetime import timedelta
from typing import Any

from src import database
from src.name_colours import MAX_NAME_COLOURS

from . import drinks
from .codes import api_time
from .discord_link import get_identity_status

BETWEEN_APPROVED_EDITS = timedelta(days=3)
USAGE_WINDOW = timedelta(days=30)
EDIT_SUFFIX = " (edit)"

# BreweryX finds a brewed bottle's recipe by its full coloured name, so a rename breaks bottles.
LOCKED_FIELDS = ("name", "names", "name_colours", "name_bad_colours", "name_good_colours")

_LABELS = {
    "ingredients": "Ingredients",
    "cooking_time": "Cooking time",
    "distill_runs": "Distill runs",
    "distill_time": "Distill time",
    "wood": "Wood",
    "age": "Age",
    "difficulty": "Difficulty",
    "alcohol": "Alcohol",
    "effects": "Effects",
    "color": "Colour",
    "lore": "Lore",
    "drink_message": "Drink message",
    "drink_message_colours": "Message colours",
    "drink_title": "Drink title",
    "drink_title_colours": "Title colours",
    "glint": "Glint",
}


# --- recipe ---


def _comparable(recipe: dict[str, Any], key: str) -> Any:
    """A field's value with the ways an unset one is stored made equal."""
    value = recipe.get(key)
    if key == "wood":
        # Older recipes store the wood's name. No wood is BreweryX's 0, any wood.
        return drinks._validate_wood({"wood": value}) or 0
    if key == "difficulty":
        return value or 1
    if key == "color":
        return str(value).lower() if value else None
    return value or None


def recipe_changes(before: dict[str, Any], after: dict[str, Any]) -> list[str]:
    """The editable fields whose value differs."""
    return [key for key in _LABELS if _comparable(before, key) != _comparable(after, key)]


def _edited_recipe(
    live: dict[str, Any], raw: dict[str, Any], *, colour_cap: int, allow_message: bool
) -> dict[str, Any]:
    """The live recipe with the player's changes, checked like a new drink's recipe.

    Fields left out keep their value. A rank that has lapsed may keep what it once
    allowed or take it off, but not change or add it.
    """
    if not isinstance(raw, dict):
        raise drinks.DrinkError("recipe must be a JSON object")
    for key in LOCKED_FIELDS:
        if key in raw and raw[key] != live.get(key):
            raise drinks.DrinkError("A drink's name and name colours can't be changed")

    editable = {k: v for k, v in {**live, **raw}.items() if k not in LOCKED_FIELDS and k != "barrel_type"}
    saved_lore = frozenset(line["text"] for line in live.get("lore") or [])
    recipe = drinks._validate_recipe(
        {**editable, "name": "Drink"}, colour_cap=MAX_NAME_COLOURS, saved_lore=saved_lore
    )
    # Checked on the validated colour: a blank one counts as none.
    if bool(live.get("color")) != bool(recipe["color"]):
        raise drinks.DrinkError("A drink can't switch between a colour and a texture")
    for key in LOCKED_FIELDS:
        recipe[key] = live.get(key)

    message = ("drink_message", "drink_message_colours")
    if not allow_message and any(recipe[key] for key in message):
        if any((recipe[key] or None) != (live.get(key) or None) for key in message):
            raise drinks.DrinkError("Your rank cannot use drink messages")

    for key in ("drink_message_colours", "drink_title_colours"):
        if len(recipe[key]) > colour_cap and recipe[key] != live.get(key):
            raise drinks.DrinkError(f"{key}: at most {colour_cap} name colours")
    for line in recipe["lore"]:
        if len(line.get("colours") or []) > colour_cap and line not in (live.get("lore") or []):
            raise drinks.DrinkError(f"lore colours: at most {colour_cap} name colours")
    return recipe


# --- players ---


def _last_approved(conn, row):
    """When this drink's last edit was approved. Its id may have belonged to a deleted drink before."""
    return conn.execute(
        """
        SELECT MAX(reviewed_at) AS at FROM drink_edits
        WHERE drink_id = %s AND status = 'approved' AND created_at >= %s
        """,
        (row["id"], row["created_at"]),
    ).fetchone()["at"]


def submit_drink_edit(submission_id: str, player_uuid: str, recipe_raw: dict[str, Any]) -> dict[str, Any]:
    """Put an edit of the player's own live drink up for review."""
    from src.characters.web_entitlements import resolve_web_entitlements

    row = drinks._get_row(submission_id)
    if row is None or str(row["player_uuid"]).lower() != str(player_uuid).lower():
        raise drinks.DrinkError("Submission not found")
    live = row["recipe"] if isinstance(row["recipe"], dict) else {}
    entitlements = resolve_web_entitlements(row["player_uuid"], realm_id=row["realm_id"])
    recipe = _edited_recipe(
        live,
        recipe_raw,
        colour_cap=int(entitlements["name_colour_stops"]),
        allow_message=bool(entitlements.get("allow_drink_message")),
    )
    if not recipe_changes(live, recipe):
        raise drinks.DrinkError("Nothing was changed")
    identity = get_identity_status(row["player_uuid"])
    if not identity.get("eligible"):
        raise drinks.DrinkError("Link Discord in-game with /linkdiscord first")
    discord_user_id = identity.get("discord_user_id")

    now = drinks._utcnow()
    with database.connect() as conn:
        # Holds the drink against a revoke, an approval or a second edit at the same time.
        current = conn.execute(
            "SELECT * FROM drink_submissions WHERE id = %s FOR UPDATE", (submission_id,)
        ).fetchone()
        if current is None:
            raise drinks.DrinkError("Submission not found")
        if current["status"] != "applied":
            raise drinks.DrinkError("Only a live drink can be edited")
        if current["created_at"] != row["created_at"] or current["recipe"] != row["recipe"]:
            raise drinks.DrinkError("This drink just changed. Reload the page and try again")
        if _waiting(conn, submission_id) is not None:
            raise drinks.DrinkError("An edit of this drink is already waiting for review")
        last = _last_approved(conn, current)
        if last is not None and now < last + BETWEEN_APPROVED_EDITS:
            raise drinks.DrinkError(
                f"You can edit a drink again {BETWEEN_APPROVED_EDITS.days} days after its last approved edit"
            )
        conn.execute(
            """
            INSERT INTO drink_edits (drink_id, player_uuid, discord_user_id, recipe_before, recipe_after, created_at)
            VALUES (%s, %s, %s, %s, %s, %s)
            """,
            (submission_id, row["player_uuid"], discord_user_id, database.Jsonb(live), database.Jsonb(recipe), now),
        )

    drop_review_sheet(submission_id)
    if discord_user_id:
        # Also makes the review cog forget the drink's id, so it posts the id again.
        drinks.enqueue_drink_notification(
            "submitted",
            submission_id,
            str(discord_user_id),
            {
                "submission_id": submission_id,
                "display_name": row["display_name"] + EDIT_SUFFIX,
                "slug": row["slug"],
            },
        )
    return {**drinks._public_row(row), "edit": edit_state(row)}


def edit_state(row) -> dict[str, Any]:
    """What a drink's page shows its owner: the latest edit and when the next one may come."""
    with database.connect() as conn:
        edit = conn.execute(
            """
            SELECT status, deny_reason, created_at, reviewed_at FROM drink_edits
            WHERE drink_id = %s AND created_at >= %s
            ORDER BY created_at DESC, id DESC LIMIT 1
            """,
            (row["id"], row["created_at"]),
        ).fetchone()
        last = _last_approved(conn, row)
    next_at = last + BETWEEN_APPROVED_EDITS if last is not None else None
    return {
        "status": edit["status"] if edit else None,
        "deny_reason": edit["deny_reason"] if edit else None,
        "submitted_at": api_time(edit["created_at"]) if edit else None,
        "last_approved_at": api_time(last),
        "next_edit_at": api_time(next_at) if next_at is not None and next_at > drinks._utcnow() else None,
    }


# --- staff ---


def _waiting(conn, submission_id: str):
    return conn.execute(
        "SELECT * FROM drink_edits WHERE drink_id = %s AND status = 'pending'", (submission_id,)
    ).fetchone()


def waiting_edit(submission_id: str):
    with database.connect() as conn:
        return _waiting(conn, submission_id)


def _review_row(row, edit, **values: Any) -> dict[str, Any]:
    """The drink as the review cog sees it: the edited recipe under the drink's own id."""
    return drinks._public_row(
        {
            **row,
            "display_name": row["display_name"] + EDIT_SUFFIX,
            "recipe": edit["recipe_after"],
            "discord_user_id": edit["discord_user_id"],
            "status": "pending",
            "deny_reason": None,
            # Its texture is already in the pack.
            "new_texture": False,
            "created_at": edit["created_at"],
            "reviewed_at": None,
            "applied_at": None,
            **values,
        }
    )


def list_waiting_edits() -> list[dict[str, Any]]:
    with database.connect() as conn:
        edits = conn.execute(
            """
            SELECT e.* FROM drink_edits e JOIN drink_submissions d ON d.id = e.drink_id
            WHERE e.status = 'pending' ORDER BY e.created_at ASC
            """
        ).fetchall()
        rows = {
            row["id"]: row
            for row in conn.execute(
                "SELECT * FROM drink_submissions WHERE id = ANY(%s)", ([e["drink_id"] for e in edits],)
            ).fetchall()
        }
    return [_review_row(rows[e["drink_id"]], e) for e in edits if e["drink_id"] in rows]


def _decide(conn, edit, status: str, reason: str | None = None) -> None:
    conn.execute(
        "UPDATE drink_edits SET status = %s, deny_reason = %s, reviewed_at = %s WHERE id = %s",
        (status, reason, drinks._utcnow(), edit["id"]),
    )


def approve_waiting(conn, row) -> dict[str, Any] | None:
    """Make the waiting edit the drink's recipe, for a drink row the caller locked. None without one."""
    edit = _waiting(conn, row["id"]) if row["status"] == "applied" else None
    if edit is None:
        return None
    _decide(conn, edit, "approved")
    # Without applied_at DrinkBuilder lists the drink again and overwrites its recipe under the same key.
    row = conn.execute(
        """
        UPDATE drink_submissions
        SET recipe = %s, status = 'approved', reviewed_at = %s, applied_at = NULL
        WHERE id = %s
        RETURNING *
        """,
        (database.Jsonb(edit["recipe_after"]), drinks._utcnow(), row["id"]),
    ).fetchone()
    # Last, so a file that can't be written undoes the approval.
    folder = drinks._submissions_root() / row["id"]
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "recipe.json").write_text(
        json.dumps(drinks._public_row(row)["recipe"], indent=2), encoding="utf-8"
    )
    return _review_row(row, edit, status="approved", reviewed_at=row["reviewed_at"])


def deny_waiting(submission_id: str, reason: str) -> dict[str, Any] | None:
    """End the waiting edit of a live drink, which stays live. None without one."""
    with database.connect() as conn:
        row = conn.execute(
            "SELECT * FROM drink_submissions WHERE id = %s FOR UPDATE", (submission_id,)
        ).fetchone()
        edit = _waiting(conn, submission_id) if row is not None else None
        if edit is None:
            return None
        _decide(conn, edit, "denied", reason)
    return _review_row(row, edit, status="denied", deny_reason=reason, reviewed_at=drinks._utcnow())


def close_waiting(conn, submission_id: str) -> None:
    """End the waiting edit of a drink that is being revoked."""
    edit = _waiting(conn, submission_id)
    if edit is not None:
        _decide(conn, edit, "closed")


def drop_review_sheet(submission_id: str) -> None:
    """The stored sheet shows the recipe before the edit."""
    from .drink_review_sheet import REVIEW_SHEET_NAME

    (drinks._submissions_root() / submission_id / REVIEW_SHEET_NAME).unlink(missing_ok=True)


# --- review sheet text ---


def _shown(recipe: dict[str, Any], key: str) -> str:
    value = _comparable(recipe, key)
    if key == "wood":
        return next((name for name, code in drinks.WOOD_CODES.items() if code == value), str(value))
    if key == "glint":
        return "yes" if value else "no"
    if value is None:
        return "0" if key in ("cooking_time", "distill_runs", "distill_time", "age", "alcohol") else "none"
    if key == "ingredients":
        return ", ".join(f"{one.get('id')} x{one.get('amount')}" for one in value)
    if key == "effects":
        return ", ".join(
            one
            if isinstance(one, str)
            else f"{one.get('type') or one.get('name')} L{one.get('level', 1)} {one.get('duration', '?')}s"
            for one in value
        )
    if key == "lore":
        lines = [one if isinstance(one, dict) else {"text": str(one)} for one in value]
        return " / ".join(" ".join([str(one.get("text")), *(one.get("colours") or [])]) for one in lines)
    if isinstance(value, list):
        return " ".join(str(one) for one in value)
    return str(value)


def review_lines(edit) -> list[str]:
    """What the review sheet says about an edit: each changed value, then how often edits are used."""
    before, after = edit["recipe_before"], edit["recipe_after"]
    lines = [f"{_LABELS[key]}: {_shown(before, key)} -> {_shown(after, key)}" for key in recipe_changes(before, after)]
    since = drinks._utcnow() - USAGE_WINDOW
    with database.connect() as conn:
        used = conn.execute(
            """
            SELECT COUNT(*) FILTER (WHERE status = 'approved') AS approved,
                   COUNT(*) FILTER (WHERE status = 'denied') AS denied,
                   COUNT(*) FILTER (WHERE status = 'approved' AND reviewed_at >= %s) AS approved_recent,
                   COUNT(*) FILTER (WHERE status = 'denied' AND reviewed_at >= %s) AS denied_recent
            FROM drink_edits WHERE drink_id = %s
            """,
            (since, since, edit["drink_id"]),
        ).fetchone()
        by_player = conn.execute(
            "SELECT COUNT(*) AS n FROM drink_edits WHERE LOWER(player_uuid) = LOWER(%s) AND created_at >= %s",
            (edit["player_uuid"], since),
        ).fetchone()["n"]
    return [
        *lines,
        f"This drink's edits: {used['approved']} approved, {used['denied']} denied "
        f"(last 30 days: {used['approved_recent']} approved, {used['denied_recent']} denied)",
        f"This player's edits, all drinks, last 30 days: {by_player} including this one",
    ]
