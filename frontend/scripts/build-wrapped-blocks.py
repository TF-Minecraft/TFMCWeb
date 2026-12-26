"""Pack Minecraft's own block models for Wrapped: public/wrapped/blocks.json and blocks.png.

    python scripts/build-wrapped-blocks.py <client jar's assets/minecraft folder>

Each block is drawn as it stands in the world: crops full grown, tall plants
whole, everything else in its plainest state. A face's `uv` counts in
sixteenths of the whole picture, as a model's does in one texture.
"""
import json
import re
import sys
from pathlib import Path

from PIL import Image

ASSETS = Path(sys.argv[1])
OUT = Path(__file__).resolve().parent.parent / "public" / "wrapped"
SIZE = 1024  # The packed picture, in pixels.

# What the biome would colour. TFMC's map is mostly temperate.
GRASS, FOLIAGE = "#91bd59", "#77ab2f"
# Only these: the game leaves cherry, azalea and pale oak leaves as they are painted.
TINTS = {**dict.fromkeys(["grass_block", "short_grass", "tall_grass", "fern", "large_fern", "potted_fern", "bush", "sugar_cane",
                          "pink_petals", "wildflowers"], GRASS),
         **dict.fromkeys(["oak_leaves", "jungle_leaves", "acacia_leaves", "dark_oak_leaves", "mangrove_leaves", "vine"], FOLIAGE),
         "water_cauldron": "#3f76e4", "spruce_leaves": "#619961", "birch_leaves": "#80a755", "redstone_wire": "#e02010", "lily_pad": "#208030",
         "leaf_litter": "#a5703c", "attached_melon_stem": "#e0c71c", "attached_pumpkin_stem": "#e0c71c",
         "melon_stem": "#e0c71c", "pumpkin_stem": "#e0c71c"}
# Blocks the game draws from an entity's picture instead of a model: (from, to, top left of the box's net).
CHEST = [([1, 0, 1], [15, 10, 15], (0, 19)), ([1, 10, 1], [15, 14, 15], (0, 0)), ([7, 8, 15], [9, 12, 16], (0, 0))]
HEAD = [([4, 0, 4], [12, 8, 12], (0, 0))]
ENTITIES = {"chest": ("chest/normal", CHEST, True), "trapped_chest": ("chest/trapped", CHEST, True),
            "ender_chest": ("chest/ender", CHEST, True), "zombie_head": ("zombie/zombie", HEAD, False)}
# On TFMC these can be anything: a head wears its owner's skin, and custom blocks are note blocks underneath.
UNKNOWN = {"player_head", "player_wall_head", "note_block"}


def read(kind: str, name: str) -> dict:
    path = ASSETS / kind / f"{name.split(':')[-1]}.json"
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}


def model(name: str) -> tuple[list, dict]:
    """A model's elements and textures, with its parents' where it has none of its own."""
    elements, textures = None, {}
    while name:
        data = read("models", name)
        textures = {**data.get("textures", {}), **textures}
        elements = elements if elements is not None else data.get("elements")
        name = data.get("parent")
    return elements or [], textures


def state_of(key: str) -> dict:
    return dict(part.split("=") for part in key.split(",") if "=" in part)


def plainness(key: str) -> tuple:
    """Sorts first the state a block is best known in."""
    state = state_of(key)
    grown = -max([int(state[k]) for k in ("age", "stage", "level", "moisture", "eggs", "pickles") if state.get(k, "").isdigit()] or [0])
    wanted = {"axis": "y", "facing": "south", "half": "lower", "type": "bottom", "face": "floor", "shape": "straight"}
    off = sum(state[k] != v for k, v in wanted.items() if k in state)
    return grown, off, sum(v == "true" for v in state.values()), key


def pick(chosen) -> str:
    return (chosen[0] if isinstance(chosen, list) else chosen)["model"]


def holds(when: dict, value: str) -> bool:
    """Whether a part shows on a block standing alone, where every side has this `value`."""
    if "OR" in when:
        return any(holds(each, value) for each in when["OR"])
    if "AND" in when:
        return all(holds(each, value) for each in when["AND"])
    return all(value in str(want).split("|") for want in when.values())


def models_of(block: str, states: dict) -> list[tuple[str, int]]:
    """The models that make up a block, each with how high it sits."""
    if variants := states.get("variants"):
        best = min(variants, key=plainness)
        found = [(pick(variants[best]), 0)]
        if state_of(best).get("half") == "lower":
            upper = ",".join("half=upper" if part == "half=lower" else part for part in best.split(","))
            if upper in variants:
                found.append((pick(variants[upper]), 16))
        return found
    parts = states.get("multipart", [])
    # Alone, a fence or wall is only a post: show the piece you hold.
    if parts and read("models", f"block/{block}_inventory"):
        return [(f"block/{block}_inventory", 0)]
    value = "none" if block == "redstone_wire" else "true" if "mushroom" in block or block.endswith(("_pane", "_bars")) else "false"
    found = [(pick(part["apply"]), 0) for part in parts if "when" not in part or holds(part["when"], value)]
    return found or [(pick(part["apply"]), 0) for part in parts[:1]]


