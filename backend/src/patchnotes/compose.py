"""Write the weekly Discord post from the week's facts.

The facts are the start of the note week against its end on TFMCMain, plus
the commits behind each plugin update. The rewrite agent turns them into a
few Discord messages in the staff style: Balance, then Gameplay, then Fixes,
with old --> new numbers and a short human reason for each part. Staff
feedback rewrites the whole post. If the agent fails, a plain list built
from the facts stands in so the week is never empty.
"""

from __future__ import annotations

import hashlib
import json
import re
from datetime import date, timedelta
from typing import Any

from .feedback import FeedbackError
from .safety import hidden_knowledge_warning
from .summarize import (
    _COORDS,
    _DIFF,
    _EXPLOIT,
    _KIND_SECTION,
    _NOT_PLAYER_FACING,
    _PERMISSION,
    _SECRET,
    _split_conventional,
)

DISCORD_LIMIT = 2000
# The bot puts the role ping in front of the first message.
FIRST_LIMIT = 1900
# The writer aims for TARGET_MESSAGES. A busy week may run longer, up to MAX_MESSAGES.
TARGET_MESSAGES = 6
TARGET_WORDS = 1400
MAX_MESSAGES = 15
_FACTS_BUDGET = 240_000
_MENTION = re.compile(r"@(everyone|here)|<@[!&]?\d+>")
# Emoji only: pictographs, any symbol asking for emoji style (U+FE0F), the symbols
# that always show as emoji, and leftover joiners. Plain symbols such as arrows,
# stars, check marks and the music sharp stay.
_EMOJI = re.compile(
    r"[\U0001F000-\U0001FAFF]"
    r"|[\u2000-\u2BFF\u3000-\u33FF]\uFE0F"
    r"|[\u231A\u231B\u23E9-\u23EC\u23F0\u23F3\u25FD\u25FE\u2614\u2615\u2648-\u2653"
    r"\u267F\u2693\u26A1\u26AA\u26AB\u26BD\u26BE\u26C4\u26C5\u26CE\u26D4\u26EA\u26F2"
    r"\u26F3\u26F5\u26FA\u26FD\u2705\u270A\u270B\u2728\u274C\u274E\u2753-\u2755\u2757"
    r"\u2795-\u2797\u27B0\u27BF\u2B1B\u2B1C\u2B50\u2B55]"
    r"|[\uFE0F\u200D\u20E3]"
)
_FENCE = re.compile(r"^```[a-z]*\n?|\n?```$")
# Discord adds its own margins around headings and bullet lists, so extra blank lines next to
# `##`/`###` headings or `-`/`*` bullets create uneven double gaps. Top-level `#` headings,
# standalone paragraphs (such as the sign-off) and `-#` subtext keep their blank lines.
_TIGHT_AFTER_HEADING = re.compile(r"(?m)^(#{1,3} [^\n]+)\n{2,}")
_TIGHT_BEFORE = re.compile(r"\n{2,}(?=(?:##|###) |[ \t]*[-*] )")
_TIGHT_HEAD = re.compile(r"(?:##|###) |[ \t]*[-*] ")
_MONTHS = (
    "January", "February", "March", "April", "May", "June", "July",
    "August", "September", "October", "November", "December",
)

