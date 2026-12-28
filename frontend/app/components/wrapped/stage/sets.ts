import {
  Vector2,
  Shape,
  Path,
  ExtrudeGeometry,
  Color,
  Box3,
  BufferAttribute,
  CircleGeometry,
  BoxGeometry,
  type BufferGeometry,
  FrontSide,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshDepthMaterial,
  MeshLambertMaterial,
  Object3D,
  PlaneGeometry,
  Vector3,
} from "three";

import { measure, num } from "@/lib/wrapped/format";
import { awardPicture } from "@/lib/wrapped/emblem";
import { decodeGrid, parseRgb } from "@/lib/wrapped/map";
import { composeTintedPotionCanvas } from "@/lib/drinks/potionTint";
import { RANKS } from "@/lib/wrapped/ranks";
import type {
  Alloy,
  Award,
  Cell,
  Counted,
  Look,
  Made,
  Rank,
  Supporter,
  Talk,
  Travel,
  WorldMap,
} from "@/lib/wrapped/types";
import { niceUnit } from "@/lib/wrapped/units";
import {
  asTexture,
  block,
  chance,
  clamp,
  Cubes,
  custom,
  type Dot,
  drawing,
  itemDots,
  loadTexture,
  musket,
  painted,
  lerp,
  linear,
  furniture,
  vehicle,
} from "./kit";
import { setLine, writeFlat } from "./glyphs";
import { arriving, drop, inOut, type Motion, out3, spring, together } from "./motion";
import { loadPicture } from "./picture";

export { fetchBlocks } from "./kit";

export type Tag = { at: Vector3; text: string; strong?: boolean };

/** A chapter's scenery, laid out once. */
export type StageSet = {
  group: Group;
  /** What the camera should take in: a box this wide and high around the target. */
  view: {
    target: [number, number, number];
    width: number;
    height: number;
    yaw: number;
    pitch: number;
    /** On a phone, how much higher than usual it sits, as a part of the screen. */
    rise?: number;
  };
  /** How it builds itself, and for how many seconds. */
  play?: Motion;
  lasts?: number;
  /** Height of the floor that catches the shadow, if there is one. */
  floor?: number;
  /** Or how far back the wall is. */
  wall?: number;
  tags?: Tag[];
};

export type Room = { narrow: boolean };

const at = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** One grass block, as every world begins. */
export async function firstBlock(): Promise<StageSet> {
  const cube = (await block("grass_block", 11)) ?? new Group();
  const group = new Group();
  group.add(cube);
  return {
    group,
    play(t) {
      const up = drop(t);
      const squash = t > 0.36 && t < 1.4 ? Math.exp(-(t - 0.36) * 6) * Math.cos((t - 0.36) * 16) * 0.14 : 0;
      cube.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);
      cube.position.y = up * 34 - 5.5;
      cube.rotation.y = 0.62 + (1 - out3(t / 0.9)) * 1.6;
    },
    view: { target: [0, 0.5, 0], width: 28, height: 24, yaw: 0, pitch: 0.3 },
    floor: -5.5,
  };
}

const SPAN = 100;

type LandOptions = {
  /** Time spent in each square, as gold rising from the ground. */
  cells?: { list: Cell[]; blocks: number };
  /** Who held what, up to the end; or one nation alone, up to a day of its own. */
  nations?: { map: WorldMap; only?: string; until?: string };
};

let ground: Promise<{ colour: ImageData; height: ImageData }> | null = null;

function loadGround() {
  ground ??= Promise.all(["/wrapped/vardera.webp", "/wrapped/vardera-height.png"].map((url) => loadPicture(url))).then(
    ([colour, height]) => {
      const read = (image: HTMLImageElement | null) => {
        if (!image) throw new Error("The map of Vardera did not load");
        const [, ctx] = drawing(image.width, image.height);
        ctx.drawImage(image, 0, 0);
        return ctx.getImageData(0, 0, image.width, image.height);
      };
      return { colour: read(colour), height: read(height) };
    },
  );
  ground.catch(() => {
    ground = null;
  });
  return ground;
}

/** A column of land with only the sides a camera to the south can see. */
function column(): BufferGeometry {
  const box = new BoxGeometry(1, 1, 1);
  // Six indices a side, in the order +x, -x, +y, -y, +z, -z.
  const index = [...(box.getIndex()?.array ?? [])];
  box.setIndex([...index.slice(0, 18), ...index.slice(24, 30)]);
  box.clearGroups();
  return box;
}

