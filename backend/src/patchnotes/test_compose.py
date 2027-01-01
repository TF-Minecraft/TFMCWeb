"""Tests for writing the weekly Discord post from a week's facts."""

from __future__ import annotations

import sys
import unittest
from datetime import date, timedelta
from pathlib import Path

_BACKEND_SRC = Path(__file__).resolve().parents[1]
if str(_BACKEND_SRC) not in sys.path:
    sys.path.insert(0, str(_BACKEND_SRC))

from patchnotes import compose  # noqa: E402
from patchnotes.feedback import FeedbackError  # noqa: E402

_FACTS = {
    "plugins": [
        {
            "plugin": "rpcharacters",
            "repo": "RPCharacters",
            "old": "2.11.0",
            "new": "2.12.6",
            "commits": [
                "Make armour take time to put on",
                "fix: stop knocked-out players dying",
                "Fix activity recovery and enforce 100% line coverage in the API",
            ],
        }
    ],
    "files": [
        {
            "path": "MMOCore/classes/juggernaut.yml",
            "plugin": "MMOCore",
            "kind": "changed",
            "entries": [
                {
                    "name": "Juggernaut",
                    "kind": "changed",
                    "details": ["attributes.max_health.base: 30 --> 28"],
                }
            ],
        }
    ],
    "hidden": {"Codex": 3},
}


