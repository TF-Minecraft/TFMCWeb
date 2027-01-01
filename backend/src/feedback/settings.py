"""The feedback box's settings, read from the environment on every use.

FEEDBACK_OPEN=1 opens the form. FEEDBACK_EXCLUDED_ACCOUNTS holds the website account ids
left out of the staff list and of "all staff", or `none`. The form stays shut until that
is set, so it can't open with someone listed by mistake. A branch preview is open by default.
FEEDBACK_AGENT_ACCOUNT is the website account id the agent command reads as.
"""
from __future__ import annotations

import os
import re

_IDS = re.compile(r"\d{1,18}(\s*,\s*\d{1,18})*")


def _value(name: str) -> str:
    return os.environ.get(name, "").strip()


def _preview() -> bool:
    return bool(_value("SIGN_IN_SITE"))


def excluded_accounts() -> frozenset[int] | None:
    """Account ids to leave out; None when the setting is missing or can't be read."""
    raw = _value("FEEDBACK_EXCLUDED_ACCOUNTS")
    if raw.lower() == "none" or (not raw and _preview()):
        return frozenset()
    if not _IDS.fullmatch(raw):
        return None
    return frozenset(int(part) for part in raw.split(","))


def is_open() -> bool:
    wanted = _value("FEEDBACK_OPEN")
    return (wanted == "1" or (not wanted and _preview())) and excluded_accounts() is not None


def agent_account() -> int | None:
    raw = _value("FEEDBACK_AGENT_ACCOUNT")
    return int(raw) if re.fullmatch(r"\d{1,18}", raw) else None