/** Raise each column from below in its turn, on the graphics chip: `wait` is when, in seconds. */
function rising<T extends Material>(material: T, clock: { value: number }): T {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.clock = clock;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float wait;\nuniform float clock;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float up = 1. - pow(1. - clamp((clock - wait) / .5, 0., 1.), 3.);
        transformed *= step(.0001, up);
        transformed.y -= (1. - up) * 26. / instanceMatrix[1][1];`,
      );
  };
  material.customProgramCacheKey = () => "rising";
  return material;
}

/** Vardera, built from the server's own map. */
export async function vardera(room: Room, { cells, nations }: LandOptions): Promise<StageSet> {
  const { colour, height } = await loadGround();
  const n = room.narrow ? 120 : 160;
  const step = SPAN / n;
  const high = new Float32Array(n * n);
  const rgb = new Float32Array(n * n * 3);
  const heat = new Float32Array(n * n);
  // The far sides are missing, so the near ones cast the shadow.
  const shape = column();
  const wait = new Float32Array(n * n);
  shape.setAttribute("wait", new InstancedBufferAttribute(wait, 1));
  const clock = { value: 0 };
  const cubes = new Cubes(n * n, {
    geometry: shape,
    material: rising(new MeshLambertMaterial({ shadowSide: FrontSide }), clock),
  });
  cubes.mesh.customDepthMaterial = rising(new MeshDepthMaterial(), clock);
  for (let i = 0; i < n * n; i++) {
    const px = Math.floor((((i % n) + 0.5) / n) * colour.width);
    const py = Math.floor(((Math.floor(i / n) + 0.5) / n) * colour.height);
    const o = (py * colour.width + px) * 4;
    high[i] = (height.data[o] / 255) * 15;
    // Quieten the land where something else is the subject.
    const dim = cells ? 0.6 : nations?.only ? 0.72 : 1;
    for (let c = 0; c < 3; c++) rgb[i * 3 + c] = linear(colour.data[o + c]) * dim;
    // From the middle outwards.
    wait[i] = Math.hypot((i % n) / n - 0.5, Math.floor(i / n) / n - 0.5) * 0.7 + chance(i, 3) * 0.08;
  }
  if (cells) {
    const most = Math.log1p(Math.max(1, ...cells.list.map(([, , minutes]) => minutes)));
    const size = (cells.blocks / 6400) * n;
    for (const [x, z, minutes] of cells.list) {
      const strength = (Math.log1p(minutes) / most) ** 2.2;
      for (let row = Math.floor(z * size); row < (z + 1) * size; row++) {
        for (let column = Math.floor(x * size); column < (x + 1) * size; column++) {
          if (row >= 0 && column >= 0 && row < n && column < n) heat[row * n + column] = strength;
        }
      }
    }
  }
  const owner = new Int16Array(n * n).fill(-1);
  const byProvince = new Map<number, number[]>();
  // A nation on its own is gold: some have a colour as dark as the forest.
  const colours =
    nations?.map.nations.map(({ rgb }) =>
      (nations.only ? [242, 178, 28] : parseRgb(rgb)).map((byte) => linear(byte)),
    ) ?? [];
  if (nations) {
    const { grid } = nations.map;
    const ids = decodeGrid(grid);
    for (let i = 0; i < n * n; i++) {
      const id =
        ids[
          Math.floor(((Math.floor(i / n) + 0.5) / n) * grid.height) * grid.width +
            Math.floor((((i % n) + 0.5) / n) * grid.width)
        ];
      if (!id) continue;
      const list = byProvince.get(id);
      if (list) list.push(i);
      else byProvince.set(id, [i]);
    }
  }
  const only = nations?.only ? nations.map.nations.findIndex((nation) => nation.id === nations.only) : -1;
  const since = new Float32Array(n * n).fill(-9);
  const every = Array.from(high.keys());
  const write = (t: number, columns: number[]) => {
    for (const i of columns) {
      const tint = owner[i] >= 0 ? colours[owner[i]] : null;
      const hot = heat[i] * spring(t - 0.7 - wait[i], 1.8);
      const top = high[i] + (tint ? spring(t - since[i]) * 1.7 : 0) + hot * 13;
      const x = ((i % n) + 0.5) * step - SPAN / 2;
      const z = (Math.floor(i / n) + 0.5) * step - SPAN / 2;
      cubes.box(i, x, (top - 5) / 2, z, step, top + 5, step);
      const gold = clamp(hot * 1.6);
      const part = tint ? 0.82 : 0;
      // New land flashes as it is taken.
      const flash = tint ? Math.max(0, 0.4 - (t - since[i])) : 0;
      const [r, g, b] = [rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]];
      cubes.rgb(
        i,
        lerp(lerp(r, (tint?.[0] ?? 0) + 0.06, part), 1.5, gold) + flash,
        lerp(lerp(g, (tint?.[1] ?? 0) + 0.06, part), 0.62, gold) + flash,
        lerp(lerp(b, (tint?.[2] ?? 0) + 0.06, part), 0.12, gold) + flash,
      );
    }
    cubes.flush(true);
  };
  const stop = nations?.until ? nations.map.days.indexOf(nations.until) + 1 : 0;
  const days = stop || (nations?.map.changes.length ?? 0);
  let day = 0;
  let last = Infinity;
  /** The columns still on the move. */
  let moving: number[] = [];
  const play = (t: number) => {
    clock.value = Math.min(t, 99);
    if (t < last || t === Infinity) {
      owner.fill(-1);
      since.fill(-9);
      day = 0;
      moving = every.filter((i) => heat[i] > 0);
      write(0, every);
    }
    last = t;
    // The whole season's borders, day by day.
    const until = Math.min(days, Math.floor(((t - 0.7) / 2) * days));
    for (; day < until; day++) {
      for (const [province, nation] of nations?.map.changes[day] ?? []) {
        for (const i of byProvince.get(province) ?? []) {
          owner[i] = only >= 0 && nation !== only ? -1 : nation;
          since[i] = t === Infinity ? -9 : t;
          moving.push(i);
        }
      }
    }
    if (moving.length) write(t, moving);
    if (nations) moving = moving.filter((i) => t - since[i] < 0.9);
  };
  const group = new Group();
  group.add(cubes.mesh);
  // Clods of earth hang from the underside.
  const clods = new Cubes(140);
  for (let i = 0; i < 140; i++) {
    const size = 1.4 + chance(i, 1) * 3.6;
    const [x, z] = [(chance(i, 2) - 0.5) * (SPAN - 8), (chance(i, 3) - 0.5) * (SPAN - 8)];
    clods.box(i, x, -5 - size * 0.4 - chance(i, 4) * 2.5, z, size);
    clods.colour(i, ["#5b3c26", "#6d472c", "#4c4c52", "#3b3b42"][Math.floor(chance(i, 5) * 4)]);
  }
  clods.flush(true);
  group.add(clods.mesh);
  return {
    group,
    play(t) {
      play(t);
      clods.mesh.visible = t > 0.7;
    },
    lasts: nations ? 3.8 : 2.4,
    view: { target: [0, 0, 2], width: 124, height: 84, yaw: -0.5, pitch: 0.72 },
    floor: -13,
  };
}

/** A plain bar for each value, the highest in gold, with labels below the bars they start at. */
export function bars(values: number[], labels: { at: number; text: string }[], best: string): StageSet {
  const most = Math.max(1, ...values);
  const top = values.indexOf(Math.max(...values));
  // As wide in all, however many there are.
  const step = 50 / values.length;
  const thick = step * 0.76;
  const cubes = new Cubes(values.length * 2, { plain: true });
  const place = (i: number) => (i - (values.length - 1) / 2) * step;
  const tall = (i: number) => 0.4 + (values[i] / most) * 23;
  values.forEach((_, i) => {
    cubes.colour(i * 2, i === top ? "#f2b21c" : "#7a9e6a");
    cubes.colour(i * 2 + 1, i === top ? "#ffe07a" : "#a9c69b");
  });
  // They grow from left to right, and the best one last.
  const play = (t: number) => {
    values.forEach((_, i) => {
      const grown = tall(i) * spring(t - (i === top ? 0.6 : (i / values.length) * 0.45), 2.2, 0.6);
      const size = grown > 0 ? thick : 0;
      cubes.box(i * 2, place(i), grown / 2, 0, size, grown, size);
      cubes.box(i * 2 + 1, place(i), grown + 0.25, 0, size, 0.5, size);
    });
    cubes.flush(true);
  };
  const group = new Group();
  group.add(cubes.mesh);
  return {
    group,
    play,
    lasts: 1.6,
    view: { target: [0, 11, 0], width: 53, height: 34, yaw: 0, pitch: 0.12 },
    floor: 0,
    tags: [
      ...labels.map(({ at: i, text }) => ({ at: at(place(i), -2.6, thick / 2), text })),
      { at: at(place(top), tall(top) + 1.6, 0), text: best, strong: true },
    ],
  };
}

type Item = {
  thing: Object3D;
  width: number;
  /** How far it reaches towards the reader, so its label can keep clear. */
  reach?: number;
  label: string;
  strong?: boolean;
};

/** Things side by side on the floor, each with its label under it; on a phone, in rows. */
function lineup(items: Item[], room: Room, fits = 2, wideFits = 5): StageSet {
  const across = room.narrow ? fits : wideFits;
  const rows = Array.from({ length: Math.ceil(items.length / across) }, (_, row) =>
    items.slice(row * across, (row + 1) * across),
  );
  const group = new Group();
  const tags: Tag[] = [];
  const high = 17;
  // Three rows on a phone are drawn smaller, but their labels are not.
  const under = rows.length > 2 ? 4.6 : 2.6;
  // Room for the label, however small the thing: on a phone, as much as the screen has at this height.
  const least = room.narrow ? ((24 + (rows.length - 1) * high) * 0.85) / across - 2 : 8.5;
  const wide = ({ width }: Item) => Math.max(width, least);
  const lengths = rows.map((row) => row.reduce((sum, item) => sum + wide(item) + 2, -2));
  rows.forEach((row, r) => {
    const reach = Math.max(2, ...row.map((item) => item.reach ?? 0));
    let x = -lengths[r] / 2;
    for (const item of row) {
      x += wide(item) / 2;
      item.thing.position.x = x;
      item.thing.position.y -= r * high;
      group.add(item.thing);
      tags.push({ at: at(x, -under - r * high, reach), text: item.label, strong: item.strong });
      x += wide(item) / 2 + 2;
    }
  });
  const down = (rows.length - 1) * high;
  const homes = items.map(({ thing }) => thing.position.y);
  return {
    group,
    // One lands after another.
    play(t) {
      items.forEach(({ thing }, i) => {
        const since = t - i * 0.13;
        thing.visible = since > 0;
        thing.position.y = homes[i] + drop(since) * 26;
        (thing.userData.play as Motion | undefined)?.(since);
      });
    },
    lasts: 1.8,
    view: { target: [0, 4.5 - down / 2, 0], width: Math.max(...lengths) + 3, height: 24 + down, yaw: 0, pitch: 0.16 },
    // Only the lowest row could stand on it.
    floor: rows.length > 1 ? undefined : 0,
    tags,
  };
}

/** An item from the game built from cubes, standing on the floor. */
const carved = async (url: string, size: number, tint?: string) => carve(await itemDots(url, tint), size);

function carve(dots: Dot[], size: number): { mesh: InstancedMesh; width: number } {
  const [xs, ys] = [dots.map((dot) => dot.x), dots.map((dot) => dot.y)];
  const [left, right, low, high] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const unit = size / Math.max(right - left + 1, high - low + 1);
  const cubes = new Cubes(Math.max(1, dots.length));
  dots.forEach((dot, i) => {
    cubes.box(i, (dot.x - (left + right) / 2) * unit, (dot.y - low + 0.5) * unit, 0, unit * 0.995);
    cubes.colour(i, dot.colour, 1.5);
  });
  cubes.flush(true);
  return { mesh: cubes.mesh, width: (right - left + 1) * unit };
}

export type Tile = {
  back: string;
  paint?: (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => void;
  /** Stands out from the wall. */
  proud?: boolean;
  /** Blank: turned to the wall. */
  off?: boolean;
};

type WallOptions = {
  room: Room;
  across: [wide: number, narrow: number];
  ratio?: number;
  side?: string;
  tag?: string;
  pixels?: number;
};

/** A wall of tiles. */
export function tileWall(
  tiles: Tile[],
  { room, across: wanted, ratio = 1, side = "#1a2e24", tag, pixels = 64 }: WallOptions,
): StageSet {
  const across = Math.min(room.narrow ? wanted[1] : wanted[0], tiles.length);
  const rows = Math.ceil(tiles.length / across);
  const sheetAcross = Math.ceil(Math.sqrt(tiles.length / ratio));
  const sheetRows = Math.ceil(tiles.length / sheetAcross);
  const [cw, ch] = [Math.round(pixels * ratio), pixels];
  const [sheet, ctx] = drawing(sheetAcross * cw, sheetRows * ch);
  const offsets = new Float32Array(tiles.length * 2);
  tiles.forEach((tile, i) => {
    const [x, y] = [(i % sheetAcross) * cw, Math.floor(i / sheetAcross) * ch];
    ctx.fillStyle = tile.back;
    ctx.fillRect(x, y, cw, ch);
    tile.paint?.(ctx, x, y, cw, ch);
    offsets.set([(i % sheetAcross) / sheetAcross, 1 - (Math.floor(i / sheetAcross) + 1) / sheetRows], i * 2);
  });
  const map = asTexture(sheet);
  const geometry = new BoxGeometry(1, 1, 1);
  geometry.setAttribute("tile", new InstancedBufferAttribute(offsets, 2));
  const front = new MeshLambertMaterial({ map });
  front.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 tile;")
      .replace(
        "#include <uv_vertex>",
        `#include <uv_vertex>\nvMapUv = uv * vec2(${(1 / sheetAcross).toFixed(8)}, ${(1 / sheetRows).toFixed(8)}) + tile;`,
      );
  };
  // Without its own key, three.js would reuse the first wall's sheet size for every wall.
  front.customProgramCacheKey = () => `tiles ${sheetAcross} ${sheetRows}`;
  const edge = new MeshLambertMaterial({ color: side });
  const cubes = new Cubes(tiles.length, { geometry });
  cubes.mesh.material = [edge, edge, edge, edge, front, edge] as never;
  const [w, h, gap] = [ratio * 2, 2, 0.14];
  const [wide, high] = [across * (w + gap), rows * (h + gap)];
  const group = new Group();
  group.add(cubes.mesh);
  const place = (i: number) => [
    ((i % across) - (across - 1) / 2) * (w + gap),
    ((rows - 1) / 2 - Math.floor(i / across)) * (h + gap),
  ];
  const proud = tiles.findIndex((tile) => tile.proud);
  const m = cubes.mesh.instanceMatrix.array as Float32Array;
  // Each tile turns over, in a wave from the top left.
  const play = (t: number) => {
    tiles.forEach((tile, i) => {
      const [x, y] = place(i);
      const begin = ((i % across) / across) * 0.35 + (Math.floor(i / across) / rows) * 0.3 + chance(i, 1) * 0.12;
      const angle = (1 - spring(t - begin, 2.2, 0.6)) * Math.PI;
      const [c, s, on] = [Math.cos(angle), Math.sin(angle), t > begin ? 1 : 0];
      const deep = tile.off ? 0.3 : 0.9;
      const z = (tile.proud ? spring(t - 0.9) * 1.5 : 0) + deep / 2 - 0.4 + (1 - out3((t - begin) / 0.3)) * 12;
      m.set([w * on, 0, 0, 0, 0, h * c * on, h * s * on, 0, 0, -deep * s, deep * c, 0, x, y, z, 1], i * 16);
    });
    cubes.flush();
  };
  return {
    group,
    play,
    lasts: 1.9,
    view: { target: [0, 0, 0], width: wide * 1.16, height: high * 1.16, yaw: -0.34, pitch: 0.08 },
    wall: -0.5,
    tags:
      tag && proud >= 0
        ? [{ at: at(place(proud)[0], place(proud)[1] + h * 0.5, 2.6), text: tag, strong: true }]
        : undefined,
  };
}

