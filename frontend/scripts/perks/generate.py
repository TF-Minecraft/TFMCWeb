"""Build the public perk list from a private Main plugins snapshot."""
import argparse
from datetime import date
import json
from pathlib import Path
import re

import yaml

HERE = Path(__file__).parent
OUTPUT = HERE / "../../app/wiki/data/generated/perks.json"
PROFESSIONS = ("crafter", "forager", "herborist")
# Every Main config folder that can check a perk. Daily tasks only ask for a perk, they never add to one.
READERS = ("AdvancedCrafting/ingredients.yml", "CompanionPets/config.yml", "CustomCrops/contents/crops",
           "GemInfusion/goldsmithing.yml", "GunsAndGadgets", "MMOItems/crafting-stations", "MMOItems/item",
           "TFMCCore/drops.yml", "VFBuilders/blueprints", "Woodworking/config.yml", "surgery/config.yml")
# Main's lock list has it, but parrots can't breed in Minecraft and the perk only allows breeding that already exists.
CANT_BREED = {"parrot"}
NODE = re.compile(r"\b(?:professions|mcpet)\.[a-z_0-9]+")


def read(path):
    return yaml.safe_load(path.read_text(encoding="utf8")) or {}


def require(ok, message):
    if not ok:
        raise ValueError(f"{message}. Review the perks on Main before publishing.")


def plain(text):
    return re.sub(r"<[^>]+>|[§&][0-9a-fk-or]|#[0-9a-fA-F]{6}", "", text).strip()


def title(key):
    return key.replace("_", " ").title()


class Main:
    def __init__(self, root, public):
        self.root, self.public = root, public
        self.catalogs, self.unlisted = {}, []
        self.readers, self.unlocks = {}, {}
        for name in READERS:
            path = root / name
            require(path.exists(), f"{name} is missing from the snapshot")
            for file in [path] if path.is_file() else sorted(path.rglob("*.yml")):
                self.scan(file, file.relative_to(root).as_posix())

    def item(self, kind, code):
        base = self.catalog(kind)[code.upper()]["base"]
        return plain(base.get("name") or title(base["material"].lower()))

    def catalog(self, kind):
        if kind not in self.catalogs:
            self.catalogs[kind] = read(self.root / f"MMOItems/item/{kind.lower()}.yml")
        return self.catalogs[kind]

    def output(self, output):
        if isinstance(output, dict):
            return self.item(output["type"], output["id"])
        found = re.match(r"vanilla\{type=(\w+)", output)
        require(found, "A recipe output has a new form")
        return title(found[1].lower())

    def drop(self, entry):
        target = entry.partition("(")[0]
        origin, _, rest = target.partition(".")
        if origin == "m":
            return self.item(*rest.split(".", 1))
        require(origin == "ia" and rest.endswith("_seeds"), "A perk drop has a new form")
        return None  # The crop itself is listed, so its seed would only repeat it.

    def add(self, node, reader, names):
        self.readers.setdefault(node, set()).add(reader)
        have = self.unlocks.setdefault(node, [])
        have.extend(name for name in dict.fromkeys(names) if name and name not in have)

    def named(self, table, key):
        if key not in self.public[table]:
            self.unlisted.append(f"{table}: {key}")
        return self.public[table].get(key)

    def scan(self, file, reader):
        data = read(file)
        if reader.startswith("CustomCrops/"):
            for key, crop in data.items():
                for node in set(NODE.findall(str(crop))):
                    self.add(node, "CustomCrops", [self.named("crops", key)])
            return
        entries = data
        if reader.startswith("MMOItems/crafting-stations/"):
            entries = data.get("recipes") or {}
        elif reader == "TFMCCore/drops.yml":
            entries = data["drops"]
        for key, entry in entries.items() if isinstance(entries, dict) else ():
            nodes = set(NODE.findall(str(entry)))
            if reader == "AdvancedCrafting/ingredients.yml" and entry.get("permission"):
                nodes = {f"professions.{entry['permission']}"}
            for node in nodes:
                names = []
                if reader.startswith("MMOItems/crafting-stations/"):
                    # Keep the perk reader, but leave out recipes gated by the next act.
                    if "professions.potion_brewer_2_act_2" not in nodes:
                        names = [self.output(entry["output"])]
                elif reader.startswith("VFBuilders/"):
                    names = [self.named("blueprints", key)]
                elif reader == "TFMCCore/drops.yml":
                    require(entry["required_permissions"] == [node], "A drop needs more than one perk")
                    names = [self.drop(drop) for drop in entry["drops"]]
                elif reader == "AdvancedCrafting/ingredients.yml":
                    names = [title(key)]
                self.add(node, reader, names)