class PromptTest(unittest.TestCase):
    def test_week_line_names_the_friday(self) -> None:
        self.assertEqual(compose.week_line("2026-W41"), "9 October 2026")
        self.assertEqual(compose.week_line("2026-W01"), "2 January 2026")
        self.assertEqual(compose.week_line("2025-W53"), "2025-W53")

    def _holiday(self, week: str) -> str | None:
        found = compose.season_holiday(week)
        return found and found[0]

    def test_the_holidays_of_2027(self) -> None:
        found, friday = {}, date(2026, 12, 25)
        while friday.year < 2028:
            year, number, _ = friday.isocalendar()
            holiday = self._holiday(f"{year}-W{number:02d}")
            if holiday:
                found[friday.isoformat()] = holiday
            friday += timedelta(days=7)
        self.assertEqual(found, {
            "2026-12-25": "Christmas",
            "2027-01-01": "New Year's Day",
            "2027-02-05": "Pancake Day",
            "2027-02-12": "Valentine's Day",
            "2027-03-26": "Easter",
            "2027-04-23": "King's Day",
            "2027-05-14": "17 May, Norway's national day, and Minecraft's birthday",
            "2027-07-02": "Independence Day",
            "2027-10-08": "Canadian Thanksgiving",
            "2027-10-29": "Halloween",
            "2027-11-19": "Thanksgiving",
            "2027-12-03": "St Nicholas Day",
            "2027-12-24": "Christmas",
            "2027-12-31": "New Year's Day",
        })

    def test_two_holidays_in_one_week(self) -> None:
        # Easter is on Sunday 25 April 2038 and King's Day on the Tuesday after it, so King's Day moves on.
        self.assertEqual(self._holiday("2038-W16"), "Easter")
        self.assertEqual(self._holiday("2038-W17"), "King's Day")
        prompt = compose.compose_prompt(_FACTS, week="2038-W17", label="5.3", act=None, page_url="x")
        self.assertIn("King's Day was on Tuesday.", prompt)

    def test_no_holiday_is_in_two_posts(self) -> None:
        friday, seen = date(2026, 1, 2), []
        while friday.year < 2060:
            year, number, _ = friday.isocalendar()
            holiday = compose.season_holiday(f"{year}-W{number:02d}")
            if holiday:
                self.assertTrue(-3 <= (holiday[2] - friday).days <= 6)
                seen.append(holiday)
            friday += timedelta(days=7)
        self.assertEqual(len(seen), len(set(seen)))
        for name in ("Christmas", "New Year's Day", "Halloween", "Easter", "Thanksgiving"):
            self.assertGreaterEqual(sum(holiday[0] == name for holiday in seen), 33)

    def test_weeks_that_do_not_exist_have_no_holiday(self) -> None:
        self.assertIsNone(self._holiday("2025-W53"))
        self.assertIsNone(self._holiday("draft"))

    def test_easter_dates(self) -> None:
        for day in (date(2024, 3, 31), date(2025, 4, 20), date(2026, 4, 5), date(2027, 3, 28), date(2038, 4, 25)):
            self.assertEqual(compose._easter(day.year), day)

    def test_prompt_asks_for_the_holiday_wish(self) -> None:
        def prompt(week: str) -> str:
            return compose.compose_prompt(_FACTS, week=week, label="5.3", act=None, page_url="x")

        christmas = prompt("2026-W52")
        self.assertIn("Christmas is on Friday.", christmas)
        self.assertNotIn("New Year", christmas)
        self.assertLess(christmas.index("Christmas is"), christmas.index("Facts:"))
        self.assertIn("Christmas is on Saturday.", prompt("2027-W51"))
        self.assertIn("Thanksgiving is on Thursday, 6 days later.", prompt("2027-W46"))
        self.assertIn("Mention no holiday in this post", prompt("2026-W42"))

    def test_prompt_carries_the_style_and_the_facts(self) -> None:
        prompt = compose.compose_prompt(
            _FACTS, week="2026-W41", label="5.3", act=None, page_url="https://example.net/updates"
        )
        self.assertIn("Start with `# Update 5.3`.", prompt)
        self.assertIn("-# 9 October 2026", prompt)
        self.assertIn("<https://example.net/updates/2026-W41>", prompt)
        self.assertIn("# Balance Changes", prompt)
        self.assertNotIn("⚔", prompt)
        self.assertIn("- Juggernaut (changed): attributes.max_health.base: 30 --> 28", prompt)
        self.assertIn("  - Make armour take time to put on", prompt)
        self.assertIn("- Codex: 3 changed entries", prompt)
        self.assertIn("Website and Gameplay Guide", prompt)
        self.assertIn("Tutorial or Lobby servers", prompt)
        self.assertIn("secret dungeon names or details", prompt)
        self.assertNotIn("Staff feedback", prompt)

    def test_act_weeks_are_titled_with_the_act(self) -> None:
        prompt = compose.compose_prompt(_FACTS, week="2026-W41", label="5.3", act="Act 1", page_url="x")
        self.assertIn("start with `# Act 1`, then `## Update 5.3`", prompt)
        self.assertIn("in `# Act 1 Changes`, before Balance Changes", prompt)

    def test_prompt_explains_the_act_system(self) -> None:
        prompt = compose.compose_prompt(_FACTS, week="2026-W41", label="5.3", act=None, page_url="x")
        self.assertIn("The Act System:", prompt)
        self.assertIn("| Act 1 | 11 | Steel | Raw tin and abyssalite fragments |", prompt)
        self.assertIn("Never list act changes under Balance Changes", prompt)
        self.assertLess(prompt.index("`# <act> Changes`"), prompt.index("`# Balance Changes`"))
        self.assertLess(prompt.index("The Act System:"), prompt.index("Facts:"))

    def test_feedback_rewrites_the_current_post(self) -> None:
        prompt = compose.compose_prompt(
            _FACTS, week="2026-W41", label="5.3", act=None, page_url="x",
            previous=["# Update 5.3"], feedback="Explain the armour change better.",
        )
        self.assertIn('["# Update 5.3"]', prompt)
        self.assertIn("Explain the armour change better.", prompt)

    def test_earlier_posts_come_before_the_facts(self) -> None:
        prompt = compose.compose_prompt(
            _FACTS, week="2026-W41", label="5.3", act=None, page_url="x", examples=[["# Update 5.2"]],
        )
        self.assertLess(prompt.index('["# Update 5.2"]'), prompt.index("Facts:"))
        plain = compose.compose_prompt(_FACTS, week="2026-W41", label="5.3", act=None, page_url="x")
        self.assertNotIn("Earlier posts", plain)

    def test_staff_notes_reach_the_writer_and_the_fallback(self) -> None:
        common = {"week": "2026-W41", "label": "5.3", "act": None, "page_url": "x"}
        prompt = compose.compose_prompt(_FACTS, notes=["Mages deal 15% less."], **common)
        self.assertLess(prompt.index("- Mages deal 15% less."), prompt.index("Facts:"))
        self.assertNotIn("Staff notes", compose.compose_prompt(_FACTS, **common))
        text = "\n".join(compose.fallback_messages(_FACTS, notes=["Mages deal 15% less."], **common))
        self.assertIn("## This week\n- Mages deal 15% less.", text)

    def test_the_fallback_leaves_number_notes_to_the_configs(self) -> None:
        facts = {"files": [{"path": "MMOCore/classes/mage.yml", "plugin": "MMOCore", "kind": "changed", "entries": [
            {"name": "Mage", "kind": "changed",
             "details": ["attributes.max_health.base: 30 --> 28", "skills.Bloodlust.cooldown.base: 7 --> 8"]},
        ]}]}
        notes = ["Mage health is now 25.", "Mage health is now 30.", "Bloodlust cooldown 7 --> 9 s.",
                 "Mages feel weaker.", "Horses run 10% faster."]
        text = "\n".join(compose.fallback_messages(
            facts, week="2026-W41", label="5.3", act=None, page_url="x", notes=notes))
        for note in notes[:3]:
            self.assertNotIn(note, text)
        for note in notes[3:]:
            self.assertIn(note, text)

    def test_developer_descriptions_follow_their_subject(self) -> None:
        facts = {"plugins": [{"plugin": "p", "old": "1", "new": "2", "commits": ["A", "B"], "details": {"A": "More."}}]}
        self.assertIn("  - A\n    Developer description: More.\n  - B", compose.render_facts(facts))

    def test_entries_that_changed_the_same_way_share_a_line(self) -> None:
        def entry(name, *details):
            return {"name": name, "kind": "changed", "details": list(details)}

        same = [entry(f"Robe {n}", "class: [Mage] --> [Invoker]") for n in range(20)]
        text = compose.render_facts({"files": [{"path": "a.yml", "kind": "changed", "entries": [
            *same, entry("Hat", "armor: 1 --> 2"), entry("Mask", "armor: 1 --> 2"), entry("Cape")]}]})
        self.assertIn("- 20 of them (changed): Robe 0, Robe 1,", text)
        self.assertIn("Robe 14 and 5 more: class: [Mage] --> [Invoker]", text)
        self.assertIn("- Hat (changed): armor: 1 --> 2\n- Mask (changed): armor: 1 --> 2\n- Cape (changed)", text)

    def test_feedback_wins_over_the_facts_in_both_passes(self) -> None:
        prompt = compose.compose_prompt(
            _FACTS, week="2026-W41", label="5.3", act=None, page_url="x",
            previous=["# Update 5.3"], feedback="Say mages deal less damage.",
        )
        self.assertIn("true even when the facts do not show it", " ".join(prompt.split()))
        review = compose.feedback_review_prompt(["# Update 5.3"], "Say mages deal less damage.")
        self.assertIn('["# Update 5.3"]', review)
        self.assertIn("Say mages deal less damage.", review)
        self.assertNotIn("Facts:", review)
        self.assertTrue(review.endswith("Draft:"))

    def test_the_review_carries_the_whole_task(self) -> None:
        for build in (compose.improve_prompt, compose.review_prompt):
            review = build("The task and facts")
            self.assertTrue(review.startswith("The task and facts"))
            self.assertTrue(review.endswith("Draft:"))

    def test_facts_are_trimmed_to_the_budget(self) -> None:
        text = compose.render_facts(_FACTS, budget=80)
        self.assertLessEqual(len(text), 130)
        self.assertTrue(text.endswith("(more changes were left out to fit)"))


