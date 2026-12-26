const TFMC = "/wiki/textures/mmoitems";
const VANILLA = "/wiki/textures/vanilla";

/** The item that stands for each kind of player, by archetype id: 16 by 16 pictures. */
const EMBLEMS: Record<string, string> = {
  miner: `${TFMC}/mythril_pickaxe.png`,
  forester: `${TFMC}/iron_axe.png`,
  farmer: `${VANILLA}/wheat.png`,
  fisher: `${TFMC}/steel_hook.png`,
  builder: `${TFMC}/pointing_trowel.png`,
  fighter: `${VANILLA}/iron_sword.png`,
  traveller: `${VANILLA}/recovery_compass.png`,
  storyteller: `${TFMC}/lute.png`,
  smith: `${TFMC}/forging_hammer.png`,
  merchant: `${TFMC}/stack_of_coins.png`,
  captain: `${TFMC}/vehicle_repair.png`,
  scholar: "/wiki/textures/magic_crafting/strong_binding_tome.png",
  newcomer: `${TFMC}/iron_key.png`,
};

export const emblem = (archetype: string): string => EMBLEMS[archetype] ?? EMBLEMS.newcomer;

/** What stands for each award in backend/src/wrapped/awards.py: an item's picture, or a block's id. */
const ITEMS: Record<string, string> = {
  coal: `${VANILLA}/coal.png`,
  iron: `${VANILLA}/raw_iron.png`,
  copper: `${VANILLA}/copper_ingot.png`,
  gold: `${VANILLA}/raw_gold.png`,
  diamond: `${VANILLA}/diamond.png`,
  amethyst: `${VANILLA}/amethyst_shard.png`,
  wheat: `${VANILLA}/wheat.png`,
  roots: `${VANILLA}/carrot.png`,
  seeds: `${VANILLA}/wheat_seeds.png`,
  lights: `${VANILLA}/redstone_torch.png`,
  shears: `${VANILLA}/shears.png`,
  bread: `${VANILLA}/wheat.png`,
  bows: `${VANILLA}/arrow.png`,
  tools: `${VANILLA}/iron_pickaxe.png`,
  fish: `${VANILLA}/tropical_fish.png`,
  bred: `${VANILLA}/egg.png`,
  silverfish: `${VANILLA}/iron_sword.png`,
  zombies: `${VANILLA}/iron_sword.png`,
  skeletons: `${VANILLA}/bone.png`,
  shield: `${VANILLA}/leather_chestplate.png`,
  duels: `${TFMC}/iron_hunting_knife.png`,
  jumps: `${VANILLA}/slime_ball.png`,
  walk: `${TFMC}/iron_boots.png`,
  sprint: `${TFMC}/iron_boots.png`,
  crouch: `${TFMC}/iron_boots.png`,
  horse: `${VANILLA}/saddle.png`,
  swim: `${VANILLA}/salmon.png`,
  climb: `${VANILLA}/ladder.png`,
  chests: `${TFMC}/iron_key.png`,
  bells: `${VANILLA}/bell.png`,
  music: `${TFMC}/disc1.png`,
  flowers: `${VANILLA}/poppy.png`,
  speech: `${VANILLA}/writable_book.png`,
  helper: `${VANILLA}/writable_book.png`,
  emotes: `${VANILLA}/feather.png`,
  whispers: `${VANILLA}/paper.png`,
  shouts: `${TFMC}/trumpet.png`,
  alloys: `${TFMC}/steel_ingot.png`,
  inventor: `${TFMC}/mythril_ingot.png`,
  armour: `${VANILLA}/leather_chestplate.png`,
  weapons: `${VANILLA}/iron_sword.png`,
  sewing: `${TFMC}/sewing_needle.png`,
  whittling: `${TFMC}/whittling_tool.png`,
  engraving: `${TFMC}/engraving_tool.png`,
  captain: `${TFMC}/vehicle_repair.png`,
  lore: EMBLEMS.scholar,
  people: `${VANILLA}/book.png`,
};
const BLOCKS: Record<string, string> = {
  stone: "stone",
  logs: "oak_log",
  redstone: "redstone_ore",
  dirt: "dirt",
  leaves: "oak_leaves",
  moss: "moss_block",
  saplings: "spruce_leaves",
  scaffolding: "oak_planks",
  bricks: "bricks",
  planks: "oak_planks",
  stairs: "stone_bricks",
  glass: "glass",
  boat: "oak_planks",
  beds: "red_wool",
};

/** An item's picture, or else a block's id. */
export const awardPicture = (award: string): [picture: string, block?: string] =>
  BLOCKS[award] ? ["", BLOCKS[award]] : [ITEMS[award] ?? `${VANILLA}/book.png`];
