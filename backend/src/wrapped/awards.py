"""What Wrapped ranks players on, and the kind of player each one was.

An award is (id, title, unit, source, keys). `source` is a vanilla stats
category, `tfmc:<category>`, or `season` for the counts in build.season(); a key ending in `*` or starting with `*` matches
a suffix or prefix. Distances are stored in centimetres and shown in kilometres.
"""
from __future__ import annotations

TOOLS = ("_pickaxe", "_axe", "_shovel", "_hoe", "_sword")

AWARDS = (
    ("stone", "Breaking stone", "blocks", "mined", ("stone", "deepslate", "andesite", "granite", "diorite", "tuff")),
    ("logs", "Cutting trees", "logs", "mined", ("*_log",)),
    ("coal", "Digging coal", "ore", "mined", ("coal_ore", "deepslate_coal_ore")),
    ("iron", "Digging iron", "ore", "mined", ("iron_ore", "deepslate_iron_ore")),
    ("copper", "Digging copper", "ore", "mined", ("copper_ore", "deepslate_copper_ore")),
    ("gold", "Digging gold", "ore", "mined", ("gold_ore", "deepslate_gold_ore")),
    ("redstone", "Digging redstone", "ore", "mined", ("redstone_ore", "deepslate_redstone_ore")),
    ("diamond", "Digging diamonds", "ore", "mined", ("diamond_ore", "deepslate_diamond_ore")),
    ("amethyst", "Breaking amethyst", "blocks", "mined", ("amethyst_*", "*_amethyst_bud")),
    ("dirt", "Digging dirt", "blocks", "mined", ("dirt", "grass_block", "gravel", "sand", "clay", "mud", "podzol")),
    ("leaves", "Breaking leaves", "blocks", "mined", ("*_leaves",)),
    ("moss", "Breaking moss", "blocks", "mined", ("moss_*",)),
    ("wheat", "Harvesting wheat", "crops", "mined", ("wheat",)),
    ("roots", "Harvesting vegetables", "crops", "mined", ("carrots", "potatoes", "beetroots")),
    ("seeds", "Planting seeds", "seeds", "used", ("*_seeds",)),
    ("saplings", "Planting trees", "saplings", "used", ("*_sapling",)),
    ("scaffolding", "Placing scaffolding", "pieces", "used", ("scaffolding",)),
    ("bricks", "Placing bricks", "blocks", "used", ("*_bricks", "bricks")),
    ("planks", "Placing planks", "blocks", "used", ("*_planks",)),
    ("stairs", "Placing stairs", "blocks", "used", ("*_stairs",)),
    ("glass", "Placing glass", "blocks", "used", ("*glass", "*glass_pane")),
    ("lights", "Placing lights", "lights", "used", ("torch", "lantern", "candle", "*_candle", "soul_torch", "soul_lantern")),
    ("shears", "Using shears", "uses", "used", ("shears",)),
    ("bread", "Eating bread", "bread", "used", ("bread",)),
    ("bows", "Shooting a bow", "shots", "used", ("bow", "crossbow")),
    ("shield", "Using a shield", "blocks", "used", ("shield",)),
    ("tools", "Breaking tools", "tools", "broken", ("*",)),
    ("fish", "Catching fish", "fish", "custom", ("fish_caught",)),
    ("bred", "Raising animals", "animals", "custom", ("animals_bred",)),
    ("silverfish", "Killing silverfish", "kills", "killed", ("silverfish",)),
    ("zombies", "Killing zombies", "kills", "killed", ("zombie",)),
    ("skeletons", "Killing skeletons", "kills", "killed", ("skeleton",)),
    ("duels", "Killing other players", "kills", "custom", ("player_kills",)),
    ("jumps", "Jumping", "jumps", "custom", ("jump",)),
    ("walk", "Walking", "km", "custom", ("walk_one_cm",)),
    ("sprint", "Running", "km", "custom", ("sprint_one_cm",)),
    ("horse", "Riding", "km", "custom", ("horse_one_cm",)),
    ("swim", "Swimming", "km", "custom", ("swim_one_cm",)),
    ("boat", "Boating", "km", "custom", ("boat_one_cm",)),
    ("climb", "Climbing", "km", "custom", ("climb_one_cm",)),
    ("crouch", "Sneaking", "km", "custom", ("crouch_one_cm",)),
    ("chests", "Opening chests", "chests", "custom", ("open_chest", "open_barrel")),
    ("bells", "Ringing bells", "rings", "custom", ("bell_ring",)),
    ("music", "Playing music", "records", "custom", ("play_record",)),
    ("beds", "Sleeping", "nights", "custom", ("sleep_in_bed",)),
    ("flowers", "Putting flowers in pots", "flowers", "custom", ("pot_flower",)),
    ("speech", "Speaking in character", "lines", "tfmc:rpcharacters", ("messages_rp",)),
    ("emotes", "Acting", "actions", "tfmc:rpcharacters", ("messages_action",)),
    ("whispers", "Whispering", "whispers", "tfmc:rpcharacters", ("messages_whisper",)),
    ("shouts", "Shouting", "shouts", "tfmc:rpcharacters", ("messages_shout", "messages_yell")),
    ("helper", "Helping in chat", "messages", "tfmc:rpcharacters", ("messages_helper",)),
    ("alloys", "Mixing alloys", "alloys", "tfmc:advancedcrafting", ("alloys_crafted",)),
    ("armour", "Making armour", "pieces", "tfmc:advancedcrafting", ("items_crafted_armor",)),
    ("weapons", "Making weapons", "weapons", "tfmc:advancedcrafting", ("items_crafted_weapons",)),
    ("sewing", "Sewing", "stitches", "tfmc:advancedcrafting", ("hits_sew",)),
    ("whittling", "Carving wood", "cuts", "tfmc:advancedcrafting", ("hits_whittle",)),
    ("captain", "Driving vehicles", "trips", "season", ("voyages",)),
    ("lore", "Finding secrets", "secrets", "season", ("lore",)),
    ("people", "Meeting people", "characters", "season", ("met",)),
    ("inventor", "Making new alloys", "alloys", "season", ("forged",)),
    ("engraving", "Engraving", "marks", "tfmc:advancedcrafting", ("hits_engrave", "hits_etch")),
)

