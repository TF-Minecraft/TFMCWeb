export type Edition = {
  id: string;
  title: string;
  opened: string;
  through: string;
  days: number;
  released: boolean;
  /** First day positions were logged; the heat maps start here. */
  places_from: string | null;
  /** First day in the denar ledger. */
  money_from: string | null;
  /** Blocks along one side of a heat-map square. */
  cell: number;
};

export type Counted = { id: string; label: string; count: number };
export type Busiest = { day: string; minutes: number } | null;
export type Place = { rank: number; of: number };
export type Travel = Record<"foot" | "horse" | "water" | "climb", number>;
export type Talk = Record<"rp" | "action" | "whisper" | "shout" | "ooc", number>;
export type Character = {
  name: string;
  race: string;
  class: string;
  minutes: number;
  met: number;
  traits: string[];
  created: string | null;
  dead: boolean;
  /** The day they died, where the game wrote it down. */
  died: string | null;
};
/** `look` is its place in public/wrapped/alloys.png, 16 across. */
export type Alloy = { name: string; look: number };
export type Craft = { alloys: number; items: number; strikes: number };
/** [square x, square z, minutes] */
export type Cell = [number, number, number];

export type Nation = {
  id: string;
  name: string;
  rgb: string;
  /** Provinces held on each day of the edition's map. */
  sizes: number[];
  first: string;
  last: string;
  standing: boolean;
  size: number;
  peak: number;
  peak_day: string;
};

export type Award = Place & { id: string; title: string; unit: string; value: number };
export type Board =
  | "active"
  | "mined"
  | "placed"
  | "travelled"
  | "speech"
  | "kills"
  | "voyages"
  | "lore"
  | "met"
  | "earned";
export type Fleet = { total: number; top: Counted[] };

export type Rank = "noble" | "gilded" | "ascended" | "legacy";
/** A model's cubes in the game's format. */
export type Cube = {
  from: number[];
  to: number[];
  rotation?: { angle?: number; axis?: "x" | "y" | "z"; origin: [number, number, number] };
  faces: Record<string, { uv: number[]; texture?: string; rotation?: number }>;
};
/** The art of something a player added to the game; pictures are data URLs. */
export type Look =
  | { flat: string }
  /** The vanilla potion in this colour. */
  | { tint: string }
  /** Armour, from the helmet down. */
  | { pieces: string[] }
  | { model: Cube[]; texture: string }
  | { vehicle: string; textures: string[] };
export type Made = { id: string; name: string; kind: "skin" | "drink"; look: Look };
/** The part of a page only supporters have: backend/src/wrapped/supporters.py. */
export type Supporter = {
  /** The rank they hold now, or the best they held that season once it has ended. */
  rank: Rank;
  /** Whether they hold it now. A former supporter keeps their chapters, and has the same card as everyone else. */
  current: boolean;
  /** How many supporters the season had, by the best rank each held. */
  supporters: Partial<Record<Rank, number>>;
  /** What their XP boosts gave everybody. */
  boosts: { boosts: number; minutes: number; xp: number; people: number; from: string } | null;
  /** All of them on their own page; on a shared one, only what they chose to show. */
  items: Made[];
};

/** What a shared link shows. */
export type PublicPage = {
  name: string;
  archetype: { id: string; title: string; line: string };
  time: { online: number; active: number; sessions: number; days: number };
  travel: Travel;
  mined: { total: number; top: Counted[] };
  placed: number;
  fights: { mobs: number; players: number; deaths: number; top: Counted[]; nemesis: Counted | null };
  talk: Talk;
  craft: Craft;
  fish: number;
  voyages: Fleet;
  /** The middle player, for scale. */
  typical: Partial<Record<Board | "earned", number>>;
  ranks: Partial<Record<Board, Place>>;
  shelf: Award[];
  supporter?: Supporter;
};

/** What only the player sees. */
export type PrivatePart = {
  uuid: string;
  arrived: { day: string; before: number; of: number } | null;
  lore: { found: number; of: number; rarest: { name: string; by: number }[] };
  people: {
    met: number;
    races: Record<string, number>;
    classes: Record<string, number>;
    lost: number;
    faces: number[];
  } | null;
  /** Their characters, the most played first. */
  cast: Character[];
  pets: { type: string; name: string }[];
  alloys: Alloy[];
  time: PublicPage["time"] & { longest: number };
  calendar: number[];
  busiest: Busiest;
  hours: number[];
  cells: Cell[];
  money: { earned: number; spent: number; sold: number } | null;
  characters: number;
  nations: Nation[];
};

export type PlayerPage = PublicPage & Partial<Omit<PrivatePart, "time">> & { time: { longest?: number } };

export type ServerPage = {
  players: number;
  ranked: number;
  hours_online: number;
  hours_active: number;
  calendar: number[];
  people: number[];
  arrivals: number[];
  voyages: Fleet & { captains: number };
  alloys: { tried: number; scrap: number; named: number; names: Alloy[] };
  lore: { found: number; entries: number; rare: number; hidden: number };
  races: { id: string; count: number }[];
  classes: { id: string; count: number }[];
  lost: number;
  busiest: Busiest;
  hours: number[];
  cells: Cell[];
  mined: { total: number; top: Counted[] };
  placed: number;
  travel: Travel;
  fights: { mobs: number; players: number; deaths: number; top: Counted[]; killers: Counted[] };
  talk: Talk;
  craft: Craft;
  money: { earned: number; spent: number };
  fish: number;
  characters: number;
  /** How many players are in the picture of faces. */
  faces: number;
  nations: {
    founded: number;
    standing: number;
    peak: number;
    peak_day: string | null;
    counts: number[];
    largest: { name: string; rgb: string; peak: number; peak_day: string } | null;
  };
};

export type WorldMap = {
  /** `runs` is [province, length, province, length, ...], row by row. Province 0 is water. */
  grid: { width: number; height: number; blocks: number; runs: number[] };
  days: string[];
  nations: Nation[];
  /** Per day: [province, index into nations, or -1 for nobody]. */
  changes: [number, number][][];
};

export type Maintenance = { server: boolean; players: boolean };
export type Overview = {
  edition: Edition;
  /** Null while the server's page is under maintenance, except for staff. */
  server: ServerPage | null;
  maintenance: Maintenance;
  can_manage: boolean;
  preview: boolean;
};
export type Own = { edition: Edition; page: PlayerPage; share: string | null; item: string | null };
export type PreviewPlayer = { uuid: string; name: string; minutes: number };