_GUIDE = """Answer from this message only. Do not run commands or read files.
You write the weekly update post for TFMC, a roleplay Minecraft server, in the voice of its staff.
Players read it in Discord. Write for a normal player: plain words, no file names, config keys,
plugin names, class ids or programming terms.
The goal: a player who read the last post learns what is different now, from what they knew to how it is today.

Voice: a staff member who plays here, telling the community what changed this week.
- Use British English (armour, jewellery, colour, personalised), short plain sentences and contractions.
  Vary them, so groups and bullets don't all follow one pattern.
- Write in active, player-facing voice ("You can fry eggs in a frying pan", "Three new complications are in")
  rather than passive manual voice ("Eggs can be fried", "Haemorrhage was added", "The costs were adjusted").
  Examples of the voice we want:
  - Bad: "Eggs can be fried in a frying pan. The hen's genetics decide how good they come out."
    Good: "You can fry eggs in a frying pan, and the hen's genetics decide how good they turn out."
  - Bad: "This week brings changes to PvP and crafting. We've also adjusted theft values."
    Good: "Public containers now cap what outsiders can take, and forged lutes swing faster again."
- Say the problem and what changes for the player: "A staff holds four runes and a wand only two, so nearly
  every Mage carried a staff." Tell them what to do when they have to do something: "Pick your path with `/class`".
- Name what a mechanic belongs to when a bare word could be vague ("the infestation lure countdown", not
  "the lure countdown"), and describe things the way players actually see them in-game ("a `[Tag]` prefix",
  not "a system name").
- A reason must come from the notes, a developer description or an earlier post. With no reason, go straight to the
  bullets. Never fill in a sentence that only repeats the bullets below it.
- Sound like a person who knows the readers. Greet players in the opening, and where a change fixes something that
  was annoying or our own mistake, say so plainly ("That one was on us"), but only when the facts or notes show it.
  Thank players for a report or an idea only when a note says it came from them, without naming anyone.
- Keep the post light-hearted, the way good game patch notes do: aim for one or two dry, friendly jokes in the whole
  post, in the opening or right after a change is explained. Joke about the change itself or the annoyance it fixes.
  A joke must be true to how the game works: use only what the facts or notes show, and never assume what an injury,
  item, skill or creature does. If a player could answer "that's not how it works", or it needs explaining, leave it
  out. No joke is better than a forced one. Two examples, never to be copied:
  - Good: "You can fry eggs in a frying pan. We're as surprised as you are that it took this long."
  - Bad: "Search the guide for a broken leg before you bleed out." Broken legs don't bleed here, so it reads as if
    nobody on staff plays.
- Never joke about players, a class or item that got weaker, lost items or progress, a holiday, religion, politics or
  anything else outside the game, and never in a line with numbers or instructions. When the post has bad news, such as
  lost progress, don't joke at all.
- Never invent the human parts: no made-up stories, player reactions, staff plans, in-game events, gifts or promises.
  Look at how the earlier posts open and close and don't reuse their greeting, joke or sign-off.
- No hype, no marketing words, no "we are excited", nothing that reads like a changelog or a generated list.
- Never use filler words or AI phrasing like "this week brings", "we've also", "streamlined", "notable",
  "various", "across the board", "ensuring", "a number of", "until now", "with the changes above", or
  "brought in line with". State how things work today directly instead of repeating "no longer" or "now"
  in every sentence.

Structure, in this order:
1. Title. {title_rule} Then `-# {week_line}` on its own line.
   Add a `## ` subtitle naming the biggest change only when one change clearly stands out. Most weeks need none.
   Then one opening paragraph of 1 to 3 short sentences: a brief, natural hello, then the 1 or 2 headline changes of
   the week in the same paragraph. On a routine week the hello and one plain sentence are enough. Never cram every
   section below into it.
   {season_rule}
2. `# <act> Changes`, for example `# Act 2 Changes`: only when an act starts this week, meaning an act
   change week or a week whose facts show a class cap rising to the next act's cap. It holds the act
   changes described in "The Act System" below. Leave it out on every other week.
3. `# Balance Changes`: classes, attributes, skills and spells, new skills, and number changes that
   matter in a fight (damage, health, armour, cooldowns, weapon stats). Act changes never go here.
4. `# Gameplay Changes`: anything that changes how an existing system works, such as a node producing
   faster, something dropping more, a new mechanic, crafting, professions, farming, animals, factions, trade.
5. `# Fixes`: only the fixes players will notice most, as short bullets. Never a corrected spelling or name.
6. A sign-off: one short, warm sentence as its own paragraph after the last section, such as telling players what to
   go and try first or wishing them a good weekend. It is the one loose paragraph allowed after a list. It never
   repeats the opening and never promises anything.
7. End with `-# Smaller changes are on the website: <{page_url}>` when `"web_extras"` has items,
   or `-# Read on the website: <{page_url}>` when `"web_extras"` is empty.

Rules:
- Use `## ` and `### ` subheadings when a topic has two or more related changes; skip redundant subheadings
  for a single change. When a topic has only one change, write a short plain paragraph (1-3 sentences) instead
  of a single bullet. Never leave an unheaded paragraph after a `## ` subheading, where it looks attached to
  the topic above it: put standalone paragraphs before any `## ` subheading, or group minor leftovers under
  `## Other changes`. Under `## Other changes` and `# Fixes`, use bullets with a short bold topic label
  (such as `- **Books:** ...`) rather than loose paragraphs so unrelated items stay easy to scan. `-# ` is
  small text for side notes.
- Use **bold** sparingly elsewhere: mainly when scanning a list of 3+ different items, skills or classes, or
  a long section with many unrelated bullets. Never start every bullet inside a single-topic section with
  `**Bold Subject**` or `**Bold Subject:**`, and don't bold something a heading already names.
- Group changes by what a player does with them, the biggest first. Keep related changes under the same subheading
  rather than spilling one into `## Other changes`. A subheading can start with a sentence when there is a reason or
  something to know; don't repeat that reason in the bullets right below it.
- When many values moved by the same share, say the share once and give the old and new numbers of the ones players
  know best. Put several changes to one class or item into one bullet.
- Write numbers as `Old --> New`. Use only numbers that appear in the facts. Never invent a number or a reason.
  Say what a number is: "cooldown 20 --> 17 s". When a whole list is cooldowns, one sentence above it can say so.
  Avoid cramming three or more `Old --> New` arrows into one sentence; split them or state the change plainly.
- Give a number when it changed or when players need it to act. Other settings, such as a radius or a timer of
  something new, are better in words.
- Say who an effect reaches exactly as the facts do: you, your allies, or both. What several classes or items share
  belongs to all of them, never to one.
  When you do not understand what a value means, describe the change in words without the number. A raw modifier
  players never see, such as `-55% --> -50%` damage or `0.01 --> 0.02` upkeep, is better as "hits harder" or "twice as
  much". A share that a whole class gains or loses, such as 15% less magic damage, is fine as a number.
- The config changes compare the start of the week with its end, so they are the only full picture: a value that moved
  several times shows as one step. Write that one step and mention each change once.
- Commits, developer descriptions and staff notes are listed oldest first and can hold a value, name or plan that
  changed again later that week. When they disagree with the config changes, the config changes are right. When two of
  them disagree, the later one is right. Something added and taken back in the same week is not in the post.
- Plugin updates and configs come from many developers, and most changes have no staff note. Judge every change by
  the facts: a change without a note matters as much as one with a note.
- Something marked added is new this week: describe it as it is now, not as a change.
- A whole new feature that is removed again, when no staff note, commit or earlier post ever told players about it, may
  never have been open to them: leave it out, and never announce that it's gone. A single item, skill or option that is
  taken out of something players already use is still a change worth telling.
- Changes to how messages and menus look, or to where short notices show, get one or two sentences for the whole post,
  however many notes there are. Name at most three examples and never go through them screen by screen. A message that
  tells players something new, or that they could miss before, is a change of its own.
- Leave out runtime data, staff-only tools, logging. Put concrete technical work in under_the_hood.
- `(hidden)` stands for a name players must not learn. Leave out what it belongs to.
- Never name or describe anything under hidden. You may say there are new things to discover.
- Never reveal lore items, codex or research entries, secret dungeon names or details, hidden magic schools,
  exact crafting recipes or hit counts, coordinates, commands, permissions or exploits.
- Never write @everyone, @here or any mention. The bot adds the role ping itself.
- Never use an em dash or emojis.
- In Discord write only about changes general players notice and care about. Leave out single players, admin and
  staff commands, the world border, edge-case fixes and technical cleanup.
- Include player-facing Website and Gameplay Guide updates in Discord (such as new site tools like skin preview, or
  new and substantially reorganised guide pages) under a `## Website and Gameplay Guide` subheading or in
  `## Other changes`, rather than burying them in `web_extras`. Small wording tweaks or routine guide refreshes can
  stay in `web_extras`.
- Improvements to the Tutorial or Lobby servers mentioned in commits or staff notes are live for players on those
  servers: include them in Discord (for example under `## Tutorial server` or `## Other changes`) instead of dropping
  them because Main's configs do not enable them.
- Never mention a skin a player made, even when a commit or a note does. A new way for players to
  make or upload skins is fine.
- Never give drop chances, roll counts, resource costs of hidden systems or creature stats, and never the caps and
  exceptions that stop farming, such as an hourly limit or a creature that gives nothing. Say "more",
  "less", "stronger" or "weaker" instead. Never name new traits or creature tricks.
- A passive or effect that only appears in class config may be internal. Describe what players feel, not its name,
  unless a plugin update line also mentions it.
- Features players cannot use yet stay out. If the facts do not show that something is usable, leave it out.
- Before answering, check every number, name and behaviour against the facts once more, and delete
  any line the facts do not clearly support. A shorter post is better than a wrong line.
- Keep the whole post to at most {target} messages and about {words} words, however busy the week is. Fold small related
  changes into one short line each, use at most three bullets or sentences on anything few players touch, and leave
  minor ones to the website instead of listing everything.
- Split the post into Discord messages in order. Each message must stay under 1900 characters.
  Start a new message at a heading, never in the middle of a list.
- Section headings are fixed. Leave a section out only when nothing belongs in it.
- Also include `"web_extras"`: a JSON list of short, plain-English bullets for the smaller gameplay tweaks,
  minor fixes and other changes players can notice that were
  left out of `"messages"`. Leave out anything already covered in `"messages"`, anything hidden, staff-only,
  admin or console tools, build scaffolding, internal manifests, and spelling/capitalisation fixes. Never prefix
  bullets with a plugin or repo name. Return `[]` when nothing extra belongs on the website.

- Use "under_the_hood" for concrete performance, reliability, internal website and system changes. Name what changed
  and what it does in British English. No vague improvements, internal names, config keys, hidden numbers,
  exploits or unsupported speed claims. Require a commit or staff note for speed claims. Never pad a list,
  split one change to make more lines or repeat a point across sections. Both lists can be empty.
- Account for every [G:hex] once in private "coverage". Copy the exact id G:hex and copy an exact final line
  into line, with section messages, web_extras or under_the_hood. Several IDs may share one line.
  For an omission use section omitted and line hidden, staff-only, exploit, reverted, duplicate or trivial.
  Never put IDs or omissions into public text. Keep coverage accurate through every revision.

Return one JSON object and nothing else: {{"messages": ["first message"], "web_extras": [], "under_the_hood": [], "coverage": []}}
"""

