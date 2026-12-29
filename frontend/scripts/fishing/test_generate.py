import runpy
from tempfile import TemporaryDirectory
import unittest
from pathlib import Path

generator = runpy.run_path(Path(__file__).with_name("generate.py"))
outcomes = generator["outcomes"]
check_effects = generator["check_effects"]
reward = generator["reward"]


class FishingTests(unittest.TestCase):
    def test_headings_are_required_and_do_not_become_entries(self):
        parse = generator["grouped_entries"]
        headings = [{"heading": name} for name in ("Fish", "Items", "Treasure")]
        self.assertEqual(list(parse([headings[0], "a:+1", headings[1], headings[2], "b:+2"])),
                         [("Fish", "a:+1"), ("Treasure", "b:+2")])
        with self.assertRaises(ValueError):
            list(parse(headings[1:]))

    def test_stale_snapshot(self):
        with TemporaryDirectory() as directory:
            path = Path(directory) / "snapshot.json"
            path.write_text('{"percent": 50}', encoding="utf8")
            generator["check_snapshot"]({"percent": 50}, path)
            with self.assertRaisesRegex(ValueError, "Stale"):
                generator["check_snapshot"]({"percent": 51}, path)

    def test_group_split_repeat_entries_and_unlisted_member(self):
        rows = outcomes(
            ["group_total:fruit:+6", "a:+1", "a:+1", "basket:+2"],
            {"fruit": ["a", "b", "c"]},
            {"a": ("Apple", "1", True), "basket": ("Apple", "4", True),
             "b": ("Pear", "1–3", False)},
        )
        self.assertEqual(rows, [
            dict(name="Apple", amounts=["1", "4"], game=True, percent=60),
            dict(name="Pear", amounts=["1–3"], game=False, percent=20),
        ])

    def test_decimal_and_nonstandard_total(self):
        self.assertEqual(outcomes(["a:+0.25", "b:+0.75"], {}, {"a": ("Apple", "1", False)})[0]["percent"], 25)

    def test_modifier_requires_review_only_when_it_affects_active_groups(self):
        effect = {"one": {"type": "conditional", "effects": {
            "two": {"type": "group-mod", "value": ["fruit:+1"]}}}}
        check_effects(effect, {"vegetables"})
        with self.assertRaises(ValueError):
            check_effects(effect, {"fruit"})
        with self.assertRaises(ValueError):
            check_effects({"one": {"type": "unknown"}}, set())

    def test_amount_comes_from_award_not_display_label(self):
        action = {"type": "command", "value": ["mi give FOOD APPLE {player} 1-3 0 100 0 s"]}
        item = {"events": {"success": {"command_action": action}}}
        catalogs = {"FOOD": {"APPLE": {"base": {"material": "APPLE"}}}}
        self.assertEqual(reward(item, "fruit", {}, catalogs), ("Apple", "1–3"))
        action["value"].append("different reward")
        with self.assertRaises(ValueError):
            reward(item, "fruit", {}, catalogs)


if __name__ == "__main__":
    unittest.main()