/** The skin faces of real players: `sheet` holds everyone's, 20 across and 8 pixels each. */
export function crowd(sheet: HTMLImageElement, places: number[], room: Room): StageSet {
  const shown = places.slice(0, room.narrow ? 96 : 216);
  const wide = Math.max(4, Math.round(Math.sqrt(shown.length * 1.35)));
  const thin = Math.max(3, Math.round(Math.sqrt(shown.length * 0.92)));
  return tileWall(
    shown.map((place) => ({
      back: "#2d4a3a",
      paint: (ctx, x, y, w, h) => ctx.drawImage(sheet, (place % 20) * 8, Math.floor(place / 20) * 8, 8, 8, x, y, w, h),
    })),
    { room, across: [wide, thin], pixels: 48 },
  );
}

/** Named alloys, each with the ingot or wood it has in the game. */
export async function alloys(named: Alloy[], room: Room): Promise<StageSet> {
  const sheet = await loadPicture("/wrapped/alloys.png");
  const shown = named.slice(0, room.narrow ? 15 : 30);
  const across = Math.min(5, Math.ceil(Math.sqrt(shown.length)));
  return tileWall(
    shown.map(({ name, look }, i) => ({
      back: ["#2d4a3a", "#24402f", "#3a5c48"][Math.floor(chance(i, 3) * 3)],
      paint(ctx, x, y, w, h) {
        const [from, down] = [(look % 16) * 16, Math.floor(look / 16) * 16];
        const size = h * 0.72;
        if (sheet) ctx.drawImage(sheet, from, down, 16, 16, x + (w - size) / 2, y, size, size);
        const text = name.toUpperCase();
        const high = Math.min(h * 0.19, (w * 0.88 * 6.2) / Math.max(1, setLine(text).width));
        ctx.fillStyle = "#ffe9a8";
        writeFlat(ctx, text, x + (w - (setLine(text).width * high) / 6.2) / 2, y + h * 0.82 + high / 2, high);
      },
    })),
    { room, across: [across, Math.min(3, across)], ratio: 1.7, pixels: 128 },
  );
}