_GLOSSARY = """Reading the facts:
- `attributes.max_health.base: 30 --> 28` is a class's starting health; `per-level` is gained per level.
- `damage-reduction`, `physical-damage`, `projectile_damage`, `critical_strike_chance` and `weapon_damage`
  are percentages. `health-regeneration` is health per second. `max-mana` and `mana-regeneration` work the same way.
- A skill's `level` in a class is the class level that unlocks it.
- `at level 1` is what players see on a skill at level 1. Those numbers are final. A skill's plain `base` is its value
  at level 1 too, and `per-level` is added per skill level.
- One line can list many names that all changed the same way.
- `time_modifier(N)` adds N percent to production time, so lower is faster. `prestige(N)` and `upkeep(N)`
  are Dowsing node values.
- `required-class` lists the classes that may use an item.
- Plugin updates list the code changes behind them, some with a developer description. Use them to explain
  new mechanics and fixes in plain words. A description may cover internal work, earlier drafts and staff
  tools: keep the specific effect on gameplay or reliability and leave out the tools.
"""

_ACT_SYSTEM = """The Act System:
- A season moves through acts. Each act raises the class level cap, sets the standard metal most players
  can make all their gear from, and adds a small, rare trickle of the next act's materials:

  | Act | Class level cap | Standard metal | Trickle of the next act |
  | Prologue | 6 | Iron | Ignitium |
  | Act 1 | 11 | Steel | Raw tin and abyssalite fragments |
  | Act 2 | 16 | Abyssalite | Mythril fragments and mythrilite |
  | Act 3 | 21 | Mythril | none yet |

- These are act changes, not balance changes:
  - a class `max-level` rising to the next act's cap (for example 6 --> 11);
  - skill slots and skill points at levels 7, 12 and 17, the first levels of Acts 1, 2 and 3;
  - the next act's materials starting to drop, or a drop list or reward pool switching to the new act
    (lucky miner, Geiger counters, activity rewards, fishing treasure, world bosses);
  - metal steal values being recalculated for the new act's supply;
  - a one-time class EXP catch-up for discoveries made while players were at the old cap.
- Never list act changes under Balance Changes and never call them a buff or a nerf. A higher level cap
  means the season moved on, not that a class got stronger.
- When an act starts, describe them together in the `# <act> Changes` section as what the new act brings.
  An act starts on an act change week, or on any other week whose facts show a class cap rising to the
  next act's cap.
- Changing how much of an act material drops within the same act is a Gameplay change. Explain it in act
  terms: the next act's materials stay rare on purpose until that act arrives.
"""