class Sheet:
    """Textures side by side, each once."""

    def __init__(self) -> None:
        self.image = Image.new("RGBA", (SIZE, SIZE))
        self.places: dict[str, tuple[int, int, int, int, bool]] = {}
        self.x = self.y = self.row = 0

    def place(self, path: str) -> tuple[int, int, int, int, bool]:
        if path not in self.places:
            texture = Image.open(ASSETS / "textures" / f"{path}.png").convert("RGBA")
            # An animated texture is a strip; its first frame will do.
            texture = texture.crop((0, 0, texture.width, min(texture.width, texture.height)))
            w, h = texture.size
            if self.x + w + 2 > SIZE:
                self.x, self.y, self.row = 0, self.y + self.row, 0
            # Its own edge once more all round: smoothed outlines read a little past it.
            for dx, dy in [(0, 0), (2, 0), (0, 2), (2, 2), (1, 0), (0, 1), (2, 1), (1, 2), (1, 1)]:
                self.image.paste(texture, (self.x + dx, self.y + dy))
            clear = sum(texture.getchannel("A").histogram()[8:248]) > w * h / 2
            self.places[path] = (self.x + 1, self.y + 1, w, h, clear)
            self.x, self.row = self.x + w + 2, max(self.row, h + 2)
        return self.places[path]


sheet = Sheet()


def packed(path: str, uv: list[float], unit: float) -> list[float]:
    """`uv` in one texture, `unit` to its whole width, as sixteenths of the sheet; a hair inside, so no neighbour shows."""
    x, y, w, h, _ = sheet.place(path)
    inside = [0.01 if a <= b else -0.01 for a, b in ((uv[0], uv[2]), (uv[1], uv[3]))]
    pixels = [x + uv[0] / unit * w + inside[0], y + uv[1] / unit * h + inside[1],
              x + uv[2] / unit * w - inside[0], y + uv[3] / unit * h - inside[1]]
    return [round(value / SIZE * 16, 5) for value in pixels]


def natural(side: str, a: list, b: list) -> list[float]:
    """The part of the texture a face shows when its model does not say."""
    return {"down": [a[0], 16 - b[2], b[0], 16 - a[2]], "up": [a[0], a[2], b[0], b[2]],
            "north": [16 - b[0], 16 - b[1], 16 - a[0], 16 - a[1]], "south": [a[0], 16 - b[1], b[0], 16 - a[1]],
            "west": [a[2], 16 - b[1], b[2], 16 - a[1]], "east": [16 - b[2], 16 - b[1], 16 - a[2], 16 - a[1]]}[side]


def from_models(block: str, states: dict) -> dict | None:
    out, clear = [], False
    for name, up in models_of(block, states):
        elements, textures = model(name)
        for element in elements:
            faces = {}
            for side, face in element["faces"].items():
                texture = face["texture"]
                # A name without a folder points at another of the model's textures, with or without its #.
                while texture and "/" not in texture:
                    texture = textures.get(texture.lstrip("#"))
                    texture = texture.get("sprite") if isinstance(texture, dict) else texture
                if not texture:
                    continue
                path = texture.split(":")[-1]
                clear = clear or sheet.place(path)[4]
                faces[side] = {"uv": packed(path, face.get("uv") or natural(side, element["from"], element["to"]), 16), "texture": "#0"}
                if face.get("rotation"):
                    faces[side]["rotation"] = face["rotation"]
                if "tintindex" in face and block in TINTS:
                    faces[side]["tint"] = TINTS[block]
            part = {"from": [element["from"][0], element["from"][1] + up, element["from"][2]],
                    "to": [element["to"][0], element["to"][1] + up, element["to"][2]], "faces": faces}
            if turn := element.get("rotation"):
                if turn.get("angle"):
                    x, y, z = turn["origin"]
                    part["rotation"] = {"angle": turn["angle"], "axis": turn["axis"], "origin": [x, y + up, z]}
            if faces:
                out.append(part)
    return {"elements": out, **({"clear": True} if clear else {})} if out else None


def from_entity(picture: str, boxes: list, upside_down: bool) -> dict:
    out = []
    for a, b, (u, v) in boxes:
        w, h, d = (b[i] - a[i] for i in range(3))
        net = {"down": (u + d, v, w, d), "up": (u + d + w, v, w, d), "west": (u, v + d, d, h), "south": (u + d, v + d, w, h),
               "east": (u + d + w, v + d, d, h), "north": (u + 2 * d + w, v + d, w, h)}
        if not upside_down:
            net["up"], net["down"] = net["down"], net["up"]
        faces = {}
        for side, (x, y, wide, high) in net.items():
            uv = [x, y + high, x + wide, y] if upside_down else [x, y, x + wide, y + high]
            faces[side] = {"uv": packed(f"entity/{picture}", uv, 64), "texture": "#0"}
        out.append({"from": a, "to": b, "faces": faces})
    return {"elements": out}


blocks = {}
for path in sorted((ASSETS / "blockstates").glob("*.json")):
    block = path.stem
    if block in UNKNOWN:
        continue
    if block in ENTITIES:
        blocks[block] = from_entity(*ENTITIES[block])
    elif made := from_models(block, json.loads(path.read_text(encoding="utf-8"))):
        blocks[block] = made
if sheet.y + sheet.row > SIZE:
    sys.exit("The textures no longer fit: raise SIZE.")
(OUT / "blocks.json").write_text(re.sub(r"(\d)\.0\b", r"\1", json.dumps(blocks, separators=(",", ":"))), encoding="utf-8")
sheet.image.save(OUT / "blocks.png", optimize=True)
print(len(blocks), "blocks,", len(sheet.places), "textures, down to", sheet.y + sheet.row, "of", SIZE)
