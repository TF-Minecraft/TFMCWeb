"""The season's players as one picture of 8 by 8 skin faces, in an order that says nothing.

Pages point into it by number and never by player, and each player is in it once:
two tiles with one face would tell a reader which characters share a player.
"""
from __future__ import annotations

import hashlib
import io
import os
import time
from collections.abc import Iterable

import httpx
from PIL import Image

from src.auth.account_overview import clear_heads, head

SIDE = 8
ACROSS = 20
# Fewer than this could be guessed one by one.
FEWEST = 10
_PAUSE_SECONDS = 1.5
_ROUNDS = 12


def fetch(uuids: Iterable[str], folder: str) -> None:
    """Save the faces that are not in the folder yet. Mojang answers a few a minute, so this can take a while."""
    os.makedirs(folder, exist_ok=True)
    missing = [uuid for uuid in uuids if not os.path.exists(os.path.join(folder, f"{uuid}.png"))]
    with httpx.Client(timeout=8.0) as http:
        for _ in range(_ROUNDS):
            left = []
            for uuid in missing:
                if png := head(uuid, http):
                    with open(os.path.join(folder, f"{uuid}.png"), "wb") as out:
                        out.write(png)
                else:
                    left.append(uuid)
                time.sleep(_PAUSE_SECONDS)
            if not left or len(left) == len(missing):
                return
            # A refusal is remembered for a while; the next round should ask again.
            missing = left
            clear_heads()


def atlas(uuids: Iterable[str], folder: str, salt: str) -> tuple[bytes, dict[str, int]]:
    """The picture as a PNG, and each player's place in it."""
    found = [uuid for uuid in uuids if os.path.exists(os.path.join(folder, f"{uuid}.png"))]
    order = sorted(found, key=lambda uuid: hashlib.sha256(f"{salt}:{uuid}".encode()).digest())
    sheet = Image.new("RGB", (ACROSS * SIDE, max(1, -(-len(order) // ACROSS)) * SIDE))
    for place, uuid in enumerate(order):
        with Image.open(os.path.join(folder, f"{uuid}.png")) as face:
            small = face.convert("RGB").resize((SIDE, SIDE), Image.Resampling.NEAREST)
        sheet.paste(small, (place % ACROSS * SIDE, place // ACROSS * SIDE))
    out = io.BytesIO()
    sheet.save(out, format="PNG", optimize=True)
    return out.getvalue(), {uuid: place for place, uuid in enumerate(order)}


def met(people: dict | None, places: dict[str, int]) -> dict | None:
    """A player's `people` with anonymous faces instead of who they were."""
    if people is None:
        return None
    seen = sorted(places[uuid] for uuid in people.get("met_with") or [] if uuid in places)
    return {**{key: value for key, value in people.items() if key != "met_with"},
            "faces": seen if len(seen) >= FEWEST else []}
