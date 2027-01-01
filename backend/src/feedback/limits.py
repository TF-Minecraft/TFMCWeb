"""Limits on the public feedback route, held in memory only.

A visitor is known by an HMAC of their address under a key made at start-up, so the
address itself is never kept and the hashes mean nothing after a restart.
"""
from __future__ import annotations

import hashlib
import hmac
import secrets
import threading
import time
from ipaddress import IPv6Address, ip_address

from fastapi import Request

# action -> (how many, in how many seconds), for one visitor.
VISITOR = {"send": (6, 3600.0), "answer": (20, 3600.0), "lookup": (60, 3600.0), "staff": (60, 3600.0)}
# Everything written through the form, by everyone together.
SITE_WRITES = (80, 3600.0)
MAX_VISITORS = 20_000

_key = secrets.token_bytes(32)
_lock = threading.Lock()
_visitors: dict[bytes, list[float]] = {}
_site: list[float] = []


class TooMany(Exception):
    """`visitor` when this visitor is over a limit, `site` when the whole form is."""


def _address(value: str | None):
    try:
        address = ip_address((value or "").strip())
    except ValueError:
        return None
    return getattr(address, "ipv4_mapped", None) or address


def client_address(request: Request) -> str:
    """The visitor's address as our own proxy reports it.

    nginx always overwrites X-Real-IP, and takes the address from Cloudflare's header only
    when the connection comes from Cloudflare. CF-Connecting-IP on its own can be typed in
    by anyone who reaches nginx directly, so it only counts behind the local tunnel, where
    X-Real-IP is the machine itself, or with no X-Real-IP at all (previews, local runs).
    """
    real = _address(request.headers.get("x-real-ip"))
    if real is None or real.is_loopback:
        real = _address(request.headers.get("cf-connecting-ip")) or real
    if real is None:
        real = _address(request.client.host if request.client else None)
    if real is None:
        return "unknown"
    if isinstance(real, IPv6Address):  # one household gets a whole /64
        return real.exploded[:19]
    return str(real)


def _forget_old(now: float) -> None:
    longest = max(window for _, window in VISITOR.values())
    for key in [key for key, times in _visitors.items() if not times or times[-1] <= now - longest]:
        del _visitors[key]


def check(action: str, address: str) -> None:
    """Count one use, or raise TooMany."""
    count, window = VISITOR[action]
    key = hmac.new(_key, f"{action}|{address}".encode(), hashlib.sha256).digest()
    now = time.monotonic()
    with _lock:
        _forget_old(now)
        mine = [t for t in _visitors.get(key, ()) if t > now - window]
        if len(mine) >= count:
            _visitors[key] = mine
            raise TooMany("visitor")
        if action in ("send", "answer"):
            _site[:] = [t for t in _site if t > now - SITE_WRITES[1]]
            if len(_site) >= SITE_WRITES[0]:
                raise TooMany("site")
            _site.append(now)
        if key not in _visitors and len(_visitors) >= MAX_VISITORS:
            del _visitors[next(iter(_visitors))]
        _visitors[key] = [*mine, now]


def reset() -> None:
    with _lock:
        _visitors.clear()
        _site.clear()