/** Shelves with a place for every secret. */
export async function library(found: number, of: number, rarest: string | undefined, room: Room): Promise<StageSet> {
  const books = await loadPicture("/wiki/textures/vanilla/bookshelf.png");
  // The rarest stands in the middle rather than the corner.
  const prize = Math.min(found - 1, Math.floor(found / 2));
  return tileWall(
    Array.from({ length: of }, (_, i) => ({
      back: i < found ? "#8a6233" : "#1a2e24",
      off: i >= found,
      proud: rarest !== undefined && i === prize,
      paint(ctx, x, y, w, h) {
        if (i < found && books) {
          ctx.drawImage(books, 0, 0, 16, 16, x, y, w, h);
          if (rarest === undefined || i !== prize) return;
          ctx.strokeStyle = "#ffc42b";
          ctx.lineWidth = w * 0.16;
          ctx.strokeRect(x + w * 0.08, y + h * 0.08, w * 0.84, h * 0.84);
        } else {
          ctx.fillStyle = "#2d4a3a";
          ctx.fillRect(x + w * 0.1, y + h * 0.1, w * 0.8, h * 0.8);
          ctx.fillStyle = "#1a2e24";
          ctx.fillRect(x + w * 0.16, y + h * 0.16, w * 0.68, h * 0.68);
        }
      },
    })),
    { room, across: [10, 8], side: "#4c3118", tag: rarest },
  );
}

const CHANNELS: { key: keyof Talk; label: string; item: string }[] = [
  { key: "rp", label: "in character", item: "vanilla/writable_book" },
  { key: "ooc", label: "out of character", item: "vanilla/oak_sign" },
  { key: "action", label: "actions", item: "mmoitems/lute" },
  { key: "shout", label: "shouted", item: "mmoitems/trumpet" },
  { key: "whisper", label: "whispered", item: "vanilla/feather" },
];

/** An item for each way of talking, bigger for the ones used more. */
export async function speech(talk: Talk, room: Room): Promise<StageSet> {
  const said = CHANNELS.filter(({ key }) => talk[key] > 0).sort((a, b) => talk[b.key] - talk[a.key]);
  const items = await Promise.all(
    said.map(async ({ key, label, item }) => {
      const size = 5.5 + 7.5 * Math.sqrt(talk[key] / talk[said[0].key]);
      const { mesh, width } = await carved(`/wiki/textures/${item}.png`, size);
      mesh.rotation.y = 0.35;
      return { thing: mesh, width, label: `${num(talk[key])} ${label}`, strong: key === "rp" };
    }),
  );
  return lineup(items, room);
}

const TRAINS = new Set("simple_locomotive coal_car flat_car passenger_car".split(" "));
const modelName = (id: string) => (id === "anti_air_turret" ? "aa_turret" : id);

/** A vehicle's own model, a train on its own track. */
async function parked(id: string, size: number): Promise<Group | null> {
  const body = await vehicle(id, size);
  if (!body || !TRAINS.has(id)) return body;
  const { scale, depth, roll } = body.userData as { scale: number; depth: number; roll: (ahead: number) => void };
  // As wide apart as the wheels.
  const wide = 1.06 * scale;
  const piece = await furniture("track_medium", 48 * wide);
  if (!piece) return body;
  // The rails of one piece are 32 long, and its bed a little longer: the beds lap over each other.
  const step = 32 * wide;
  const count = Math.ceil(depth / step) + 1;
  const group = new Group();
  for (let i = 0; i < count; i++) {
    const track = piece.clone();
    track.position.set(0, (i % 2) * -0.03, (i - (count - 1) / 2) * step);
    group.add(track);
  }
  // It rolls from one end of the track to the other.
  const room = (count * step - depth) / 2;
  body.position.y = 8 * wide;
  group.add(body);
  const play: Motion = (t) => {
    const ahead = (1 - inOut((t - 0.35) / 1.5)) * room * 2;
    body.position.z = ahead - room;
    roll(ahead);
  };
  play(Infinity);
  group.userData = { ...body.userData, play };
  return group;
}

