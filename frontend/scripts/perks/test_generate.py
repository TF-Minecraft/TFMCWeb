import copy
import runpy
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

import yaml

generator = runpy.run_path(Path(__file__).with_name("generate.py"))
generate = generator["generate"]

TOOLS = "MMOItems/crafting-stations/tool-station.yml"
PUBLIC = dict(
    topics=dict(tools="Tools", crops="Crops"), blueprints={}, crops=dict(apple="Apple"),
    perks=dict(
        smith_1=dict(topic="tools", does="You can make Steel Axes.", page="/wiki/a", read_by=[TOOLS]),
        fruits=dict(topic="crops", does="You can grow fruit.", page="/wiki/b", read_by=["CustomCrops"]),
        breeder=dict(topic="crops", does="You can breed.", page="/wiki/c", read_by=[]),
    ),
)


def upgrade(name, node, **extra):
    return dict(item=dict(name=name), cost=1, type="permission", unlocks=[node]) | extra


def files():
    return {
        "RPCharacters/professions.yml": dict(max_spending_points=40, lock_breeding=["polar_bear"]),
        "RPCharacters/professions/crafter.yml": dict(name="Crafter", upgrades=dict(
            smith_1=upgrade("§6Smith I ", "professions.smith_1"),
            breeder=upgrade("§6Breeder", "", type="breeding", unlocks=["polar_bear"], requires=["smith_1"]))),
        "RPCharacters/professions/forager.yml": dict(
            name="Forager", upgrades=dict(fruits=upgrade("§6Fruits", "professions.fruits"))),
        "RPCharacters/professions/herborist.yml": dict(name="Herborist", upgrades={}),
        TOOLS: dict(recipes=dict(axe=dict(output=dict(type="TOOLS", id="AXE"),
                                          conditions=['permission{list="professions.smith_1"}']))),
        "MMOItems/item/tools.yml": dict(AXE=dict(base=dict(material="IRON_AXE", name="&f#aabbccSteel Axe"))),
        "CustomCrops/contents/crops/apple.yml": dict(apple=dict(plant="professions.fruits")),
        "CustomCrops/contents/crops/secret.yml": dict(secret=dict(plant="professions.fruits")),
        "TFMCCore/drops.yml": dict(drops={}),
        "VFBuilders/blueprints/a.yml": {}, "GunsAndGadgets/metals.yml": {},
        "AdvancedCrafting/ingredients.yml": {}, "CompanionPets/config.yml": {},
        "GemInfusion/goldsmithing.yml": {}, "Woodworking/config.yml": {}, "surgery/config.yml": {},
    }


class PerkTests(unittest.TestCase):
    def build(self, change=lambda data: None, public=PUBLIC):
        data = files()
        change(data)
        with TemporaryDirectory() as directory:
            for name, content in data.items():
                path = Path(directory) / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(yaml.safe_dump(content, sort_keys=False), encoding="utf8")
            return generate(Path(directory), public)

    def test_names_costs_and_unlocks_come_from_main(self):
        crafter, forager, _ = self.build()["professions"]
        smith, breeder = crafter["perks"]
        self.assertEqual((smith["id"], smith["name"], smith["cost"], smith["unlocks"]),
                         ("smith-i", "Smith I", 1, ["Steel Axe"]))
        self.assertEqual((breeder["needs"], breeder["unlocks"]), ("Smith I", ["Polar Bear"]))
        # An entry without an approved name never reaches the public file.
        self.assertEqual(forager["perks"][0]["unlocks"], ["Apple"])

    def test_a_new_perk_needs_reviewed_text(self):
        def change(data):
            data["RPCharacters/professions/herborist.yml"]["upgrades"]["new"] = upgrade("New", "professions.new")
        with self.assertRaisesRegex(ValueError, "no reviewed text"):
            self.build(change)

    def test_a_perk_nothing_checks_is_refused(self):
        with self.assertRaisesRegex(ValueError, "Nothing on Main checks smith_1"):
            self.build(lambda data: data[TOOLS]["recipes"].clear())

    def test_a_moved_check_is_refused(self):
        def change(data):
            data["surgery/config.yml"]["permission"] = dict(node="professions.smith_1")
        with self.assertRaisesRegex(ValueError, "now checked by"):
            self.build(change)

    def test_breeding_has_to_match_the_animals_main_blocks(self):
        for animals in ([], ["polar_bear", "goat"]):
            with self.subTest(animals), self.assertRaisesRegex(ValueError, "Breeding differs"):
                self.build(lambda data: data["RPCharacters/professions.yml"].update(lock_breeding=animals))

    def test_animals_that_cannot_breed_are_not_listed(self):
        def change(data):
            animals = ["polar_bear", "parrot"]
            data["RPCharacters/professions.yml"]["lock_breeding"] = animals
            data["RPCharacters/professions/crafter.yml"]["upgrades"]["breeder"]["unlocks"] = animals
        self.assertEqual(self.build(change)["professions"][0]["perks"][1]["unlocks"], ["Polar Bear"])

    def test_a_removed_perk_is_refused(self):
        public = copy.deepcopy(PUBLIC)
        public["perks"]["gone"] = public["perks"]["breeder"]
        with self.assertRaisesRegex(ValueError, "Gone from Main"):
            self.build(public=public)


if __name__ == "__main__":
    unittest.main()