class MessagesTest(unittest.TestCase):
    def test_mentions_dashes_and_fences_are_cleaned(self) -> None:
        messages = compose.messages_from_response(
            {"messages": ["```\n# Update 5.3\nHi @everyone <@&123> — enjoy\n```", "  "]}
        )
        self.assertEqual(messages, ["# Update 5.3\nHi , enjoy"])

    def test_emojis_are_removed(self) -> None:
        messages = compose.messages_from_response(
            {"messages": ["# ⚔️ Balance Changes\n- **Health:** 20 --> 22 ✅\n-# \U0001f527 Fixes → soon"]}
        )
        self.assertEqual(messages, ["# Balance Changes\n- **Health:** 20 --> 22\n-# Fixes → soon"])

    def test_clock_and_media_emojis_are_removed_but_technical_symbols_stay(self) -> None:
        self.assertEqual(compose.clean_message("⏰ Cooldown 10 --> 8 ⌛ ⏩"), "Cooldown 10 --> 8")
        self.assertEqual(compose.clean_message("Press ⌘ then ⏎"), "Press ⌘ then ⏎")

    def test_plain_symbols_stay(self) -> None:
        text = "- C♯ balance changes ★ ✓ → done"
        self.assertEqual(compose.clean_message(text), text)
        self.assertEqual(compose.clean_message("⚔️ Duels and ⭐ stars"), "Duels and stars")
        self.assertEqual(compose.clean_message("- a\n  - nested"), "- a\n  - nested")

    def test_unsafe_lines_are_dropped(self) -> None:
        messages = compose.messages_from_response(
            {"messages": ["# Fixes\n- Found the lore item at the old mill\n- Fixed knockouts"]}
        )
        self.assertEqual(messages, ["# Fixes\n- Fixed knockouts"])

    def test_long_messages_are_split_at_headings(self) -> None:
        body = "# Balance\n" + "- line\n" * 300 + "# Fixes\n- one\n"
        messages = compose.messages_from_response({"messages": [body]})
        self.assertGreater(len(messages), 1)
        self.assertLessEqual(len(messages[0]), compose.FIRST_LIMIT)
        self.assertTrue(all(len(message) <= compose.DISCORD_LIMIT for message in messages))
        self.assertTrue(messages[-1].endswith("- one"))

    def test_busy_weeks_may_run_past_the_target_but_not_the_cap(self) -> None:
        prompt = compose.compose_prompt(_FACTS, week="2026-W41", label="5.3", act=None, page_url="x")
        self.assertIn(f"at most {compose.TARGET_MESSAGES} messages", prompt)
        self.assertIn(f"about {compose.TARGET_WORDS} words", prompt)
        twelve = [f"# Part {n}\n- line" for n in range(12)]
        self.assertEqual(len(compose.messages_from_response({"messages": twelve})), 12)
        self.assertEqual(len(compose.messages_from_response({"messages": twelve}, pack=True)), 1)
        too_many = [f"# Part {n}\n- line" for n in range(compose.MAX_MESSAGES + 1)]
        with self.assertRaises(FeedbackError):
            compose.messages_from_response({"messages": too_many})

    def test_short_messages_are_joined_without_passing_a_limit(self) -> None:
        sizes = (1000, 890, 900, 100, 1949, 50)
        packed = compose.pack_messages(["x" * size for size in sizes])
        self.assertEqual([len(message) for message in packed], [1892, 1002, 1949, 50])
        self.assertLessEqual(len(packed[0]), compose.FIRST_LIMIT)
        self.assertEqual("".join(packed).replace("\n", ""), "x" * sum(sizes))
        self.assertEqual(compose.pack_messages([]), [])

    def test_discord_spacing_is_tightened_around_subheadings_and_lists(self) -> None:
        raw = (
            "# Update 5.15\n"
            "-# 1 January 2027\n\n"
            "Hi folks!\n\n"
            "# Balance Changes\n\n"
            "Fights last longer.\n\n"
            "## Potions\n\n"
            "Intro line.\n\n"
            "- First bullet\n\n"
            "  - Nested bullet\n\n"
            "### Minor tweaks\n\n"
            "- Second bullet\n\n"
            "See you in game!\n\n"
            "-# Smaller changes are on the website: <https://example.net/updates/2026-W53>"
        )
        expected = (
            "# Update 5.15\n"
            "-# 1 January 2027\n\n"
            "Hi folks!\n\n"
            "# Balance Changes\n"
            "Fights last longer.\n"
            "## Potions\n"
            "Intro line.\n"
            "- First bullet\n"
            "  - Nested bullet\n"
            "### Minor tweaks\n"
            "- Second bullet\n\n"
            "See you in game!\n\n"
            "-# Smaller changes are on the website: <https://example.net/updates/2026-W53>"
        )
        self.assertEqual(compose.clean_message(raw), expected)

    def test_pack_messages_joins_subheadings_without_blank_line(self) -> None:
        packed = compose.pack_messages([
            "# Gameplay Changes\n## Dungeons\n- Procedural dungeons open.",
            "## Tutorial server\n- `/tutorial` menu added.",
            "# Fixes\n- Fixed a crash.",
            "See you in game!\n\n-# Read on the website: <https://example.net/updates/2026-W53>",
        ])
        self.assertEqual(
            packed,
            [
                "# Gameplay Changes\n## Dungeons\n- Procedural dungeons open.\n"
                "## Tutorial server\n- `/tutorial` menu added.\n\n"
                "# Fixes\n- Fixed a crash.\n\n"
                "See you in game!\n\n-# Read on the website: <https://example.net/updates/2026-W53>"
            ],
        )

    def test_empty_or_missing_posts_fail(self) -> None:
        with self.assertRaises(FeedbackError):
            compose.messages_from_response({"messages": ["   "]})
        with self.assertRaises(FeedbackError):
            compose.messages_from_response({"text": "hi"})