/** The vehicles that were driven most, as they look in the game. */
export async function fleet(vessels: Counted[], room: Room): Promise<StageSet> {
  const items = await Promise.all(
    vessels.slice(0, 4).map(async (row, i) => {
      const size = 7 + 8 * Math.sqrt(row.count / vessels[0].count);
      const thing = (await parked(modelName(row.id), size).catch(() => null)) ?? new Group();
      thing.rotation.y = 0.6;
      return {
        thing,
        width: size * (TRAINS.has(row.id) ? 1.15 : 0.95),
        reach: size * 0.45,
        label: `${row.label} ${num(row.count)}`,
        strong: !i,
      };
    }),
  );
  // The train needs a moment longer than a thing that only lands.
  const set = lineup(items, room);
  return { ...set, lasts: 2.1 };
}

/** How each way of travelling looks, and what share of the biggest it is. */
export async function journeys(travel: Travel, room: Room): Promise<StageSet> {
  const ways = [
    { label: "on foot", km: travel.foot, item: "mmoitems/iron_boots", tint: "#c98a58" },
    { label: "on a horse", km: travel.horse, item: "vanilla/saddle" },
    { label: "swimming", km: travel.water, item: "vanilla/tropical_fish" },
    { label: "climbing", km: travel.climb, item: "vanilla/ladder" },
  ]
    .filter(({ km }) => km >= 0.1)
    .sort((a, b) => b.km - a.km);
  const items = await Promise.all(
    ways.map(async ({ label, km, item, tint }, i) => {
      const { mesh, width } = await carved(`/wiki/textures/${item}.png`, 4.5 + 8.5 * Math.sqrt(km / ways[0].km), tint);
      mesh.rotation.y = 0.35;
      return { thing: mesh, width, label: `${measure(km)} km ${label}`, strong: !i };
    }),
  );
  return lineup(items, room);
}

/** The blocks you broke most: twice as many is twice the volume. */
export async function blocks(top: Counted[], room: Room): Promise<StageSet> {
  const most = Math.cbrt(top[0].count);
  const made = await Promise.all(
    top.map(async (row) => {
      const size = Math.max(3, (12 * Math.cbrt(row.count)) / most);
      const thing = await block(row.id, size);
      if (thing) thing.rotation.y = 0.5;
      return { thing, width: size * 1.35, label: `${row.label} ${num(row.count)}` };
    }),
  );
  // The game draws a few, such as beds, without a model; the next block takes their place.
  const items = made
    .flatMap(({ thing, ...rest }) => (thing ? [{ thing, ...rest }] : []))
    .slice(0, 4)
    .map((item, i) => ({ ...item, strong: !i }));
  return lineup(items, room);
}

/** One of the game's models as a single shape, about one unit across and standing on the ground. */
async function shaped(id: string): Promise<[BufferGeometry, Material] | null> {
  const whole = await furniture(id, 1);
  whole?.updateMatrixWorld(true);
  let found: [BufferGeometry, Material] | null = null;
  whole?.traverse((part) => {
    if (part instanceof Mesh) found = [part.geometry.clone().applyMatrix4(part.matrixWorld), part.material];
  });
  return found;
}

/** What one place in a heap is worth. */
const PLACE = 50;

/** Where things lie in a heap of this many: rings on the ground first, then smaller layers on top. */
export function heapPlaces(count: number): [x: number, y: number, z: number][] {
  const fits = (radius: number) => Math.max(1, Math.floor(radius * radius * 2.9));
  const layers = (radius: number) => Array.from({ length: Math.ceil(radius / 0.55) }, (_, i) => radius - i * 0.55);
  let radius = 0.55;
  while (layers(radius).reduce((sum, r) => sum + fits(r), 0) < count) radius += 0.05;
  return layers(radius)
    .flatMap((r, layer) =>
      Array.from({ length: fits(r) }, (_, i): [number, number, number] => {
        const away = Math.sqrt((i + 0.5) / fits(r)) * r;
        const angle = i * 2.39996 + layer;
        return [Math.cos(angle) * away, layer * 0.34, Math.sin(angle) * away];
      }),
    )
    .slice(0, count);
}

/** Denars in a heap, to one scale for everybody: gold bars for each 500 and a money bag for each 2,500. */
async function heap(denars: number, size: number): Promise<{ group: Group; play: Motion; lasts: number }> {
  const places = heapPlaces(Math.max(1, Math.round(denars / PLACE)));
  const kind = (i: number) =>
    denars < PLACE
      ? "marauder_coins_small"
      : i % 50 === 49
        ? "marauder_goldbag"
        : i % 10 === 9
          ? "marauder_goldbars"
          : "marauder_coins";
  const group = new Group();
  const turn = new Object3D();
  const motions: Motion[] = [];
  // However many, the rain stops in good time.
  const rain = Math.min(1.7, 0.15 + places.length / 90);
  await Promise.all(
    [...new Set(places.map((_, i) => kind(i)))].map(async (id) => {
      const shape = await shaped(id);
      if (!shape) return;
      const here = places.flatMap((place, i) => (kind(i) === id ? [[place, i] as const] : []));
      const mesh = new InstancedMesh(...shape, here.length);
      here.forEach(([[x, y, z], i], n) => {
        turn.position.set(x * size, y * size, z * size);
        turn.rotation.y = chance(i, 4) * 6.28;
        turn.scale.setScalar(size * 1.12);
        turn.updateMatrix();
        mesh.setMatrixAt(n, turn.matrix);
      });
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      motions.push(
        arriving(mesh, {
          wait: (n) => (here[n][1] / places.length) * rain,
          away: (_, left) => [0, left * 9 * size, 0],
          left: drop,
        }),
      );
      group.add(mesh);
    }),
  );
  return { group, play: (t) => motions.forEach((motion) => motion(t)), lasts: rain + 0.8 };
}

/** What you earned. The view never changes, so a bigger heap looks bigger next to somebody else's. */
export async function treasury(denars: number): Promise<StageSet> {
  const pile = await heap(denars, 3.2);
  return {
    ...pile,
    view: { target: [0, 4, 0], width: 38, height: 27, yaw: 0, pitch: 0.3 },
    floor: 0,
    tags: [],
  };
}

