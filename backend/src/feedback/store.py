"""Feedback messages, who may read them and what is waiting.

Every staff read goes through `_MINE`: the account was on the message's list when it was
sent, and it still has a staff role. An anonymous sender's text also stays out of every
staff read until 09:00 UTC on the day after it was sent, so its arrival can't be matched
to the visitor log. Only dates are stored. Nothing here writes to the staff audit log: staff
who weren't picked can read that log, and a row would tell them a message exists.
"""
from __future__ import annotations

import hashlib
import hmac
import secrets
import unicodedata
from datetime import date, datetime, timedelta, timezone

from src import database
from src.auth import roles
from src.feedback import settings

KINDS = ("bug", "idea", "question", "complaint")
SENDERS = ("anonymous", "typed", "linked")
TEXT_MAX = 4000
PLACE_MAX = 200
STEPS_MAX = 2000
MAX_ANSWERS = 50
DELAY = timedelta(hours=9)
CLOSED_DAYS = 90
IDLE_MONTHS = 6
LIST_LIMIT = 1000

# No 0/O, 1/I/L: the code is often written down. 20 of these are about 99 bits.
_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
CODE_LENGTH = 20
# Invisible marks that reorder text on screen.
_REORDER = dict.fromkeys([*range(0x202A, 0x202F), *range(0x2066, 0x206A), 0x200E, 0x200F])

# Names a staff account to the form without showing its id; new at every start.
_pick_key = secrets.token_bytes(32)

STAFF_ROLES = [role for role in roles.ROLES if roles.is_staff(role)]


class FeedbackError(Exception):
    def __init__(self, code: str, status: int = 400):
        super().__init__(code)
        self.code = code
        self.status = status


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _today() -> date:
    return _now().date()


def _cutoff() -> date:
    """Anonymous text sent before this date is out. It moves on at 09:00 UTC."""
    return (_now() - DELAY).date()


# --------------------
# Input
# --------------------

def clean(value, limit: int, *, required: bool = True) -> str | None:
    """Plain text Postgres can store, or FeedbackError before it gets anywhere near a query:
    an error raised by the database could put the text in its log."""
    if value is None:
        value = ""
    if not isinstance(value, str):
        raise FeedbackError("bad_request")
    text = value.replace("\r\n", "\n").replace("\r", "\n").translate(_REORDER)
    if any(unicodedata.category(ch) == "Cs" for ch in text):
        raise FeedbackError("bad_request")
    text = "".join(ch for ch in text if ch in "\n\t" or unicodedata.category(ch) != "Cc").strip()
    if len(text) > limit:
        raise FeedbackError("too_long")
    if not text:
        if required:
            raise FeedbackError("empty")
        return None
    return text


def normalise_code(code) -> str | None:
    if not isinstance(code, str) or len(code) > 64:
        return None
    plain = "".join(ch for ch in code.upper() if ch not in "- \t\n")
    return plain if len(plain) == CODE_LENGTH and all(ch in _ALPHABET for ch in plain) else None


def _hash(code: str) -> str:
    return hashlib.sha256(code.encode()).hexdigest()


# --------------------
# Staff
# --------------------

def _staff(conn) -> dict[str, int]:
    """Minecraft name -> account id for everyone a player may send to.

    Staff with no linked Minecraft name can't be shown, so they don't get messages either:
    "all staff" is exactly the list the player sees.
    """
    excluded = settings.excluded_accounts()
    if excluded is None:
        raise FeedbackError("feedback_closed", 503)
    rows = conn.execute(
        """
        SELECT u.id, l.minecraft_name AS name
        FROM users u JOIN discord_links l ON l.discord_user_id = u.discord_user_id
        WHERE u.role = ANY(%s) AND NOT u.placeholder AND l.minecraft_name <> ''
        ORDER BY lower(l.minecraft_name), u.id
        """,
        (STAFF_ROLES,),
    ).fetchall()
    return {row["name"]: row["id"] for row in rows if row["id"] not in excluded}


def _pick_id(name: str, user_id: int) -> str:
    """Stands for this name on this account, so a name that moves to another account is refused."""
    return hmac.new(_pick_key, f"{user_id}|{name}".encode(), hashlib.sha256).hexdigest()[:24]


def staff_list() -> list[dict]:
    with database.connect() as conn:
        return [{"id": _pick_id(name, user_id), "name": name} for name, user_id in _staff(conn).items()]


def _readers(conn, picked: list[str] | None) -> list[int]:
    staff = _staff(conn)
    if picked is None:
        if not staff:
            raise FeedbackError("no_staff", 503)
        return list(staff.values())
    # Someone who left the list since the page loaded is refused, never swapped for others.
    by_id = {_pick_id(name, user_id): user_id for name, user_id in staff.items()}
    if not picked or any(not isinstance(pick, str) or pick not in by_id for pick in picked):
        raise FeedbackError("staff_changed", 409)
    return list({by_id[pick] for pick in picked})