# id: (what decides it, title, lines). The measure names are build.MEASURES keys.
# Many players read English as a second language: one word they know, and no idioms.
ARCHETYPES = {
    "miner": ("mined", "The Miner", (
        "When there is a new hole in the map, people look at you.",
        "You went down for one more ore. That was weeks ago.",
    )),
    "forester": ("logs", "The Woodcutter", (
        "The trees know your name. They are afraid of it.",
        "Many roofs in Vardera started with your axe.",
    )),
    "farmer": ("farmed", "The Farmer", (
        "Nations come and go. Somebody still has to grow the wheat.",
        "Without you, everyone would be hungry.",
    )),
    "fisher": ("fish", "The Fisher", (
        "There were wars. You were by the water.",
        "You are quiet, patient and a little wet.",
    )),
    "builder": ("placed", "The Builder", (
        "Other people have ideas. You have blocks.",
        "Vardera looks different because of you.",
    )),
    "fighter": ("kills", "The Fighter", (
        "You solve problems with a sword.",
        "Something made a noise in the dark. You went to look.",
    )),
    "traveller": ("travelled", "The Explorer", (
        "Your home is the place where you logged off.",
        "You know the roads better than the people who built them.",
    )),
    "storyteller": ("speech", "The Talker", (
        "Many stories this season started in your chat box.",
        "You always have something to say.",
    )),
    "smith": ("crafted", "The Crafter", (
        "Somebody is wearing your work right now.",
        "If people need a tool, they ask you.",
    )),
    "merchant": ("sold", "The Trader", (
        "Everyone needs something. You were selling it.",
        "You say it is not about the money. It is about the money.",
    )),
    "captain": ("voyages", "The Captain", (
        "If it can fly, float or drive, you have been at the wheel.",
        "You see the ground mostly from above.",
    )),
    "scholar": ("lore", "The Detective", (
        "You read the signs that other people walk past.",
        "Vardera has fewer secrets because of you.",
    )),
    "newcomer": (None, "The Beginner", (
        "Your story here has just started.",
        "Every big story starts with a few quiet days.",
    )),
}