/** A hillside of graves, the worst enemy's in gold. */
export function graves(deaths: number, marked: number, by: string | undefined): StageSet & { unit: number } {
  const unit = niceUnit(deaths / 100);
  const n = Math.max(1, Math.round(deaths / unit));
  const gold = marked > 0 ? Math.min(n, Math.max(1, Math.round(marked / unit))) : 0;
  // As square as they come, so all of it fits beside the words.
  const across = Math.max(1, Math.ceil(Math.sqrt(n)));
  const rows = Math.ceil(n / across);
  const gap = 3;
  // Straight edges: a bevel stretched this far would look torn.
  const stones = new Cubes(n * 4, { plain: true });
  const seat = Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / across);
    const z = (row + 0.5) * gap;
    return {
      x: ((i % across) - (across - 1) / 2) * gap + (row % 2 ? 0.8 : -0.4) + (chance(i, 1) - 0.5) * 0.4,
      z: z - (rows * gap) / 2,
      lean: (chance(i, 2) - 0.5) * 0.12,
    };
  });
  // The nearest stones carry the gold, where it can be counted.
  const isGold = (i: number) => i >= n - gold;
  seat.forEach((_, i) => {
    const [stone, cut] = isGold(i) ? ["#f2b21c", "#8a4a08"] : ["#c8c2b4", "#6a6254"];
    stones.colour(i * 4, stone);
    stones.colour(i * 4 + 1, stone);
    stones.colour(i * 4 + 2, cut);
    stones.colour(i * 4 + 3, cut);
  });
  const group = new Group();
  group.add(stones.mesh);
  const play = (t: number) => {
    seat.forEach(({ x, z }, i) => {
      const up = spring(t - (Math.floor(i / across) / rows) * 0.4 - chance(i, 3) * 0.35, 2.4);
      const size = up > 0 ? 1 : 0;
      stones.box(i * 4, x, 0.85 * up, z, 1.5 * size, 1.8 * up, 0.5);
      stones.box(i * 4 + 1, x, 1.9 * up, z, size, 0.4 * up, 0.5);
      stones.box(i * 4 + 2, x, 1.15 * up, z + 0.26, 0.2 * size, 0.95 * up, 0.06);
      stones.box(i * 4 + 3, x, 1.3 * up, z + 0.26, 0.6 * size, 0.2 * up, 0.06);
    });
    stones.flush(true);
  };
  return {
    unit,
    group,
    play,
    lasts: 1.7,
    view: {
      target: [0, 0.5, 0],
      width: Math.max(14, across * gap * 1.15 + 3),
      height: Math.max(12, rows * gap * 0.62 + 7),
      yaw: 0.12,
      pitch: 0.55,
    },
    floor: 0,
    tags: by && gold ? [{ at: at(0, -1.6, (rows * gap) / 2 + 1.5), text: `Gold: ${by}`, strong: true }] : undefined,
  };
}

/** What a class fights with, standing on the floor. */
async function arms(id: string, size: number): Promise<{ thing: Object3D; width: number }> {
  if (id !== "musketeer") {
    const { mesh, width } = await carved(`/wrapped/classes/${id}.png`, size);
    mesh.rotation.y = 0.35;
    return { thing: mesh, width };
  }
  const gun = await musket(size * 1.2);
  const thing = new Group();
  if (gun) {
    // Up at a slant, as the other weapons are.
    const slant = new Group();
    gun.rotation.y = -Math.PI / 2;
    slant.rotation.z = Math.PI / 4;
    slant.position.y = size * 0.44;
    slant.add(gun);
    thing.add(slant);
  }
  thing.rotation.y = 0.35;
  return { thing, width: size };
}

/** A gravestone, `x` where the cross is cut. */
const STONE = [
  "..#####..",
  ".#######.",
  "####x####",
  "####x####",
  "##xxxxx##",
  "####x####",
  "####x####",
  "####x####",
  "#########",
  "#########",
];

/** A gravestone for a character who died, from cubes like everything else. */
function gravestone(size: number): Object3D {
  const unit = size / STONE.length;
  const deep = 3;
  const cubes = new Cubes(STONE.join("").length * deep);
  STONE.forEach((row, y) =>
    [...row].forEach((kind, x) => {
      for (let z = 0; z < deep; z++) {
        const i = (y * row.length + x) * deep + z;
        // The cross is one cube deep, with dark stone behind it.
        if (kind === "." || (kind === "x" && z === deep - 1)) continue;
        cubes.box(i, (x - 4) * unit, (STONE.length - y - 0.5) * unit, (z - 1) * unit, unit * 0.995);
        cubes.colour(i, kind === "x" ? "#7d7463" : ["#c8c2b4", "#beb8aa", "#d0cabd"][Math.floor(chance(i, 2) * 3)]);
      }
    }),
  );
  cubes.flush(true);
  cubes.mesh.rotation.y = 0.35;
  return cubes.mesh;
}

/** Characters or classes side by side, each with its weapon, and a stone beside it for the dead. */
export async function armoury(
  shown: { class: string; size: number; label: string; dead?: boolean }[],
  room: Room,
  fits: number,
): Promise<StageSet> {
  const items = await Promise.all(
    shown.map(async ({ class: id, size, label, dead }, i) => {
      const { thing, width } = await arms(id, size);
      if (!dead) return { thing, width, label, strong: !i };
      const both = new Group();
      const stone = gravestone(size * 0.5);
      stone.position.set(width * 0.42, 0, size * 0.22);
      both.add(thing, stone);
      return { thing: both, width: width * 1.25, label, strong: !i };
    }),
  );
  return lineup(items, room, fits, 4);
}

/** What you did better than most, each with your place among everyone. */
export async function awards(best: Award[], room: Room): Promise<StageSet> {
  const items = await Promise.all(
    best.slice(0, 3).map(async ({ id, rank, title }, i) => {
      const [picture, cube] = awardPicture(id);
      const size = i ? 7.5 : 13;
      let thing: Object3D;
      let width = size;
      if (cube) thing = (await block(cube, size * 0.8)) ?? new Group();
      else ({ mesh: thing, width } = await carved(picture, size));
      thing.rotation.y = 0.4;
      return {
        thing,
        width: Math.max(width, room.narrow ? 0 : 14),
        label: room.narrow ? `#${rank}` : `#${rank} ${title}`,
        strong: !i,
      };
    }),
  );
  return lineup(items, room, 3);
}