# --------------------
# The sender's side
# --------------------

def send(*, code, kind: str, text, place=None, steps=None, picked: list[str] | None,
         sender_kind: str = "anonymous", sender_name: str | None = None) -> None:
    """Store one message. `picked` None means all staff.

    The sender's browser makes the reply code, so it still has it when the answer to this
    request gets lost, and sending the same message again with the same code stores nothing new.
    """
    plain = normalise_code(code)
    if plain is None:
        raise FeedbackError("bad_request")
    if kind not in KINDS or sender_kind not in SENDERS:
        raise FeedbackError("bad_request")
    if (sender_kind == "anonymous") != (sender_name is None):
        raise FeedbackError("bad_request")
    text = clean(text, TEXT_MAX)
    place = clean(place, PLACE_MAX, required=False) if kind == "bug" else None
    steps = clean(steps, STEPS_MAX, required=False) if kind == "bug" else None
    message_id, today = secrets.token_hex(8), _today()
    with database.connect() as conn:
        database.advisory_lock(conn, f"feedback:code:{_hash(plain)}")
        earlier = conn.execute(
            "SELECT m.kind, e.body FROM feedback_messages m JOIN feedback_entries e ON e.message_id = m.id AND e.seq = 1 "
            "WHERE m.code_hash = %s", (_hash(plain),)).fetchone()
        if earlier is not None:
            if (earlier["kind"], earlier["body"]) != (kind, text):
                raise FeedbackError("bad_request")
            return
        readers = _readers(conn, picked)
        conn.execute(
            """
            INSERT INTO feedback_messages (id, kind, audience, sender_kind, sender_name, place, steps,
                                           code_hash, sent_on, last_activity_on)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (message_id, kind, "all" if picked is None else "picked", sender_kind, sender_name, place, steps,
             _hash(plain), today, today),
        )
        _add_entry(conn, message_id, "sender", text)
        conn.execute("INSERT INTO feedback_readers (message_id, user_id) SELECT %s, unnest(%s::bigint[])",
                     (message_id, readers))


def _add_entry(conn, message_id: str, author: str, body: str, staff_user_id: int | None = None) -> None:
    conn.execute(
        """
        INSERT INTO feedback_entries (message_id, seq, author, staff_user_id, sent_on, body)
        SELECT %s, coalesce(max(seq), 0) + 1, %s, %s, %s, %s FROM feedback_entries WHERE message_id = %s
        """,
        (message_id, author, staff_user_id, _today(), body, message_id),
    )


def _by_code(conn, code, *, lock: bool = False) -> dict:
    plain = normalise_code(code)
    row = None
    if plain is not None:
        row = conn.execute(
            f"SELECT * FROM feedback_messages WHERE code_hash = %s{' FOR UPDATE' if lock else ''}", (_hash(plain),),
        ).fetchone()
    if row is None:
        raise FeedbackError("code_not_found", 404)
    return row


def _has_reader(conn, message_id: str) -> bool:
    return conn.execute(
        "SELECT 1 FROM feedback_readers r JOIN users u ON u.id = r.user_id "
        "WHERE r.message_id = %s AND u.role = ANY(%s) LIMIT 1", (message_id, STAFF_ROLES),
    ).fetchone() is not None


def _closed(conn, message: dict) -> bool:
    """Closed for the sender too, unless an answer that was held back is out and opens it again."""
    return message["closed_on"] is not None and (message["spam"] or conn.execute(
        f"SELECT 1 FROM ({_VISIBLE}) v WHERE v.message_id = %(id)s AND v.author = 'sender' AND v.seq > %(handled)s",
        _params(id=message["id"], handled=message["handled_seq"])).fetchone() is None)


def _sender_view(conn, message: dict) -> dict:
    entries = conn.execute(
        "SELECT author, sent_on, body FROM feedback_entries WHERE message_id = %s ORDER BY seq", (message["id"],),
    ).fetchall()
    return {
        "kind": message["kind"],
        "sent_on": message["sent_on"].isoformat(),
        "place": message["place"],
        "steps": message["steps"],
        "closed": _closed(conn, message),
        "delayed": message["sender_kind"] == "anonymous",
        "has_reader": _has_reader(conn, message["id"]),
        "entries": [{"from": e["author"], "on": e["sent_on"].isoformat(), "text": e["body"]} for e in entries],
    }


def look_up(code) -> dict:
    """The conversation for a code. Reading leaves no trace, so staff can't see that it happened."""
    with database.transaction(read_only=True) as conn:
        return _sender_view(conn, _by_code(conn, code))


def answer(code, text) -> dict:
    text = clean(text, TEXT_MAX)
    with database.connect() as conn:
        message = _by_code(conn, code, lock=True)
        if _closed(conn, message):
            raise FeedbackError("closed", 409)
        if not _has_reader(conn, message["id"]):
            raise FeedbackError("no_reader", 409)
        last = conn.execute("SELECT author, body, sent_on FROM feedback_entries "
                            "WHERE message_id = %s ORDER BY seq DESC LIMIT 1",
                            (message["id"],)).fetchone()
        if (last["author"], last["body"], last["sent_on"]) == ("sender", text, _today()):  # sent again after a lost reply
            return _sender_view(conn, message)
        sent = conn.execute("SELECT count(*) AS n FROM feedback_entries WHERE message_id = %s AND author = 'sender'",
                            (message["id"],)).fetchone()["n"]
        if sent > MAX_ANSWERS:
            raise FeedbackError("too_many_answers", 409)
        _add_entry(conn, message["id"], "sender", text)
        conn.execute("UPDATE feedback_messages SET last_activity_on = %s, closed_on = NULL, closed_by = NULL WHERE id = %s",
                     (_today(), message["id"]))
        return _sender_view(conn, message)


# --------------------
# The staff side
# --------------------

# The entries staff can see now.
_VISIBLE = """
    SELECT e.* FROM feedback_entries e JOIN feedback_messages em ON em.id = e.message_id
    WHERE e.author = 'staff' OR em.sender_kind <> 'anonymous' OR e.sent_on < %(cutoff)s
"""
# The one access rule. Everything staff, the agent command and the notices read starts here.
_MINE = f"""
    SELECT m.*, r.user_id AS reader_id, u.discord_user_id AS reader_discord_id,
           EXISTS (SELECT 1 FROM ({_VISIBLE}) v
                   WHERE v.message_id = m.id AND v.author = 'sender' AND v.seq > m.handled_seq) AS waiting
    FROM feedback_messages m
    JOIN feedback_readers r ON r.message_id = m.id
    JOIN users u ON u.id = r.user_id AND u.role = ANY(%(staff)s)
    WHERE EXISTS (SELECT 1 FROM ({_VISIBLE}) v WHERE v.message_id = m.id AND v.seq = 1)
"""
# An answer that was still held back when staff closed the message opens it again once it is out;
# reopen_waiting() then stores that.
_OPEN = "(closed_on IS NULL OR (NOT spam AND waiting))"


def _params(**more) -> dict:
    return {"staff": STAFF_ROLES, "cutoff": _cutoff(), **more}


def _summary(row: dict) -> dict:
    return {
        "id": row["id"],
        "kind": row["kind"],
        "sent_on": row["sent_on"].isoformat(),
        "status": "waiting" if row["open"] and row["waiting"] else "open" if row["open"] else
                  "spam" if row["spam"] else "closed",
    }


def inbox(conn, user_id: int, *, closed: bool | None = None) -> list[dict]:
    """The messages this account may read, newest first; `closed` None means open and closed."""
    where = "" if closed is None else f"AND {'NOT ' if closed else ''}{_OPEN}"
    rows = conn.execute(
        f"SELECT mine.*, {_OPEN} AS open FROM ({_MINE}) mine WHERE reader_id = %(reader)s {where} "
        "ORDER BY waiting DESC, sent_on DESC, id LIMIT %(limit)s",
        _params(reader=user_id, limit=LIST_LIMIT),
    ).fetchall()
    return [_summary(row) for row in rows]


def _readable(conn, user_id: int, message_id: str, *, lock: bool = False) -> dict:
    if lock:
        # The role first, as staff changes lock accounts before anything else.
        conn.execute("SELECT 1 FROM users WHERE id = %s FOR SHARE", (user_id,))
        conn.execute("SELECT 1 FROM feedback_messages WHERE id = %s FOR UPDATE", (message_id,))
    row = conn.execute(
        f"SELECT mine.*, {_OPEN} AS open FROM ({_MINE}) mine WHERE reader_id = %(reader)s AND id = %(id)s",
        _params(reader=user_id, id=message_id),
    ).fetchone()
    if row is None:  # also when it exists but isn't theirs, or isn't out yet
        raise FeedbackError("message_not_found", 404)
    return row


def detail(conn, user_id: int, message_id: str) -> dict:
    row = _readable(conn, user_id, message_id)
    entries = conn.execute(
        f"""
        SELECT v.seq, v.author, v.sent_on, v.body, l.minecraft_name
        FROM ({_VISIBLE}) v
        LEFT JOIN users su ON su.id = v.staff_user_id
        LEFT JOIN discord_links l ON l.discord_user_id = su.discord_user_id
        WHERE v.message_id = %(id)s ORDER BY v.seq
        """,
        _params(id=message_id),
    ).fetchall()
    return {
        **_summary(row),
        "audience": row["audience"],
        "sender_kind": row["sender_kind"],
        "sender_name": row["sender_name"],
        "place": row["place"],
        "steps": row["steps"],
        # `verified` only for what the signed-in account itself sent: whoever has the code can answer.
        "entries": [{
            "from": e["author"],
            "name": (e["minecraft_name"] or "Staff") if e["author"] == "staff" else None,
            "verified": e["author"] == "sender" and e["seq"] == 1 and row["sender_kind"] == "linked",
            "on": e["sent_on"].isoformat(),
            "text": e["body"],
        } for e in entries],
    }


_HANDLED = f"""
    handled_seq = (SELECT max(v.seq) FROM ({_VISIBLE}) v WHERE v.message_id = %(id)s AND v.author = 'sender')
"""


def reply(user_id: int, message_id: str, text) -> dict:
    """Answer the sender. A reply to a closed message opens it again."""
    text = clean(text, TEXT_MAX)
    with database.connect() as conn:
        _readable(conn, user_id, message_id, lock=True)
        _add_entry(conn, message_id, "staff", text, user_id)
        conn.execute(
            f"UPDATE feedback_messages SET last_activity_on = %(today)s, closed_on = NULL, closed_by = NULL, "
            f"spam = false, {_HANDLED} WHERE id = %(id)s", _params(id=message_id, today=_today()))
        return detail(conn, user_id, message_id)


def close(user_id: int, message_id: str, *, spam: bool = False) -> dict:
    with database.connect() as conn:
        _readable(conn, user_id, message_id, lock=True)
        conn.execute(
            f"UPDATE feedback_messages SET closed_on = %(today)s, closed_by = %(reader)s, spam = %(spam)s, {_HANDLED} "
            "WHERE id = %(id)s", _params(id=message_id, today=_today(), reader=user_id, spam=spam))
        return detail(conn, user_id, message_id)


# --------------------
# Discord notices
# --------------------

# New text since the day a target was last told. A notice on day D covers what was sent before D,
# so no time of day is needed, and it is the same 09:00 UTC rule the inbox follows.
_NEWS = f"""
    SELECT CASE WHEN mine.audience = 'all' THEN 'channel' ELSE mine.reader_discord_id END AS target,
           count(DISTINCT mine.id) AS count
    FROM ({_MINE}) mine
    JOIN feedback_entries e ON e.message_id = mine.id AND e.author = 'sender'
                           AND e.seq > mine.handled_seq AND e.sent_on < %(cutoff)s
    LEFT JOIN feedback_notices n
           ON n.target = CASE WHEN mine.audience = 'all' THEN 'channel' ELSE mine.reader_discord_id END
    WHERE {_OPEN} AND (n.last_on IS NULL OR (n.last_on < %(cutoff)s AND e.sent_on >= n.last_on))
    GROUP BY 1
"""


def notices() -> dict[str, int]:
    """How many messages have news, per target: 'channel' for messages to all staff, or the
    Discord id of each picked staff member. Counts only."""
    with database.transaction(read_only=True) as conn:
        return {row["target"]: row["count"] for row in conn.execute(_NEWS, _params()).fetchall()}


def notice_count(target: str) -> dict:
    """The count for one target, and the day it reaches up to."""
    until = _cutoff()  # before counting, so a new day starting in between is announced again, not lost
    return {"count": notices().get(target, 0), "until": until.isoformat()}


def notice_sent(target: str, until: date) -> None:
    """The bot told `target` about everything up to `until`; no more until the next day."""
    if target not in notices():
        return
    with database.connect() as conn:
        conn.execute(
            "INSERT INTO feedback_notices (target, last_on) VALUES (%s, %s) "
            "ON CONFLICT (target) DO UPDATE SET last_on = greatest(feedback_notices.last_on, excluded.last_on)",
            (target, min(until, _cutoff())))


# --------------------
# Deletion
# --------------------

def reopen_waiting() -> int:
    """Open closed messages whose held-back answer is out now, so the sender can go on and the
    90 days don't run while staff still have something to read."""
    with database.connect() as conn:
        return conn.execute(
            f"UPDATE feedback_messages SET closed_on = NULL, closed_by = NULL WHERE id IN "
            f"(SELECT id FROM ({_MINE}) mine WHERE closed_on IS NOT NULL AND NOT spam AND waiting)", _params()).rowcount


def delete_expired() -> int:
    """Delete messages 90 days after they were closed, or after 6 months without activity,
    with their text, replies and reader list."""
    reopen_waiting()
    today = _today()
    with database.connect() as conn:
        return conn.execute(
            "DELETE FROM feedback_messages WHERE closed_on <= %s OR last_activity_on <= (%s - %s::interval)::date",
            (today - timedelta(days=CLOSED_DAYS), today, f"{IDLE_MONTHS} months"),
        ).rowcount