class FallbackTest(unittest.TestCase):
    def test_same_title_distinct_sources(self):
        facts = {"files": [{"path": "one", "entries": [
            {"name": "Example", "source": "a", "kind": "removed"},
            {"name": "Example", "source": "b", "kind": "changed", "details": ["speed: 2 --> 3"]},
        ]}]}
        text = " ".join(compose.fallback_messages(facts, week="2026-W41", label="5", act=None, page_url=""))
        self.assertIn("was removed", text)
        self.assertIn("speed: 2 --> 3", text)

    def test_latest_value_before_cutoff(self):
        def change(name, detail):
            return {"name": name, "kind": "changed", "details": [detail]}

        entries = [change("Example", "health: 30 --> 28")]
        entries.extend(change(str(i), "speed: 2 --> 3") for i in range(45))
        facts = {"files": [{"path": "one", "entries": entries},
                           {"path": "one", "entries": [change("Example", "health: 28 --> 30")]}]}
        text = " ".join(compose.fallback_messages(facts, week="2026-W41", label="5", act=None, page_url=""))
        self.assertIn("28 --> 30", text)
        self.assertNotIn("30 --> 28", text)

    def test_plain_post_from_the_facts(self) -> None:
        messages = compose.fallback_messages(
            _FACTS, week="2026-W41", label="5.3", act=None, page_url="https://example.net/updates"
        )
        text = "\n".join(messages)
        self.assertTrue(text.startswith("# Update 5.3\n-# 9 October 2026"))
        self.assertIn("- Make armour take time to put on", text)
        self.assertIn("- Stop knocked-out players dying", text)
        self.assertNotIn("coverage", text)
        self.assertIn("- **Juggernaut:** max health base: 30 --> 28", text)
        self.assertIn("new things to discover", text)
        self.assertIn("<https://example.net/updates/2026-W41>", text)
        self.assertNotIn("Codex", text)


if __name__ == "__main__":
    unittest.main()