POST_SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "properties": {
        "messages": {"type": "array", "items": {"type": "string"}},
        "web_extras": {"type": "array", "items": {"type": "string"}},
        "under_the_hood": {"type": "array", "items": {"type": "string"}},
        "coverage": {"type": "array", "items": {
            "type": "object", "additionalProperties": False,
            "properties": {key: {"type": "string"} for key in ("id", "section", "line")},
            "required": ["id", "section", "line"],
        }},
    },
    "required": ["messages", "web_extras", "under_the_hood", "coverage"],
}


def week_line(week: str) -> str:
    """`9 October 2026` for the Friday release date of an ISO week."""
    match = re.fullmatch(r"(\d{4})-W(\d{2})", week)
    if match is None:
        return week
    try:
        friday = date.fromisocalendar(int(match.group(1)), int(match.group(2)), 5)
    except ValueError:
        return week
    return f"{friday.day} {_MONTHS[friday.month - 1]} {friday.year}"


def _easter(year: int) -> date:
    """Western Easter Sunday (the anonymous Gregorian method)."""
    a, b, c = year % 19, year // 100, year % 100
    d = (19 * a + b - b // 4 - (b - (b + 8) // 25 + 1) // 3 + 15) % 30
    e = (32 + 2 * (b % 4) + 2 * (c // 4) - d - c % 4) % 7
    f = d + e - 7 * ((a + 11 * d + 22 * e) // 451) + 114
    return date(year, f // 31, f % 31 + 1)


def _weekday_of_month(year: int, month: int, weekday: int, nth: int) -> date:
    """The nth weekday (Monday is 0) of a month."""
    first = date(year, month, 1)
    return first + timedelta(days=(weekday - first.weekday()) % 7 + 7 * (nth - 1))


def _holidays(year: int) -> list[tuple[str, str, date]]:
    """The holidays a post may mention, as name, who the wish is for and day. The ones most players celebrate come first.

    The country ones are for countries with at least 10 players on Main in 90 days (checked December 2026). They are
    about food, family or a party: no remembrance, political or contested days.
    """
    easter = _easter(year)
    kings_day = date(year, 4, 27)
    if kings_day.weekday() == 6:
        kings_day -= timedelta(days=1)
    return [
        ("Christmas", "everyone celebrating", date(year, 12, 25)),
        ("New Year's Day", "everyone", date(year, 1, 1)),
        ("Halloween", "everyone", date(year, 10, 31)),
        ("Easter", "everyone celebrating", easter),
        ("Valentine's Day", "everyone, friends as much as couples", date(year, 2, 14)),
        ("Thanksgiving", "American players", _weekday_of_month(year, 11, 3, 4)),
        ("Independence Day", "American players", date(year, 7, 4)),
        ("17 May, Norway's national day, and Minecraft's birthday", "Norwegian players and Minecraft",
         date(year, 5, 17)),
        ("Pancake Day", "British players", easter - timedelta(days=47)),
        ("Canadian Thanksgiving", "Canadian players", _weekday_of_month(year, 10, 0, 2)),
        ("St Nicholas Day", "German and Polish players", date(year, 12, 6)),
        ("King's Day", "Dutch players", kings_day),
    ]


def _holidays_from(friday: date) -> list[tuple[str, str, date]]:
    """The holidays from a post's Friday up to the day before the next post."""
    last = friday + timedelta(days=6)
    found = [holiday for year in range(friday.year, last.year + 1) for holiday in _holidays(year)]
    return [holiday for holiday in found if friday <= holiday[2] <= last]


def _post_friday(week: str) -> date | None:
    match = re.fullmatch(r"(\d{4})-W(\d{2})", week)
    if match is None:
        return None
    try:
        return date.fromisocalendar(int(match.group(1)), int(match.group(2)), 5)
    except ValueError:
        return None


def season_holiday(week: str) -> tuple[str, str, date] | None:
    """The one holiday a week's post mentions, or None.

    It is the most celebrated one before the next post. When two share a week, the other one moves to the next
    post if that has none of its own and it was at most three days before. No holiday is in two posts.
    """
    friday = _post_friday(week)
    if friday is None:
        return None
    ahead = _holidays_from(friday)
    if ahead:
        return ahead[0]
    left = _holidays_from(friday - timedelta(days=7))[1:]
    return next((holiday for holiday in left if friday - holiday[2] <= timedelta(days=3)), None)


def _season_rule(week: str) -> str:
    holiday = season_holiday(week)
    if holiday is None:
        return "Mention no holiday in this post, unless a staff note does."
    name, who, day = holiday
    days = (day - _post_friday(week)).days
    if days < 0:
        when, how = f"was on {day:%A}", "Say you hope they had a good one."
    elif days <= 1:
        when, how = f"is on {day:%A}", "Wish them a good one."
    else:
        when, how = f"is on {day:%A}, {days} days later", f"Name the day ({day:%A}) in the wish."
    return (
        f"This post is planned for Friday {week_line(week)}. {name} {when}. Put one short, friendly wish for it in the "
        f"hello or the sign-off, once in the whole post, meant for {who}. {how} Don't write \"today\" or \"tomorrow\" about it, because a post can go out late. "
        "Mention no other holiday. Not everyone "
        "celebrates, so assume nothing about the reader and bring in no religion or politics. Keep it out of the title "
        "and the change sections, and never suggest a seasonal event, gift or item in the game unless the facts or "
        "notes show one."
    )


def title_lines(label: str, act: str | None) -> list[str]:
    if act:
        return [f"# {act}", f"## Update {label}"]
    return [f"# Update {label}"]


def _title_rule(label: str, act: str | None) -> str:
    if act:
        return (
            f"This is an act change week: start with `# {act}`, then `## Update {label}`. "
            f"Explain what the new act changes for players in `# {act} Changes`, before Balance Changes."
        )
    return f"Start with `# Update {label}`."


# Balance first, then systems, then skill mechanics, then looks and vehicles.
_FILE_RANKS = (
    ("MMOCore/", 0),
    ("MythicLib/", 1),
    ("MMOItems/", 1),
    ("AdvancedCrafting/", 1),
    ("Magic/", 1),
    ("MythicMobs/", 3),
    ("VehicleFramework/vehicles/", 4),
    ("ArmourShop/", 4),
    ("ItemsAdder/", 4),
)
_FILE_BUDGET = 30_000
_ENTRY_DETAILS = 80
_GROUP_FROM = 3
_GROUP_NAMES = 15


def _file_rank(path: str) -> int:
    for prefix, rank in _FILE_RANKS:
        if path.startswith(prefix):
            return rank
    return 2


def _grouped(entries: list[Any]) -> list[tuple[list[str], str, list[str]]]:
    """Entries as names, kind and details. Entries that changed the same way become one."""
    groups: dict[tuple[str, tuple[str, ...]], list[str]] = {}
    for entry in entries:
        if isinstance(entry, dict):
            details = tuple(str(detail) for detail in entry.get("details") or [])
            groups.setdefault((str(entry.get("kind")), details), []).append(str(entry.get("name")))
    found: list[tuple[list[str], str, list[str]]] = []
    for (kind, details), names in groups.items():
        if len(names) >= _GROUP_FROM and details:
            found.append((names, kind, list(details)))
        else:
            found += [([name], kind, list(details)) for name in names]
    return found


def _render_file(item: dict[str, Any]) -> str:
    lines = [f"## {item.get('path')} ({item.get('kind')})"]
    for names, kind, details in _grouped(item.get("entries") or []):
        if len(details) > _ENTRY_DETAILS:
            details = details[:_ENTRY_DETAILS] + [f"and {len(details) - _ENTRY_DETAILS} more"]
        shown = ", ".join(names[:_GROUP_NAMES])
        if len(names) > 1:
            more = f" and {len(names) - _GROUP_NAMES} more" if len(names) > _GROUP_NAMES else ""
            head = f"- {len(names)} of them ({kind}): {shown}{more}"
        else:
            head = f"- {shown} ({kind})"
        lines.append(head + (": " + "; ".join(details) if details else ""))
    text = "\n".join(lines)
    if len(text) > _FILE_BUDGET:
        text = text[:_FILE_BUDGET].rsplit("\n", 1)[0] + "\n- (more changes in this file)"
    return text


def render_facts(facts: dict[str, Any], budget: int = _FACTS_BUDGET) -> str:
    """The facts as plain text for the writer, trimmed to fit the prompt."""
    lines: list[str] = []
    if facts.get("carried"):
        lines.append("These weeks are in order. Combine repeated changes, use the last value and omit reversals.")
    if facts.get("partial"):
        lines.append("Note: coverage is partial. Some changes may be missing.")
    plugins = [item for item in facts.get("plugins") or [] if isinstance(item, dict)]
    if plugins:
        lines.append("Plugin updates on the main server:")
        for item in plugins:
            old, new = item.get("old") or "none", item.get("new") or "removed"
            lines.append(f"- {item.get('plugin')}: {old} --> {new}")
            for subject in item.get("commits") or []:
                lines.append(f"  - {subject}")
                detail = (item.get("details") or {}).get(subject)
                if detail:
                    lines.append(f"    Developer description: {detail}")
    files = [item for item in facts.get("files") or [] if isinstance(item, dict)]
    if files:
        lines.append("Config changes, start of week --> end of week:")
        for item in sorted(files, key=lambda found: (_file_rank(str(found.get("path") or "")), found.get("path"))):
            lines.append(_render_file(item))
    hidden = facts.get("hidden") or {}
    if isinstance(hidden, dict) and hidden:
        lines.append("Hidden (count only, never name or describe):")
        for plugin, count in sorted(hidden.items()):
            lines.append(f"- {plugin}: {count} changed entries")
    text = "\n".join(lines)
    if len(text) > budget:
        text = text[:budget].rsplit("\n", 1)[0] + "\n(more changes were left out to fit)"
    return text or "No changes were found this week."


def facts_truncated(rendered: str) -> bool:
    """True when render_facts() clipped a file or the overall facts to fit its budget."""
    return any(marker in rendered for marker in (
        "(more changes in this file)", "(more changes were left out to fit)", " more entries (changed)",
    )) or bool(re.search(r"\band \d+ more\b", rendered))


def compose_prompt(
    facts: dict[str, Any],
    *,
    week: str,
    label: str,
    act: str | None,
    page_url: str,
    previous: list[str] | None = None,
    previous_extras: list[str] | None = None,
    previous_technical: list[str] | None = None,
    feedback: str | None = None,
    examples: list[list[str]] | None = None,
    notes: list[str] | None = None,
) -> str:
    guide = _GUIDE.format(
        title_rule=_title_rule(label, act),
        week_line=week_line(week),
        season_rule=_season_rule(week),
        page_url=f"{page_url.rstrip('/')}/{week}",
        target=TARGET_MESSAGES,
        words=TARGET_WORDS,
    )
    parts = [guide, _GLOSSARY, _ACT_SYSTEM]
    if examples:
        parts.append(
            "Earlier posts, newest first. Use them ONLY to see what players were already told, to pick starting "
            "numbers and to avoid reusing their greeting, jokes and sign-off; follow the voice, bolding and layout rules above even when earlier posts look different. "
            "The facts can overlap with them: never announce a change again. When an earlier post already announced "
            "part of a number change, start from the newest post's final value: if it said `18 --> 15` and the facts say "
            "`18 --> 11`, write `15 --> 11`. If it already gave the final value, leave the change out:"
        )
        parts += [json.dumps(example, ensure_ascii=False) for example in examples]
    numbered_notes, numbered_facts = grouped_inputs(facts, notes)
    if notes:
        parts.append(
            "Staff notes for this week, oldest first. Staff wrote them quickly while shipping the changes, and they "
            "say why. They cover only part of the week. Every note belongs in the post unless an earlier post already "
            "told players or a later change undid it. A note wins over the developer descriptions, but when the config "
            "changes end on another number, that final number is right and the note only gives the reason. Rewrite "
            "notes into clean, natural player-facing prose instead of copying their phrasing word for word:"
        )
        parts.append(numbered_notes)
    parts += ["Facts:", numbered_facts]
    if previous and feedback:
        parts += [
            "Current post:",
            json.dumps(previous, ensure_ascii=False),
            "Current website smaller changes (`web_extras`):",
            json.dumps(previous_extras or [], ensure_ascii=False),
            "Current Under the hood (under_the_hood):", json.dumps(previous_technical or [], ensure_ascii=False),
            "Staff feedback on the current post. It is an instruction, not new wording, unless staff clearly "
            "give a sentence to publish. Apply every point of it. Staff know the server: what they state is true "
            "even when the facts do not show it, and it wins over the facts and the rules on length, structure "
            "and what to leave out. The rules on mentions, hidden things and message size still apply. Keep every line "
            "and item in either website list the feedback is not about exactly as it is in the current post:",
            feedback,
        ]
    return "\n\n".join(parts)


def feedback_review_prompt(
    previous: list[str], feedback: str, previous_extras: list[str] | None = None,
    previous_technical: list[str] | None = None
) -> str:
    """The second pass of a rewrite after staff feedback. The worker puts the draft after it.

    It leaves the facts out: staff decide what is true here, and the call stays small.
    """
    return "\n\n".join([
        "Answer from this message only. A weekly update post was rewritten after staff feedback. Check the draft "
        'below and return the corrected post as one JSON object and nothing else: {"messages": ["first", "second"], "web_extras": [], "under_the_hood": [], "coverage": []}\n'
        "- Preserve private coverage IDs and omission reasons. Update references to match final lines.\n"
        "- Every point of the staff feedback is applied, everywhere it fits. What staff state counts as true.\n"
        "- Every line of the current post that the feedback is not about is still there, word for word.\n"
        "- Every item in either website list the feedback is not about is still there, word for word; drop or revise only what "
        "contradicts the feedback or is already in `messages`.\n"
        "- A number is the same as in the current post, unless the feedback is about it or asks for new details.\n"
        "- Each message stays under 1900 characters, with no mentions, emojis or em dashes.\n"
        "Change nothing else.",
        "Current post:",
        json.dumps(previous, ensure_ascii=False),
        "Current website smaller changes (`web_extras`):",
        json.dumps(previous_extras or [], ensure_ascii=False),
        "Current Under the hood (under_the_hood):", json.dumps(previous_technical or [], ensure_ascii=False),
        "Staff feedback:",
        feedback,
        "Draft:",
    ])


def improve_prompt(prompt: str) -> str:
    """The second pass: what is missing and how it reads. The worker puts the draft after it."""
    return "\n\n".join([
        prompt,
        "The message above was the writing task, and a draft was written for it. Read the draft below as a player and "
        "as the staff member who signs it, and return a better version in the same JSON form:\n"
        "- Go through the staff notes, the plugin updates and the config changes one by one. Add every change players "
        "would notice that the draft misses, such as a new thing they can do, how something they use now works, or a "
        "new stat of a class. Fold small ones into a line that is already there.\n"
        "- Say why where the notes, a developer description or an earlier post give the reason and the draft leaves "
        "it out. Most big changes should have one short reason.\n"
        "- Make every line clear to someone who has not followed the week. A number says what it is, such as a "
        "cooldown. Cut settings players never think about and lines that only a few would care about.\n"
        "- Rewrite a sentence that only repeats the bullets below it, gives a reason nothing supports, or sounds like "
        "a generated list or passive manual (\"was added\", \"were adjusted\", \"can be fried\"). Collapse 1-bullet "
        "subheadings into short plain paragraphs (never leaving a loose paragraph after a `## ` subheading), strip "
        "repetitive `**Bold**` bullet openers, cut stiff phrases like \"this week brings\", \"until now\" or "
        "\"with the changes above\", use British English throughout, and match the voice of a staff member talking "
        "directly to players.\n"
        f"- Count the words. When it is over about {TARGET_WORDS}, shorten: cut what few players would miss, such as "
        "small extras of a new feature, before anything that changes how people play. "
        f"At most {TARGET_MESSAGES} messages.\n"
        "- Check that it sounds like a person wrote it: a short hello that isn't a copy of an earlier post's, a sign-off "
        "before the website line, at most two jokes and none when the joke rules say so, and nothing made up to seem friendly.\n"
        "- Keep what is already good, and use only what the facts and notes support.\n"
        "- Also tighten both website lists: plain English, no plugin/repo prefixes, no internal or staff items, and nothing "
        "already covered in `messages`.",
        "Draft:",
    ])


def review_prompt(prompt: str) -> str:
    """The last pass: is every line right. The worker puts the draft after it."""
    return "\n\n".join([
        prompt,
        "The message above was the writing task, and a draft was written for it. Check the draft below now and "
        "return the corrected post in the same JSON form:\n"
        "- Compare every number, name and behaviour with the staff notes and the facts. Correct or delete what "
        "neither supports. Every staff note is in the post, unless an earlier post already told players or a later "
        "change undid it. One sentence can cover many notes about the look of messages.\n"
        "- Compare every `Old --> New` with the earlier posts. The old number is what players were last told or had at "
        "the start of the week, and the new number is the one at the end of the week. Remove anything already "
        "announced and any step in between.\n"
        "- The hello, the sign-off and the holiday wish the task asks for need no support from the facts. Keep them, but "
        "delete any story, player reaction, in-game event, gift or promise in them that the facts and notes don't show.\n"
        "- For every joke, find the fact or note that makes it true. Put a plain sentence in its place when there is none, "
        "when it gets a game mechanic wrong, or when it breaks a rule about jokes. Keep the ones that pass.\n"
        "- Check who each effect reaches, and that a stat several classes or items share is not given to one of them.\n"
        "- Apply every rule again: nothing hidden, nothing staff-only, no chances, roll counts or creature stats.\n"
        "- Apply the same hidden, staff-only and deduplication rules to both website lists. Update coverage references to the final wording.\n"
        "- Keep the wording of every line that is already right; only rewrite when fixing a fact, number or rule "
        "violation. Keep the order and the message limits.",
        "Draft:",
    ])


def unsafe_line(line: str) -> bool:
    return bool(
        re.search(r"\bG:[0-9a-f]+\b", line)
        or hidden_knowledge_warning(line)
        or _SECRET.search(line)
        or _DIFF.search(line)
        or _EXPLOIT.search(line)
        or _PERMISSION.search(line)
        or _COORDS.search(line)
    )


def clean_message(text: str) -> str:
    text = _FENCE.sub("", text.strip()).strip()
    text = _MENTION.sub("", text).replace("—", ", ").replace("–", "-")
    text = _EMOJI.sub("", text)
    # Removed emojis and mentions leave double spaces. Leading indentation stays for nested lists.
    text = re.sub(r"(?<=\S) {2,}", " ", text)
    lines = [line.rstrip() for line in text.splitlines() if not unsafe_line(line)]
    text = re.sub(r"\n{3,}", "\n\n", "\n".join(lines)).strip()
    text = _TIGHT_AFTER_HEADING.sub(r"\1\n", text)
    return _TIGHT_BEFORE.sub("\n", text)


def split_message(text: str, limit: int) -> list[str]:
    """Pieces under `limit`, cut at headings first and then at line breaks."""
    if len(text) <= limit:
        return [text]
    pieces: list[str] = []
    current = ""
    for line in text.splitlines(keepends=True):
        if len(line) > limit:
            line = line[: limit - 2] + "…\n"
        heading = line.startswith("#")
        if current and (len(current) + len(line) > limit or (heading and len(current) > limit * 0.6)):
            pieces.append(current.strip())
            current = ""
        current += line
    if current.strip():
        pieces.append(current.strip())
    return pieces


def fit_messages(messages: list[str]) -> list[str]:
    fitted: list[str] = []
    for message in messages:
        limit = FIRST_LIMIT if not fitted else DISCORD_LIMIT - 50
        fitted.extend(piece for piece in split_message(message, limit) if piece)
    return fitted


def pack_messages(messages: list[str]) -> list[str]:
    """Join short neighbours, so the post takes as few Discord messages as its text needs."""
    packed: list[str] = []
    for message in messages:
        limit = FIRST_LIMIT if len(packed) < 2 else DISCORD_LIMIT - 50
        sep = "\n" if _TIGHT_HEAD.match(message) else "\n\n"
        if packed and len(packed[-1]) + len(sep) + len(message) <= limit:
            packed[-1] += sep + message
        else:
            packed.append(message)
    return packed


def messages_from_response(payload: dict[str, Any], *, pack: bool = False) -> list[str]:
    """The post's messages. `pack` joins short ones, which would undo a split staff asked for."""
    raw = payload.get("messages")
    if not isinstance(raw, list):
        raise FeedbackError("The writer did not return any messages.")
    cleaned = [clean_message(item) for item in raw if isinstance(item, str)]
    messages = fit_messages([item for item in cleaned if item])
    if pack:
        messages = pack_messages(messages)
    if not messages:
        raise FeedbackError("The writer returned an empty post.")
    if len(messages) > MAX_MESSAGES:
        raise FeedbackError("The writer returned a post that is too long for Discord.")
    return messages


_MAX_WEB_EXTRAS = 40
_LEADING_BULLET = re.compile(r"^\s*[-*•]+\s*")


def web_extras_from_response(payload: dict[str, Any], key: str = "web_extras") -> list[str]:
    """Clean, deduplicated plain-English bullets for the website's smaller & technical section."""
    raw = payload.get(key)
    if not isinstance(raw, list):
        return []
    extras: list[str] = []
    seen: set[str] = set()
    for item in raw:
        if not isinstance(item, str):
            continue
        cleaned = " ".join(_LEADING_BULLET.sub("", clean_message(item)).split())
        if not cleaned or unsafe_line(cleaned):
            continue
        key = cleaned.lower()
        if key in seen:
            continue
        seen.add(key)
        extras.append(cleaned)
        if len(extras) >= _MAX_WEB_EXTRAS:
            break
    return extras


_INTERNAL_SUBJECT = re.compile(
    r"(?i)(^manifest:|build scaffolding|import original|initial import|"
    r"\bstaff panel\b|\bfrom the console\b|\breddit ad\b)"
)


def _plain_subject(subject: str) -> str:
    """A commit subject without its `fix:` prefix, or empty for technical work."""
    kind, text = _split_conventional(subject)
    if (
        _KIND_SECTION.get(kind) == "technical"
        or _NOT_PLAYER_FACING.search(text)
        or _TEST_WORK.search(text)
        or _INTERNAL_SUBJECT.search(text)
    ):
        return ""
    return text[:1].upper() + text[1:]


_TEST_WORK = re.compile(r"(?i)\b(coverage|tests?|ci|refactor)\b")


_VAGUE_KEYS = frozenset({"base", "per-level", "value", "amount"})


def _readable(detail: str) -> str:
    """`attributes.max_health.base: 30 --> 28` as `max health base: 30 --> 28`."""
    path, _, change = detail.partition(": ")
    parts = path.split(".")
    keep = parts[-2:] if len(parts) > 1 and parts[-1] in _VAGUE_KEYS else parts[-1:]
    name = " ".join(keep).replace("_", " ").replace("-", " ")
    return f"{name}: {change}" if change else detail


def _unsettled(note: str, facts: dict[str, Any]) -> bool:
    """A note with numbers about something the configs also changed.

    The plain post has no writer to settle which number is final, so the configs speak alone.
    """
    if not re.search(r"\d", note):
        return False
    names: set[str] = set()
    for item in facts.get("files") or []:
        for entry in (item or {}).get("entries") or []:
            if not isinstance(entry, dict):
                continue
            names.add(str(entry.get("name") or ""))
            for detail in entry.get("details") or []:
                # A skill inside a class is a capitalised part of the path.
                names.update(part for part in str(detail).partition(": ")[0].split(".") if part[:1].isupper())
    return any(len(name) > 2 and re.search(rf"(?i)\b{re.escape(name)}", note) for name in names)


def fallback_messages(
    facts: dict[str, Any],
    *,
    week: str,
    label: str,
    act: str | None,
    page_url: str,
    notes: list[str] | None = None,
) -> list[str]:
    """A plain post from the staff notes and the facts, for when the writer is unavailable."""
    lines = title_lines(label, act) + [f"-# {week_line(week)}", "", "Here is what changed on the server this week."]
    plugins = [item for item in facts.get("plugins") or [] if isinstance(item, dict)]
    subjects = [
        _plain_subject(str(subject))
        for item in plugins
        for subject in item.get("commits") or []
        if _plain_subject(str(subject))
    ]
    notes = [note for note in notes or [] if not _unsettled(note, facts)]
    if notes:
        lines += ["", "## This week"] + [f"- {note}" for note in notes]
    if subjects:
        lines += ["", "## Changes"]
        lines += [f"- {subject}" for subject in subjects[:25]]
    # Resolve each entry before limiting the fallback. Preserve the first
    # position so an updated entry does not fall off the end of a busy week.
    latest = {}
    for item in facts.get("files") or []:
        for entry in (item or {}).get("entries") or []:
            if not isinstance(entry, dict) or entry.get("name") == "settings":
                continue
            key = (item.get("path"), entry.get("source") or entry.get("name"))
            latest[key] = entry
    entries = []
    for entry in latest.values():
        details = [_readable(str(detail)) for detail in entry.get("details") or []][:4]
        if entry.get("kind") == "added":
            entries.append(f"- **{entry.get('name')}** is new")
        elif entry.get("kind") == "removed":
            entries.append(f"- **{entry.get('name')}** was removed")
        elif details:
            entries.append(f"- **{entry.get('name')}:** " + "; ".join(details))
    if entries:
        lines += ["", "## Adjustments"] + entries[:40]
    if facts.get("hidden"):
        lines += ["", "-# There are also new things to discover."]
    lines += ["", f"-# Read on the website: <{page_url.rstrip('/')}/{week}>"]
    text = clean_message("\n".join(lines))
    return fit_messages([text])[:MAX_MESSAGES]


_GROUP = re.compile(r"(?m)^\[(G:[0-9a-f]+)\] (.+)$")
_REASONS = {"hidden", "staff-only", "exploit", "reverted", "duplicate", "trivial"}


def grouped_inputs(facts: dict, notes: list[str] | None) -> tuple[str, str]:
    """Number a note, commit, version-only change or grouped config delta once."""
    def mark(line: str, context: str = "Staff note", detail: str = "") -> str:
        # A note added while the writer runs must not inherit another group's credit.
        key = hashlib.blake2s(f"{context}|{line}|{detail}".encode(), digest_size=6).hexdigest()
        return f"[G:{key}] {line}"

    numbered = "\n".join(mark("- " + " ".join(note.split())) for note in notes or [])
    context = ""
    lines = render_facts(facts).splitlines()
    for i, line in enumerate(lines):
        if line.startswith("Hidden (count only"):
            break
        if line.startswith("## "):
            context = line
        if line.startswith(("- ", "  - ")) and not line.startswith("- (more changes"):
            if i + 1 < len(lines) and lines[i + 1].startswith("  - ") and line.startswith("- "):
                context = line
                continue
            detail = lines[i + 1] if i + 1 < len(lines) and lines[i + 1].startswith("    Developer") else ""
            lines[i] = mark(line, context if line.startswith("  ") or context.startswith("## ") else "", detail)
    return numbered, "\n".join(lines)


def missing_groups(prompt: str, payload: dict) -> dict[str, str]:
    """Only credit a reference if that entire line survives the public filters."""
    groups = {}
    context = ""
    lines = prompt.splitlines()
    for i, line in enumerate(lines):
        if line.startswith(("## ", "Staff notes for this week", "Facts:")) or (
            line.startswith("- ") and " --> " in line
        ):
            context = line if line.startswith(("## ", "- ")) else ""
        hit = _GROUP.fullmatch(line)
        if hit:
            detail = lines[i + 1] if i + 1 < len(lines) and lines[i + 1].startswith("    Developer") else ""
            prefix = context if hit[2].startswith("  ") or context.startswith("## ") else ""
            groups[hit[1]] = " ".join(x for x in (prefix, hit[2], detail) if x)
    if not groups:
        return {}
    public = {
        "messages": {line.strip() for msg in messages_from_response(payload, pack=True) for line in msg.splitlines()},
        "web_extras": set(web_extras_from_response(payload)),
        "under_the_hood": set(web_extras_from_response(payload, "under_the_hood")),
        "omitted": _REASONS,
    }
    coverage = payload.get("coverage")
    for item in coverage if isinstance(coverage, list) else []:
        if not isinstance(item, dict):
            continue
        line = str(item.get("line", "")).strip()
        if len(line.splitlines()) != 1:
            continue
        section = str(item.get("section"))
        if section in ("web_extras", "under_the_hood"):
            cleaned = web_extras_from_response({"web_extras": [line]})
            line = cleaned[0] if cleaned else ""
        elif section == "messages":
            line = clean_message(line)
        if line and line in public.get(section, set()):
            groups.pop(str(item.get("id")), None)
    return groups