// --------------------
// Supporters
// --------------------
/** Something a player added to the game, as it looks there. */
async function made(look: Look, size: number): Promise<{ thing: Object3D; width: number }> {
  if ("model" in look || "vehicle" in look) {
    const thing =
      "model" in look
        ? await custom(look.model, look.texture, size)
        : ((await painted(look.vehicle, look.textures, size)) ?? new Group());
    const { length = size, depth = size, height = size } = thing.userData as Record<string, number | undefined>;
    if ("vehicle" in look || height > 0.45 * Math.max(length, depth)) {
      thing.rotation.y = 0.6;
      return { thing, width: length * 0.83 + depth * 0.56 };
    }
    // Something that lies flat, such as a fiddle, tips up so its top can be seen.
    thing.rotation.set(1, 0.45, 0, "XYZ");
    const box = new Box3().setFromObject(thing);
    thing.position.y = -box.min.y;
    const stand = new Group().add(thing);
    return { thing: stand, width: box.max.x - box.min.x };
  }
  const { mesh, width } = carve(await flatDots(look), size);
  mesh.rotation.y = 0.35;
  return { thing: mesh, width };
}

async function flatDots(look: Exclude<Look, { model: unknown } | { vehicle: unknown }>): Promise<Dot[]> {
  if ("flat" in look) return itemDots(look.flat);
  if ("tint" in look) {
    const [overlay, bottle] = await Promise.all(
      ["potion_overlay", "glass_bottle"].map((name) => loadPicture(`/drinks/assets/${name}.png`)),
    );
    const potion =
      overlay && bottle && composeTintedPotionCanvas(look.tint, { overlay, bottle, width: 16, height: 16 });
    return potion ? itemDots(potion.toDataURL()) : [];
  }
  // A suit of armour stands as it is worn: each piece on top of the next.
  const pieces = await Promise.all(look.pieces.map((piece) => itemDots(piece)));
  let foot = 0;
  return pieces.reverse().flatMap((dots) => {
    const low = Math.min(...dots.map(({ y }) => y));
    const up = foot - low;
    foot += Math.max(...dots.map(({ y }) => y)) - low + 1;
    return dots.map((dot) => ({ ...dot, y: dot.y + up }));
  });
}

/** How many of the things a player made are shown at once. */
export const madeShown = (room: Room) => (room.narrow ? 6 : 8);

/** What a player added to the game, the newest first. */
export async function creations(items: Made[], room: Room): Promise<StageSet> {
  const shown = items.slice(-madeShown(room)).reverse();
  const size = shown.length === 1 ? 16 : shown.length < 4 ? 12 : 9.5;
  const things = await Promise.all(
    shown.map(async ({ name, look }) => ({ ...(await made(look, size)), reach: size * 0.35, label: name })),
  );
  return lineup(things, room, 2, 4);
}

/** What one orb in the heap is worth. */
const ORB = 600;

/** The XP a player's boosts gave everybody, in the game's own orbs. The view never changes, as in `treasury`. */
export async function orbs(xp: number): Promise<StageSet> {
  const [size, pitch] = [3, 0.3];
  const places = heapPlaces(Math.max(1, Math.round(xp / ORB)));
  // Flat and turned to the reader, as they are in the game.
  const geometry = new PlaneGeometry(1, 1).rotateX(-pitch);
  const material = new MeshBasicMaterial({
    map: await loadTexture("/wrapped/orb.png"),
    alphaTest: 0.5,
    toneMapped: false,
  });
  const cubes = new Cubes(places.length, { geometry, material });
  places.forEach(([x, y, z], i) => {
    const wide = size * (1 + chance(i, 8) * 0.7);
    cubes.box(i, x * size, y * size * 1.5 + wide * 0.42, z * size, wide, wide, 1);
    // From green to yellow, the way they shimmer.
    cubes.rgb(i, 0.15 + chance(i, 9) * 0.75, 1, 0.06);
  });
  cubes.flush(true);
  const rain = Math.min(1.7, 0.15 + places.length / 90);
  return {
    group: new Group().add(cubes.mesh),
    play: arriving(cubes.mesh, {
      wait: (i) => (i / places.length) * rain,
      away: (_, left) => [0, left * 28, 0],
      left: drop,
    }),
    lasts: rain + 0.8,
    view: { target: [0, 4, 0], width: 38, height: 27, yaw: 0, pitch },
    floor: 0,
  };
}

/** A block for every supporter of the season, in their ranks' own blocks, and this player's on top. */
export async function supporters(counts: Supporter["supporters"], mine: Rank, room: Room): Promise<StageSet> {
  // Apart enough to be counted.
  const [size, gap] = [3, 4];
  const kinds = (Object.keys(RANKS) as Rank[]).flatMap((rank) => Array<Rank>(counts[rank] ?? 0).fill(rank));
  const own = kinds.indexOf(mine);
  // Their own stands apart from the rest.
  if (own >= 0) kinds.splice(own, 1);
  const across = Math.max(1, Math.ceil(Math.sqrt(kinds.length * (room.narrow ? 1 : 1.5))));
  const rows = Math.max(1, Math.ceil(kinds.length / across));
  const models = Object.fromEntries(
    await Promise.all(
      [...new Set([mine, ...kinds])].map(async (rank) => [rank, await block(RANKS[rank].block, size)] as const),
    ),
  );
  const group = new Group();
  const things = kinds.map((rank, i) => {
    const thing = models[rank]?.clone() ?? new Group();
    const row = Math.floor(i / across);
    const wide = Math.min(across, kinds.length - row * across);
    thing.position.set(((i % across) - (wide - 1) / 2) * gap, 0, (row - (rows - 1) / 2) * gap);
    group.add(thing);
    return thing;
  });
  const top = (await block(RANKS[mine].block, size * 1.7)) ?? new Group();
  group.add(top);
  return {
    group,
    play(t) {
      things.forEach((thing, i) => {
        const since = t - chance(i, 2) * 0.6;
        thing.visible = since > 0;
        thing.position.y = drop(since) * 22;
      });
      top.visible = t > 0.9;
      top.position.y = (things.length ? size : 0) + drop(t - 0.9) * 22;
    },
    lasts: 1.9,
    view: {
      target: [0, size, 0],
      width: Math.max(16, across * gap * 1.2),
      height: Math.max(13, rows * gap * 0.6 + 9),
      yaw: 0.35,
      pitch: 0.5,
    },
    floor: 0,
    tags: [{ at: at(0, size * 3.6, 0), text: "You", strong: true }],
  };
}

const HERO: StageSet["view"] = { target: [0, 0, 0], width: 25, height: 26, yaw: 0, pitch: 0.12 };

/**
 * What stands for the player, built from cubes; a captain gets the vessel they drove most.
 * It stands in the heap of what they earned, where that may be shown. A supporter's stands on the
 * blocks of their rank, with something they made beside it if they chose to show it.
 */