def generate(root, public):
    main = Main(root, public)
    settings = read(root / "RPCharacters/professions.yml")
    limit = settings["max_spending_points"]
    result, seen, used, breeding = [], set(), set(), set()
    for profession in PROFESSIONS:
        config = read(root / f"RPCharacters/professions/{profession}.yml")
        upgrades = config["upgrades"]
        names = {key: plain(upgrade["item"]["name"]) for key, upgrade in upgrades.items()}
        perks = []
        for key, upgrade in upgrades.items():
            require(key in public["perks"], f"{key} has no reviewed text")
            require(key not in seen, f"{key} is listed twice")
            seen.add(key)
            text = public["perks"][key]
            needs = upgrade.get("requires", [])
            require(len(needs) <= 1 and all(need in upgrades for need in needs), f"{key} needs something new")
            cost = upgrade["cost"]
            require(isinstance(cost, int) and cost > 0, f"{key} has no plain cost")
            if upgrade["type"] == "breeding":
                breeding.update(upgrade["unlocks"])
                readers, unlocks = set(), [title(animal) for animal in upgrade["unlocks"] if animal not in CANT_BREED]
            else:
                require(upgrade["type"] == "permission" and len(upgrade["unlocks"]) == 1, f"{key} works in a new way")
                node = upgrade["unlocks"][0]
                used.add(node)
                readers, unlocks = main.readers.get(node, set()), main.unlocks.get(node, [])
                require(readers, f"Nothing on Main checks {key}")
            require(readers == set(text["read_by"]), f"{key} is now checked by {sorted(readers)}")
            require(text["topic"] in public["topics"], f"{key} has an unknown topic")
            perk = dict(id=names[key].lower().replace(" ", "-"), name=names[key], cost=cost)
            if needs:
                perk["needs"] = names[needs[0]]
            perk.update(topic=text["topic"], does=text["does"], page=text["page"])
            if text.get("later"):
                perk["later"] = text["later"]
            perk["unlocks"] = unlocks
            perks.append(perk)
        result.append(dict(id=profession, name=config["name"], perks=perks))
    require(seen == set(public["perks"]), f"Gone from Main: {sorted(set(public['perks']) - seen)}")
    # Only animals on this list are blocked without the perk, so an extra or missing one makes the page wrong.
    require(breeding == set(settings["lock_breeding"]), f"Breeding differs: {sorted(breeding ^ set(settings['lock_breeding']))}")
    all_names = [perk["name"] for profession in result for perk in profession["perks"]]
    require(len(all_names) == len(set(all_names)), "Two perks share a name")
    # Printed for the reviewer, never written to the public file.
    for line in sorted(set(main.unlisted)):
        print("Not published,", line)
    for node in sorted(set(main.readers) - used):
        print("Checked on Main but no perk gives it,", node)
    return dict(maxPoints=limit, topics=public["topics"], professions=result)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("plugins", type=Path)
    parser.add_argument("--verified", type=date.fromisoformat, required=True)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    data = dict(verified=args.verified.isoformat(), **generate(args.plugins, read(HERE / "public.yml")))
    if args.check:
        # Compare as JSON so repository formatting is immaterial.
        if json.loads(OUTPUT.read_text(encoding="utf8")) != data:
            raise ValueError("Stale perk list")
    else:
        OUTPUT.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf8")


if __name__ == "__main__":
    main()
