"""Build the public Fishing guide from a private Main plugins snapshot."""
import argparse
from collections import defaultdict
from datetime import date
from fractions import Fraction
import json
from pathlib import Path
import re

import yaml

HERE = Path(__file__).parent
OUTPUT = HERE / "../../app/wiki/data/generated/fishing.json"
RODS = {"FISHING_ROD": "Iron", "STEEL_ROD": "Steel", "ABYSSALITE_ROD": "Abyssalite"}


def read(path):
    return yaml.safe_load(path.read_text(encoding="utf8")) or {}


def require(ok):
    if not ok:
        raise ValueError("Main's fishing rules changed. Review the private inputs before publishing.")


def outcomes(entries, groups, approved):
    # Split each group first. Keep even unlisted outcomes in the denominator.
    totals = defaultdict(Fraction)
    for entry in entries:
        target, value = entry.rsplit(":", 1)
        require(re.fullmatch(r"\+\d+(?:\.\d+)?", value))
        kind, sep, key = target.partition(":")
        require(not sep or kind == "group_total")
        members = groups[key] if sep else [target]
        require(members)
        for member in members:
            totals[member] += Fraction(value) / len(members)
    denominator = sum(totals.values())
    require(denominator > 0)
    by_name = defaultdict(lambda: defaultdict(Fraction))
    for member, weight in totals.items():
        if member in approved and weight:
            name, amount, game = approved[member]
            by_name[name, game][amount] += weight / denominator
    return [
        dict(name=name, game=game, amounts=sorted(parts, key=lambda a: int(a.split("–")[0])),
             percent=float(sum(parts.values()) * 100))
        for (name, game), parts in sorted(by_name.items())
    ]


def reward(item, key, seafood, catalogs):
    if key in seafood:
        require("events" not in item and "amount" not in item)
        return seafood[key]["origin"], "1"
    actions = item["events"]["success"]
    require(list(actions) == ["command_action"] and actions["command_action"]["type"] == "command")
    command, *extra = actions["command_action"]["value"]
    require(all(line.startswith("mmocore admin exp give ") for line in extra))
    match command.split():
        case ["give", "{player}", material, amount]:
            name = material.replace("_", " ").title()
            if material == "music_disc_creator_music_box":
                name = "Music Disc Creator (Music Box)"
        case ["mi", "give", kind, code, "{player}", amount, "0", "100", "0", "s"]:
            base = catalogs[kind][code]["base"]
            name = re.sub(r"<[^>]+>|&[0-9a-f]", "", base.get("name", base["material"].title()))
        case _:
            raise ValueError("Unexpected reward command")
    require(re.fullmatch(r"[1-9]\d*(?:-[1-9]\d*)?", amount))
    return name, amount.replace("-", "–")


def check_effects(effects, groups):
    for effect in effects.values():
        kind = effect["type"]
        if kind == "conditional":
            check_effects(effect["effects"], groups)
        elif kind == "group-mod":
            require(all(entry.partition(":")[0] not in groups for entry in effect["value"]))
        else:
            require(kind in {"wait-time", "wait-time-multiplier", "difficulty", "game-time",
                             "multiple-loot", "size-multiplier"})


def grouped_entries(entries):
    # Main labels each list with three comments. Never use them in the odds.
    headings = iter(("Fish", "Items", "Treasure"))
    category = None
    for entry in entries:
        if isinstance(entry, dict):
            category = next(headings, None)
            require(category and entry == {"heading": category})
        else:
            require(category is not None)
            yield category, entry
    require(next(headings, None) is None)


def generate(root):
    cf = root / "CustomFishing"
    content = cf / "contents"
    rules = read(cf / "config.yml")["mechanics"]
    default = rules["global-loot-property"]["disable-game"]
    require(default is True)
    items, groups = {}, defaultdict(list)
    for path in (content / "item").rglob("*.yml"):
        for key, item in read(path).items():
            require(key not in items)
            items[key] = item
            for group in item.get("group", []):
                groups[group].append(key)
    seafood = read(root / "Cooking/custom-fishing.yml")["catches"]
    catalogs = {kind: read(root / f"MMOItems/item/{kind.lower()}.yml")
                for kind in ("CURRENCY", "LOOT", "MATERIALS", "MUSIC")}
    public = read(HERE / "public.yml")
    approved = {}
    for key, name in public["items"].items():
        item = items[key]
        actual, amount = reward(item, key, seafood, catalogs)
        require(actual == name)
        approved[key] = name, amount, not item.get("disable-game", default)
    pools = {}
    active_groups = set()
    categories = {}
    source = (cf / "loot-conditions.yml").read_text(encoding="utf8")
    # Keep only the approved heading names. Discard the rest of each comment.
    tagged = re.sub(r"^( +)#(Fish|Items|Treasure)\b.*$", r"\1- heading: \2", source, flags=re.MULTILINE)
    for table in yaml.safe_load(tagged).values():
        rods = table["conditions"]["rod"]
        if not set(rods).intersection(RODS):
            continue
        rod = RODS[rods[0]]
        require(table["conditions"] == {"in-water": True, "rod": [rods[0]]} and not table["list"])
        for section in table["sub-groups"].values():
            biomes = section["conditions"]["biome"]
            require(list(section["conditions"]) == ["biome"])
            labels = tuple(b.removeprefix("minecraft:").replace("_", " ").title() for b in biomes)
            require(set(labels) <= set(public["biomes"]))
            choices = pools.setdefault(labels, {})
            require(rod not in choices)
            entries = []
            for category, entry in grouped_entries(section["list"]):
                entries.append(entry)
                target = entry.rsplit(":", 1)[0]
                members = groups[target[12:]] if target.startswith("group_total:") else [target]
                for member in members:
                    active_groups.update(items[member].get("group", []))
                    if member in approved:
                        name = approved[member][0]
                        # Inland biome drops occupy the first slot instead of fish.
                        label = "Local finds" if category == "Fish" and target.endswith("_blocks") else category
                        require(categories.setdefault(name, label) == label)
            choices[rod] = outcomes(entries, groups, approved)
    labels = [label for pool in pools for label in pool]
    require(len(labels) == len(set(labels)) and set(labels) == set(public["biomes"]))
    check_effects(rules["global-effects"], active_groups)
    for folder in ("rod", "hook", "enchant", "equipment", "bait", "totem", "util"):
        for path in (content / folder).rglob("*.yml"):
            for key, gear in read(path).items():
                if folder == "rod" and key not in RODS:
                    continue
                check_effects(gear.get("effects", {}), active_groups)
    rewards = {}
    result = []
    for biomes, choices in pools.items():
        require(choices.keys() == set(RODS.values()))
        rates = {}
        for rod, rows in choices.items():
            rates[rod] = {}
            for row in rows:
                name = row["name"]
                details = dict(category=categories[name], game=row["game"], amounts=row["amounts"])
                require(rewards.setdefault(name, details) == details and name not in rates[rod])
                rates[rod][name] = row["percent"]
        result.append(dict(biomes=biomes, rods=rates))
    return dict(rewards=rewards, pools=result)


def check_snapshot(data, path):
    # Compare as JSON so repository formatting is immaterial.
    if json.loads(path.read_text(encoding="utf8")) != json.loads(json.dumps(data)):
        raise ValueError("Stale fishing guide")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("plugins", type=Path)
    parser.add_argument("--verified", type=date.fromisoformat, required=True)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    data = dict(verified=args.verified.isoformat(), **generate(args.plugins))
    if args.check:
        check_snapshot(data, OUTPUT)
    else:
        OUTPUT.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf8")


if __name__ == "__main__":
    main()