export async function trophy(
  item: string,
  { vessel, denars, rank, beside }: { vessel?: string; denars?: number; rank?: Rank; beside?: Look } = {},
): Promise<StageSet> {
  const group = new Group();
  const ground = -10.5;
  const base = rank ? await plinth(rank, beside ? 4 : 3) : null;
  const foot = ground + (base ? STEP : 0);
  const size = beside ? 13.5 : base ? 21 - STEP : 21;
  const ship = vessel ? await parked(modelName(vessel), size).catch(() => null) : null;
  const figure = ship ? null : (await carved(item, size)).mesh;
  const thing = ship ?? figure ?? new Group();
  thing.position.y = foot;
  if (base) {
    base.position.y = ground;
    group.add(base);
  }
  const own = beside ? (await made(beside, 9.5)).thing : null;
  if (own) {
    thing.position.x = -4;
    own.position.set(6, foot, 1);
    group.add(own);
  }
  thing.rotation.y = ship ? 0.75 : 0.42;
  group.add(thing);
  // Its cubes fly together; a vessel comes down from above.
  const build =
    figure &&
    arriving(figure, {
      wait: (i) => chance(i, 5) * 0.35,
      away: (i, left) => [(chance(i, 6) - 0.5) * 44 * left, (chance(i, 7) - 0.3) * 40 * left, 30 * left],
      left: (t) => 1 - out3(t / 0.6),
    });
  const crowded = base || beside;
  const pile = denars ? await heap(denars, crowded ? 1.4 : 2) : null;
  if (pile) {
    // In front of the blocks, or of two things, rather than under them.
    pile.group.position.set(0, ground, crowded ? STEP * 1.5 : 0);
    group.add(pile.group);
  }
  return {
    group,
    play: together(
      [
        (t) => {
          build?.(t);
          if (ship) ship.position.y = foot + (1 - out3(t / 1.1)) * 30;
          if (own) {
            own.visible = t > 0.5;
            own.position.y = foot + drop(t - 0.5) * 26;
          }
          (ship?.userData.play as Motion | undefined)?.(t);
        },
        0,
      ],
      [pile?.play, 0.7],
    ),
    lasts: Math.max(1.6, 0.7 + (pile?.lasts ?? 0)),
    // Blocks and coins reach nearer than a trophy alone.
    view: base ? { ...HERO, target: [0, -1.5, 0], width: 27, height: 30 } : HERO,
    floor: ground,
  };
}

/** How high a rank's blocks lift the trophy. */
const STEP = 4.6;

/** The blocks of a supporter's rank, two deep. */
async function plinth(rank: Rank, across: number): Promise<Group> {
  const group = new Group();
  const one = await block(RANKS[rank].block, STEP);
  for (let i = 0; one && i < across * 2; i++) {
    const part = one.clone();
    part.position.set(((i % across) - (across - 1) / 2) * STEP, 0, (Math.floor(i / across) - 0.5) * STEP);
    group.add(part);
  }
  return group;
}

/** TFMC's badge as a solid coin: a stone rim around the painting, and the letters standing off it. */
export async function badge(): Promise<StageSet> {
  const group = new Group();
  const [picture, outlines] = await Promise.all([
    loadPicture("/wrapped/logo-1024.webp"),
    // The letters' edges, traced from the logo: 1 is the radius of the whole badge.
    fetch("/wrapped/logo-letters.json").then((response) => response.json() as Promise<[number, number][][]>),
  ]);
  const radius = 12;
  if (picture) {
    const [sheet, ctx] = drawing(picture.width, picture.height);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(picture, 0, 0);
    const map = asTexture(sheet, false);
    map.anisotropy = 8;
    const painted = new MeshBasicMaterial({ map, toneMapped: false });
    // The badge is 1004 of the picture's 1024 pixels across.
    const half = (radius * 1024) / 1004.5;
    /** Lay the picture straight onto whatever faces the front. */
    const lay = <T extends BufferGeometry>(shape: T): T => {
      const [place, uv] = [shape.getAttribute("position"), shape.getAttribute("uv")];
      for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + place.getX(i) / half / 2, 0.5 + place.getY(i) / half / 2);
      return shape;
    };
    const add = (shape: BufferGeometry, material: Material | Material[], z = 0) => {
      const mesh = new Mesh(shape, material);
      mesh.position.z = z;
      mesh.castShadow = true;
      group.add(mesh);
    };
    // The rim is one ring as thick as the coin, so no two surfaces share a place.
    const [inner, bevel, thick, front, well] = [0.93 * radius, 0.22, 3, 1.5, 0.75];
    const ring = new Shape().absarc(0, 0, radius - bevel, 0, Math.PI * 2);
    ring.holes.push(new Path().absarc(0, 0, inner + bevel, 0, Math.PI * 2, true));
    const rim = lay(
      new ExtrudeGeometry(ring, {
        depth: thick - bevel * 2,
        bevelSize: bevel,
        bevelThickness: bevel,
        bevelSegments: 3,
        curveSegments: 90,
      }),
    );
    // The stone is light at the top of the badge and dark at its foot, on its sides as well.
    const [light, dark, mixed] = [new Color("#b3a988"), new Color("#54403a"), new Color()];
    const place = rim.getAttribute("position");
    const tint = new Float32Array(place.count * 3);
    for (let i = 0; i < place.count; i++) {
      mixed.lerpColors(dark, light, clamp(0.5 + place.getY(i) / radius / 1.5)).toArray(tint, i * 3);
    }
    rim.setAttribute("color", new BufferAttribute(tint, 3));
    add(rim, [painted, new MeshLambertMaterial({ vertexColors: true })], front - thick + bevel);
    // The painting ends inside the rim, where nobody can see its edge.
    add(lay(new CircleGeometry(inner + 0.3, 96)), painted, well);
    const back = new CircleGeometry(inner + 0.3, 96);
    back.rotateY(Math.PI);
    add(back, new MeshLambertMaterial({ color: "#6b6248" }), front - thick + 0.3);
    const letters = outlines.map((outline) => new Shape(outline.map(([x, y]) => new Vector2(x * radius, y * radius))));
    add(
      lay(new ExtrudeGeometry(letters, { depth: 2, bevelEnabled: false })),
      [painted, new MeshLambertMaterial({ color: "#7a2015", emissive: "#2a0806" })],
      well - 0.2,
    );
  }
  return {
    group,
    play(t) {
      group.rotation.y = 0.5 + (1 - out3(t / 1.3)) * 6.28;
      group.position.y = drop(t) * 34;
    },
    lasts: 1.6,
    view: { ...HERO, width: 29, height: 29 },
    floor: -radius,
  };
}
