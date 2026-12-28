import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  FrontSide,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  NearestFilter,
  PlaneGeometry,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  Vector3,
  type WebGLRenderer,
} from "three";

import { vehicleModelUrl, vehicleTextureMap } from "@/lib/skins/vehicleSkins";
import { num } from "@/lib/wrapped/format";
import { RANKS } from "@/lib/wrapped/ranks";
import type { Cube, Rank } from "@/lib/wrapped/types";
import { bars, CAP, setLine } from "./glyphs";
import { out3, spring } from "./motion";
import { loadPicture } from "./picture";

// --------------------
// Numbers
// --------------------
export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
export const lerp = (from: number, to: number, part: number) => from + (to - from) * part;
/** The same number from 0 to 1 for the same seed. */
export function chance(seed: number, salt = 0): number {
  const wave = Math.sin(seed * 127.1 + salt * 311.7 + 74.7) * 43758.5453;
  return wave - Math.floor(wave);
}

// --------------------
// Cubes
// --------------------
/** A unit cube with its edges taken off, so each one catches the light. */
function chamfered(cut = 0.07): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const h = 0.5;
  const q = 0.5 - cut;
  const face = (points: Vector3[], normal: Vector3) => {
    const cross = new Vector3().crossVectors(points[1].clone().sub(points[0]), points[2].clone().sub(points[0]));
    if (cross.dot(normal) < 0) points.reverse();
    for (let i = 1; i < points.length - 1; i++) {
      for (const point of [points[0], points[i], points[i + 1]]) {
        positions.push(point.x, point.y, point.z);
        normals.push(normal.x, normal.y, normal.z);
      }
    }
  };
  const place = (axis: number, along: number, u: number, v: number) => {
    const out = [0, 0, 0];
    [out[axis], out[(axis + 1) % 3], out[(axis + 2) % 3]] = [along, u, v];
    return new Vector3(out[0], out[1], out[2]);
  };
  for (let axis = 0; axis < 3; axis++) {
    for (const side of [-1, 1]) {
      face(
        [
          place(axis, side * h, -q, -q),
          place(axis, side * h, q, -q),
          place(axis, side * h, q, q),
          place(axis, side * h, -q, q),
        ],
        place(axis, side, 0, 0),
      );
      for (const next of [-1, 1]) {
        face(
          [
            place(axis, side * h, next * q, -q),
            place(axis, side * h, next * q, q),
            place(axis, side * q, next * h, q),
            place(axis, side * q, next * h, -q),
          ],
          place(axis, side, next, 0).normalize(),
        );
      }
    }
  }
  // And the eight corners where the cut edges meet.
  for (const x of [-1, 1]) {
    for (const y of [-1, 1]) {
      for (const z of [-1, 1]) {
        face(
          [new Vector3(x * h, y * q, z * q), new Vector3(x * q, y * h, z * q), new Vector3(x * q, y * q, z * h)],
          new Vector3(x, y, z).normalize(),
        );
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  return geometry;
}

let edged: BufferGeometry | null = null;
const paint = new Color();

type CubeOptions = { plain?: boolean; material?: Material; geometry?: BufferGeometry; shadow?: boolean };

/** Many cubes in one draw, written straight into their buffers. */
export class Cubes {
  readonly mesh: InstancedMesh;
  private readonly at: Float32Array;
  private readonly tint: Float32Array;

  constructor(
    readonly count: number,
    { plain, material, geometry, shadow = true }: CubeOptions = {},
  ) {
    edged ??= chamfered();
    const shape = geometry ?? (plain ? new BoxGeometry(1, 1, 1) : edged);
    this.mesh = new InstancedMesh(shape, material ?? new MeshLambertMaterial({ shadowSide: FrontSide }), count);
    this.mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = shadow;
    this.at = this.mesh.instanceMatrix.array as Float32Array;
    this.tint = this.mesh.instanceColor.array as Float32Array;
    for (let i = 0; i < count; i++) this.hide(i);
  }

  box(i: number, x: number, y: number, z: number, w: number, h = w, d = w): void {
    const m = this.at;
    const o = i * 16;
    m[o + 1] = m[o + 2] = m[o + 4] = m[o + 6] = m[o + 8] = m[o + 9] = 0;
    m[o] = w;
    m[o + 5] = h;
    m[o + 10] = d;
    m[o + 12] = x;
    m[o + 13] = y;
    m[o + 14] = z;
    m[o + 15] = 1;
  }

  turned(i: number, x: number, y: number, z: number, size: number, rx: number, ry: number, rz: number): void {
    const m = this.at;
    const o = i * 16;
    const [a, b, c, d, e, f] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)];
    m[o] = c * e * size;
    m[o + 1] = (a * f + b * e * d) * size;
    m[o + 2] = (b * f - a * e * d) * size;
    m[o + 4] = -c * f * size;
    m[o + 5] = (a * e - b * f * d) * size;
    m[o + 6] = (b * e + a * f * d) * size;
    m[o + 8] = d * size;
    m[o + 9] = -b * c * size;
    m[o + 10] = a * c * size;
    [m[o + 12], m[o + 13], m[o + 14], m[o + 15]] = [x, y, z, 1];
  }

  hide(i: number): void {
    this.box(i, 0, -9999, 0, 0);
  }

  colour(i: number, colour: string, light = 1): void {
    paint.set(colour);
    this.tint.set([paint.r * light, paint.g * light, paint.b * light], i * 3);
  }

  rgb(i: number, r: number, g: number, b: number): void {
    this.tint[i * 3] = r;
    this.tint[i * 3 + 1] = g;
    this.tint[i * 3 + 2] = b;
  }

  flush(colours = false): void {
    this.mesh.instanceMatrix.needsUpdate = true;
    if (colours && this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

/** An sRGB byte as the linear light three.js works in. */
export const linear = (byte: number) => {
  const c = byte / 255;
  return c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

// --------------------
// Pictures
// --------------------
const textures = new Map<string, Promise<Texture>>();

export function loadTexture(url: string): Promise<Texture> {
  let pending = textures.get(url);
  if (!pending) {
    pending = new TextureLoader().loadAsync(url).then((texture) => {
      texture.magFilter = NearestFilter;
      texture.colorSpace = SRGBColorSpace;
      texture.anisotropy = 4;
      return texture;
    });
    textures.set(url, pending);
  }
  return pending;
}

export function drawing(width: number, height = width): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [width, height];
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("No 2D canvas");
  ctx.imageSmoothingEnabled = false;
  return [canvas, ctx];
}

export function asTexture(canvas: HTMLCanvasElement, crisp = true): CanvasTexture {
  const texture = new CanvasTexture(canvas);
  if (crisp) texture.magFilter = NearestFilter;
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export type Dot = { x: number; y: number; colour: string };

/** An item of 16 or 32 pixels as dots, to be built from cubes. Its middle is at 0, 0 and y points up. */
export async function itemDots(url: string, tint = "#ffffff"): Promise<Dot[]> {
  const image = await loadPicture(url);
  if (!image) return [];
  const n = image.naturalWidth === 32 ? 32 : 16;
  const [, ctx] = drawing(n);
  ctx.drawImage(image, 0, 0, n, n, 0, 0, n, n);
  const { data } = ctx.getImageData(0, 0, n, n);
  // Leather is grey in the game's files, and dyed.
  const dye = [1, 3, 5].map((c) => Number.parseInt(tint.slice(c, c + 2), 16) / 255);
  const dots: Dot[] = [];
  for (let i = 0; i < n * n; i++) {
    if (data[i * 4 + 3] < 128) continue;
    dots.push({
      x: (i % n) - (n - 1) / 2,
      y: (n - 1) / 2 - Math.floor(i / n),
      colour: `rgb(${dye.map((part, c) => Math.round(data[i * 4 + c] * part)).join(",")})`,
    });
  }
  return dots;
}

// --------------------
// The logo's lettering
// --------------------
let studio: Texture | null = null;

/** Soft boxes for the gold to reflect. */
function goldLight(renderer: WebGLRenderer): Texture {
  if (studio) return studio;
  const scene = new Scene();
  scene.background = new Color("#5a1c06");
  const panel = (colour: string, power: number, at: [number, number, number], w: number, h: number) => {
    const mesh = new Mesh(
      new PlaneGeometry(w, h),
      new MeshBasicMaterial({ color: new Color(colour).multiplyScalar(power), side: DoubleSide }),
    );
    mesh.position.set(...at);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
  };
  panel("#fff3c8", 9, [0, 9, 1], 9, 7);
  panel("#ffd070", 5, [-9, 3, 5], 3, 10);
  panel("#ffe9a8", 4, [8, 4, 6], 4, 6);
  panel("#ff9040", 2.5, [0, -2, 10], 14, 2);
  panel("#c02060", 2, [9, 0, -7], 5, 8);
  const maker = new PMREMGenerator(renderer);
  studio = maker.fromScene(scene, 0.02).texture;
  maker.dispose();
  return studio;
}

const TILE = 6.4 / 0.86;

const GOLD = ["#d9860f", "#f0b41c", "#f8d640", "#ffee86", "#fffbd0"];

/** The logo's gold, or a rank's metal: lighter towards the top, with painted diagonal facets that repeat along a line. */
function metalPaint(colours: string[]): CanvasTexture {
  const [canvas, ctx] = drawing(128, 108);
  const stops = [0, 0.3, 0.62, 0.86, 1.3].map((at, i): [number, number[]] => [
    at,
    [1, 3, 5].map((c) => Number.parseInt(colours[i].slice(c, c + 2), 16)),
  ]);
  for (let py = 0; py < 108; py++) {
    for (let px = 0; px < 128; px++) {
      const x = (px / 128) * TILE;
      const y = (1 - py / 108) * CAP;
      const turn = ((((x * 0.86 + y) / 6.4) % 1) + 1) % 1;
      const t = y / CAP + (turn > 0.46 && turn < 0.8 ? 0.2 : 0);
      const next = Math.max(
        1,
        stops.findIndex(([at]) => at >= t),
      );
      const [[a, from], [b, to]] = [stops[next - 1], stops[next]];
      const part = clamp((t - a) / (b - a));
      ctx.fillStyle = `rgb(${from.map((value, i) => Math.round(lerp(value, to[i], part))).join(",")})`;
      ctx.fillRect(px, py, 1, 1);
    }
  }
  const texture = asTexture(canvas, false);
  texture.wrapS = RepeatWrapping;
  return texture;
}

function letter(char: string): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  const geometry = new BufferGeometry();
  const shapes = bars(char).bars;
  // Outline plate, extrusion, gold face: the logo's three layers.
  for (const [layer, grow, back, front] of [
    [0, 0.42, -0.9, 0.05],
    [1, 0.1, -0.2, 1.1],
    [2, 0, 1.1, 1.34],
  ] as const) {
    const start = index.length;
    for (const [left, bottom, right, top] of shapes) {
      const box = new BoxGeometry(right - left + grow * 2, top - bottom + grow * 2, front - back);
      box.translate((left + right) / 2, (bottom + top) / 2, (back + front) / 2);
      const base = positions.length / 3;
      const at = box.getAttribute("position");
      const facing = box.getAttribute("normal");
      for (let i = 0; i < at.count; i++) {
        positions.push(at.getX(i), at.getY(i), at.getZ(i));
        normals.push(facing.getX(i), facing.getY(i), facing.getZ(i));
        uvs.push(at.getX(i) / TILE, clamp(at.getY(i) / CAP, 0.01, 0.99));
      }
      for (const i of box.getIndex()?.array ?? []) index.push(base + i);
      box.dispose();
    }
    geometry.addGroup(start, index.length - start, layer);
  }
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  return geometry;
}

const letters = new Map<string, BufferGeometry>();
const plain = new Map<string, BufferGeometry>();
/** The outline, the sides and the face of a letter, in gold or in a rank's own metal. */
const metals = new Map<Rank | "gold", Material[]>();

function metal(renderer: WebGLRenderer, rank?: Rank): Material[] {
  const key = rank ?? "gold";
  let found = metals.get(key);
  if (!found) {
    const [plate, side] = rank ? RANKS[rank].plate : ["#3a0b0d", "#a63a12"];
    found = [
      new MeshLambertMaterial({ color: plate }),
      new MeshLambertMaterial({ color: side, emissive: rank ? plate : "#3a0f04" }),
      new MeshStandardMaterial({
        map: metalPaint(rank ? RANKS[rank].metal : GOLD),
        metalness: 0.3,
        roughness: 0.3,
        envMap: goldLight(renderer),
        // The studio's warm light would turn a cool metal brown.
        envMapIntensity: rank ? 0.3 : 0.55,
        emissive: rank ? RANKS[rank].metal[2] : "#ffb020",
        emissiveIntensity: 0.16,
      }),
    ];
    metals.set(key, found);
  }
  return found;
}

/** The same letter without its depth, for the words around a number. */
function flatLetter(char: string): BufferGeometry {
  const positions: number[] = [];
  for (const [left, bottom, right, top] of bars(char).bars) {
    positions.push(left, bottom, 0, right, bottom, 0, right, top, 0, left, bottom, 0, right, top, 0, left, top, 0);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  return geometry;
}

/** `gold` stands out, in the metal of `rank` if it has one. */
export type Line = { text: string; gold?: boolean; rank?: Rank };
/** A number on its way up to what it will say; anything else as it is. */
export function countUp(text: string, t: number): string {
  if (!/^\d[\d,]+$/.test(text)) return text;
  const to = Number(text.replaceAll(",", ""));
  return num(Math.round(to * (1 - (1 - clamp((t - 0.05) / 0.8)) ** 4)));
}

/** A headline: flat capitals that lead up to a line in the logo's gold. */
export class Headline {
  readonly group = new Group();
  private readonly ink = new MeshBasicMaterial({ color: "#e8e4d9", toneMapped: false });

  constructor(private readonly renderer: WebGLRenderer) {
    metal(renderer);
  }

  /**
   * Stack the lines down from the top, as large as the box lets them be, `t` seconds after they
   * began to drop in. Returns the height used.
   */
  set(lines: Line[], box: { width: number; big: number; small: number }, t = Infinity): number {
    this.group.clear();
    const widths = lines.map(({ text }) => setLine(text).width);
    const widest = Math.max(1, ...widths.filter((_, i) => lines[i].gold));
    const big = Math.min(box.width / widest, box.big / CAP);
    let y = 0;
    lines.forEach(({ text, gold, rank }, i) => {
      const scale = gold ? big : Math.min(box.small / CAP, box.width / Math.max(1, widths[i]));
      y -= CAP * scale;
      const line = new Group();
      line.scale.setScalar(scale);
      line.position.y = y;
      const shown = gold ? countUp(text, t) : text;
      const { at } = setLine(shown);
      const cut = gold ? letters : plain;
      [...shown].forEach((char, n) => {
        let shape = cut.get(char);
        if (!shape) cut.set(char, (shape = gold ? letter(char) : flatLetter(char)));
        const mesh = new Mesh(shape, gold ? metal(this.renderer, rank) : this.ink);
        const since = t - i * 0.06 - n * (gold ? 0.025 : 0.006);
        if (since <= 0) return;
        const left = 1 - (gold ? spring(since, 2.8, 0.55) : out3(since / 0.2));
        mesh.position.set(at[n], left * (gold ? 16 : -7), gold ? left * 14 : 0);
        if (gold) mesh.rotation.set(left * 1.4, 0, left * (chance(n, i + 5) - 0.5) * 1.6);
        line.add(mesh);
      });
      this.group.add(line);
      const next = lines[i + 1];
      // A comma hangs below its line.
      const tail = gold && text.includes(",") ? big * 1.1 : 0;
      if (next) y -= gold && next.gold ? big * 1.9 : box.small * 0.62 + tail;
    });
    return -y;
  }
}

// --------------------
// TFMC's own models
// --------------------
type Turn = {
  angle?: number;
  axis?: "x" | "y" | "z";
  origin: [number, number, number];
  euler?: [number, number, number];
  order?: string;
};
type Element = {
  from: number[];
  to: number[];
  rotation?: Turn;
  parentRotations?: Turn[];
  faces: Record<string, { uv: number[]; texture?: string; rotation?: number; tint?: string }>;
};

const SIDES: Record<string, [number[], number[][]]> = {
  east: [
    [1, 0, 0],
    [
      [1, 1, 1],
      [1, 1, -1],
      [1, -1, 1],
      [1, -1, -1],
    ],
  ],
  west: [
    [-1, 0, 0],
    [
      [-1, 1, -1],
      [-1, 1, 1],
      [-1, -1, -1],
      [-1, -1, 1],
    ],
  ],
  up: [
    [0, 1, 0],
    [
      [-1, 1, -1],
      [1, 1, -1],
      [-1, 1, 1],
      [1, 1, 1],
    ],
  ],
  down: [
    [0, -1, 0],
    [
      [-1, -1, 1],
      [1, -1, 1],
      [-1, -1, -1],
      [1, -1, -1],
    ],
  ],
  south: [
    [0, 0, 1],
    [
      [-1, 1, 1],
      [1, 1, 1],
      [-1, -1, 1],
      [1, -1, 1],
    ],
  ],
  north: [
    [0, 0, -1],
    [
      [1, 1, -1],
      [-1, 1, -1],
      [1, -1, -1],
      [-1, -1, -1],
    ],
  ],
};
const CLOCKWISE = [0, 1, 3, 2];

function turning(turn: Turn): Matrix4 {
  const m = new Matrix4();
  const degree = Math.PI / 180;
  if (turn.euler) {
    const [x, y, z] = turn.euler;
    return m.makeRotationFromEuler(new Euler(x * degree, y * degree, z * degree, turn.order === "ZYX" ? "ZYX" : "XYZ"));
  }
  const angle = (turn.angle ?? 0) * degree;
  if (turn.axis === "x") return m.makeRotationX(angle);
  return turn.axis === "y" ? m.makeRotationY(angle) : m.makeRotationZ(angle);
}

/** A wheel's middle, and which of the model's elements are the wheel and the rods that hang on it. */
type Wheel = { at: [number, number, number]; parts: number[]; rods: number[] };

let wheels: Promise<Record<string, Wheel[]>> | null = null;

/** A vehicle's own model. A train's `userData.roll` turns its wheels to where they are `ahead` of the spot it stops at. */
export async function vehicle(id: string, size: number): Promise<Group | null> {
  // From the bones of the game's models, which the guide's copies leave out.
  wheels ??= fetch("/wrapped/wheels.json").then(
    (response) => (response.ok ? response.json() : {}),
    () => ({}),
  );
  const own = (await wheels)[id];
  return model(`/wiki/models/vehicles/${id}.json`, (key) => `/wiki/textures/vehicles/${id}/${key}.png`, size, own);
}

export const furniture = (id: string, size: number) =>
  model(
    `/wiki/models/furniture/${id}.json`,
    () => `/wiki/textures/furniture/${id.startsWith("marauder") ? `marauder/${id}` : "track"}.png`,
    size,
  );

/** The musket, the one class with a model of its own. It lies along z. */
export const musket = (size: number) =>
  model("/wrapped/classes/musketeer.json", () => "/wrapped/classes/musketeer.png", size);

/** A vehicle in the textures a player painted for it. */
export const painted = (id: string, textures: string[], size: number) =>
  model(vehicleModelUrl(id), (key) => vehicleTextureMap(id, textures)[key], size);

/** A model a player made, with its one picture. */
export const custom = (cubes: Cube[], picture: string, size: number) =>
  assemble(cubes, () => loadTexture(picture), size, {});

async function model(
  url: string,
  texture: (key: string) => string,
  size: number,
  wheeled?: Wheel[],
): Promise<Group | null> {
  const response = await fetch(url);
  if (!response.ok) return null;
  const { elements } = (await response.json()) as { elements?: Element[] };
  return elements ? assemble(elements, (key) => loadTexture(texture(key)), size, { wheeled }) : null;
}

/** The game's own model of every block, all from one picture: see scripts/build-wrapped-blocks.py. */
let packed: Promise<[Record<string, { elements: Element[]; clear?: boolean }>, Texture]> | null = null;

/** Fetch the blocks. Asked for with the page, so the first scene does not wait for them. */
export function fetchBlocks(): NonNullable<typeof packed> {
  packed ??= Promise.all([
    fetch("/wrapped/blocks.json").then((response) => response.json()),
    loadTexture("/wrapped/blocks.png").then((sheet) => {
      // Blurring for distance would mix neighbours on the sheet.
      sheet.generateMipmaps = false;
      sheet.minFilter = NearestFilter;
      return sheet;
    }),
  ]);
  packed.catch(() => {
    packed = null;
  });
  return packed;
}

/** A block as it stands in the world, `size` across at its longest. Null for the few the game has no model of. */
export async function block(id: string, size: number): Promise<Group | null> {
  const [models, sheet] = await fetchBlocks();
  const found = Object.hasOwn(models, id) ? models[id] : null;
  return found && assemble(found.elements, async () => sheet, size, { clear: found.clear, plain: true });
}

/** Build a model in the game's format, standing on the ground. */
async function assemble(
  elements: Element[],
  texture: (key: string) => Promise<Texture>,
  size: number,
  { wheeled = [], clear = false, plain = false }: { wheeled?: Wheel[]; clear?: boolean; plain?: boolean },
): Promise<Group> {
  type Part = { p: number[]; n: number[]; u: number[]; c: number[]; i: number[] };
  const parts = new Map<string, Part>();
  /** Which moving piece each element belongs to: a wheel, or the rods on one. */
  const piece = new Map<number, string>();
  wheeled.forEach(({ parts: own, rods }, i) => {
    for (const part of own) piece.set(part, `wheel${i}`);
    for (const rod of rods) piece.set(rod, `rods${i}`);
  });
  elements.forEach((element, order) => {
    // A hair of size per element, so faces that share a plane do not flicker.
    const grow = ((order * 7) % 23) * 0.0035;
    const turns = [element.rotation, ...(element.parentRotations ?? [])]
      .filter((turn): turn is Turn => !!turn)
      .map((turn) => [turning(turn), new Vector3(...turn.origin)] as const);
    for (const [side, [facing, corners]] of Object.entries(SIDES)) {
      const face = element.faces[side];
      if (!face?.texture) continue;
      const key = `${piece.get(order) ?? ""}|${face.texture.slice(1)}`;
      let part = parts.get(key);
      if (!part) parts.set(key, (part = { p: [], n: [], u: [], c: [], i: [] }));
      const base = part.p.length / 3;
      const [u1, v1, u2, v2] = face.uv.map((value) => value / 16);
      const straight = [
        [u1, 1 - v1],
        [u2, 1 - v1],
        [u1, 1 - v2],
        [u2, 1 - v2],
      ];
      const uv = [...straight];
      const step = ((Math.round((face.rotation ?? 0) / 90) % 4) + 4) % 4;
      for (let k = 0; k < 4; k++) uv[CLOCKWISE[k]] = straight[CLOCKWISE[(k - step + 4) % 4]];
      // Grass and leaves are grey in the game's files, and coloured by the biome.
      const dye = paint.set(face.tint ?? "#ffffff").toArray();
      const normal = new Vector3(facing[0], facing[1], facing[2]);
      for (const [matrix] of turns) normal.applyMatrix4(matrix);
      corners.forEach((corner, k) => {
        const [x, y, z] = corner.map((sign, axis) =>
          sign > 0
            ? Math.max(element.from[axis], element.to[axis]) + grow
            : Math.min(element.from[axis], element.to[axis]) - grow,
        );
        const at = new Vector3(x, y, z);
        for (const [matrix, origin] of turns) at.sub(origin).applyMatrix4(matrix).add(origin);
        part.p.push(at.x, at.y, at.z);
        part.n.push(normal.x, normal.y, normal.z);
        part.u.push(...uv[k]);
        part.c.push(...dye);
      });
      part.i.push(base, base + 2, base + 1, base + 2, base + 3, base + 1);
    }
  });
  const inner = new Group();
  const low = new Vector3(Infinity, Infinity, Infinity);
  const high = new Vector3(-Infinity, -Infinity, -Infinity);
  await Promise.all(
    [...parts].map(async ([key, part]) => {
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new Float32BufferAttribute(part.p, 3));
      geometry.setAttribute("normal", new Float32BufferAttribute(part.n, 3));
      geometry.setAttribute("uv", new Float32BufferAttribute(part.u, 2));
      geometry.setAttribute("color", new Float32BufferAttribute(part.c, 3));
      geometry.setIndex(part.i);
      geometry.computeBoundingBox();
      if (geometry.boundingBox) {
        low.min(geometry.boundingBox.min);
        high.max(geometry.boundingBox.max);
      }
      const [moving, picture] = key.split("|");
      const map = await texture(picture).catch(() => null);
      const mesh = new Mesh(
        geometry,
        new MeshLambertMaterial({
          map,
          // The scene's grading turns the game's browns orange, so blocks go without it.
          color: plain ? "#e4e4e4" : "#ffffff",
          toneMapped: !plain,
          vertexColors: true,
          transparent: clear,
          alphaTest: clear ? 0.02 : 0.5,
          side: DoubleSide,
        }),
      );
      mesh.castShadow = mesh.receiveShadow = true;
      if (moving) {
        // About the wheel's own middle, so it can turn there.
        const { at } = wheeled[Number(moving.replace(/\D/g, ""))];
        geometry.translate(-at[0], -at[1], -at[2]);
        let pivot = inner.getObjectByName(moving);
        if (!pivot) {
          pivot = new Group();
          pivot.name = moving;
          pivot.position.set(...at);
          inner.add(pivot);
        }
        pivot.add(mesh);
      } else inner.add(mesh);
    }),
  );
  const span = high.clone().sub(low);
  const scale = size / Math.max(span.x, span.y, span.z);
  inner.scale.setScalar(scale);
  inner.position.set((-(low.x + high.x) / 2) * scale, -low.y * scale, (-(low.z + high.z) / 2) * scale);
  const group = new Group();
  group.add(inner);
  const roll = (ahead: number) =>
    wheeled.forEach(({ at: [, radius, z], rods }, i) => {
      const angle = ahead / scale / radius;
      const wheel = inner.getObjectByName(`wheel${i}`);
      if (wheel) wheel.rotation.x = angle;
      const rod = rods.length ? inner.getObjectByName(`rods${i}`) : null;
      // Rods go round with the pin that holds them, and stay level.
      const pin = radius * 0.5;
      rod?.position.set(wheeled[i].at[0], radius - Math.sin(angle) * pin, z - pin + Math.cos(angle) * pin);
    });
  group.userData = { roll, height: span.y * scale, length: span.x * scale, depth: span.z * scale, scale };
  return group;
}
