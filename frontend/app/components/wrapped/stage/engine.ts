import {
  AmbientLight,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  type MeshBasicMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShadowMaterial,
  Vector3,
  WebGLRenderer,
} from "three";

import { chance, Cubes, Headline, type Line } from "./kit";
import { out3 } from "./motion";
import type { Room, StageSet } from "./sets";

export type Chapter = {
  id: string;
  /** Capitals, top to bottom: words that lead up to a line in gold. */
  title: Line[];
  build: (room: Room) => Promise<StageSet> | StageSet;
};

export type PlacedTag = { x: number; y: number; text: string; strong?: boolean };

type Hooks = {
  /** The chapter is on screen: its labels, and where its headline ends, in pixels. */
  onArrive?: (index: number, tags: PlacedTag[], fold: number) => void;
};

const FOV = 32;
/** How far in front of the eye the headline stands. */
const DEPTH = 40;
const TALL = 2 * DEPTH * Math.tan((FOV * Math.PI) / 360);

const SHARDS = 60;
/** How long the words wait for their scene, in milliseconds. */
const PATIENCE = 200;
/** Long enough for the headline and the camera, whatever the scene does. */
const LEAST = 1.2;

const idle = (work: () => void) =>
  "requestIdleCallback" in window ? window.requestIdleCallback(work, { timeout: 400 }) : setTimeout(work, 60);

/** Shows chapters one at a time. Each builds itself once and then rests, undrawn; the page behind shows through. */
export class Stage {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly hud = new Scene();
  private readonly camera = new PerspectiveCamera(FOV, 1, 1, 600);
  private readonly eye = new PerspectiveCamera(FOV, 1, 0.1, 200);
  private readonly headline: Headline;
  private readonly floor = new Mesh(
    new PlaneGeometry(900, 900),
    new ShadowMaterial({ opacity: 0.42, depthWrite: false }),
  );
  private readonly sun = new DirectionalLight("#fff0d8", 3.1);
  private built = new WeakMap<Chapter, Promise<StageSet>>();
  private chapters: Chapter[] = [];
  private set: StageSet | null = null;
  private index = -1;
  private wanted = 0;
  private gone = false;
  /** When the scene came, and when its words did. */
  private began = 0;
  private titled = 0;
  private frame = 0;
  /** Whether there was a scene here before this one. */
  private moved = false;
  /** Cubes that burst from the scene that was here. */
  private readonly shards = new Cubes(SHARDS, { shadow: false });
  private readonly calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  private width = 1;
  private height = 1;
  private room: Room = { narrow: false };
  private hooks: Hooks = {};

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.autoClear = false;
    this.headline = new Headline(this.renderer);

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.05;
    const rim = new DirectionalLight("#cfe0ff", 0.7);
    rim.position.set(-60, 26, -50);
    this.floor.receiveShadow = true;
    this.scene.add(this.sun, this.sun.target, rim, new HemisphereLight("#eef3ff", "#4a5a4c", 1.5), this.floor);

    const key = new DirectionalLight("#fff4dc", 2.6);
    key.position.set(-6, 10, 14);
    this.hud.add(key, new AmbientLight("#ffe9c8", 1.4), this.headline.group, this.shards.mesh);
    for (let i = 0; i < SHARDS; i++) this.shards.colour(i, ["#f2b21c", "#7a9e6a", "#c8c2b4"][i % 3]);
    this.shards.flush(true);
    this.shards.mesh.visible = false;
    canvas.addEventListener("webglcontextrestored", () => this.draw(Infinity));
  }

  /** Move the picture into this box, and report to its owner from now on. */
  show(box: HTMLElement, look: string, hooks: Hooks = {}): void {
    this.canvas.className = look;
    box.append(this.canvas);
    this.hooks = hooks;
  }

  load(chapters: Chapter[], index = 0): void {
    [this.chapters, this.index, this.wanted] = [chapters, -1, index];
    this.set?.group.removeFromParent();
    this.set = null;
    void this.enter(index);
  }

  /** Build these while nothing else is going on, so they open at once. */
  warm(chapters: Chapter[]): void {
    const [next, ...rest] = chapters.filter((chapter) => !this.built.has(chapter));
    if (!next) return;
    idle(() => {
      if (this.gone) return;
      const then = () => this.warm(rest);
      this.prepare(next).then(then, then);
    });
  }

  go(index: number): void {
    if (index === this.wanted || !this.chapters[index]) return;
    this.wanted = index;
    void this.enter(index);
  }

  resize(width: number, height: number): void {
    if (width === this.width && height === this.height) return;
    [this.width, this.height] = [width, height];
    const narrow = width / height < 0.85;
    const turned = narrow !== this.room.narrow;
    if (turned) {
      this.room = { narrow };
      this.built = new WeakMap();
      if (this.chapters[this.wanted]) void this.enter(this.wanted);
    } else if (this.chapters[this.index]) {
      this.stop();
      this.arrive();
      this.finish();
    }
  }

  dispose(): void {
    this.gone = true;
    this.stop();
    this.renderer.dispose();
  }

  /** A chapter's scene with a title of its own under it. `foot` is how far down the title ends, from 0 to 1. */
  async poster(width: number, height: number, chapter: Chapter, foot: number): Promise<HTMLCanvasElement | null> {
    const posed = await this.prepare(chapter).catch(() => null);
    if (this.gone) return null;
    this.stop();
    const shown = this.set;
    const swap = (set: StageSet | null) => {
      this.set?.group.removeFromParent();
      this.set = set;
      if (set) this.scene.add(set.group);
      this.light();
    };
    swap(posed);
    this.set?.play?.(Infinity);
    this.shards.mesh.visible = false;
    this.fit(width, height, 1);
    this.aim(width, height, 1, true);
    const wide = TALL * (width / height);
    const used = this.headline.set(chapter.title, { width: wide * 0.88, big: TALL * 0.12, small: TALL * 0.034 });
    this.headline.group.position.set(-wide * 0.44, TALL * (0.5 - foot) + used, -DEPTH);
    this.headline.group.rotation.y = 0;
    this.render();
    const copy = document.createElement("canvas");
    [copy.width, copy.height] = [width, height];
    copy.getContext("2d")?.drawImage(this.canvas, 0, 0);
    swap(shown);
    this.finish();
    return copy;
  }

  private fit(width: number, height: number, ratio: number): void {
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    for (const camera of [this.camera, this.eye]) {
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }
  }

  private prepare(chapter: Chapter): Promise<StageSet> {
    let pending = this.built.get(chapter);
    if (!pending) {
      pending = (async () => {
        const set = await chapter.build(this.room);
        const compiled = Promise.all([
          this.renderer.compileAsync(set.group, this.camera, this.scene),
          this.renderer.compileAsync(this.hud, this.eye),
        ]);
        set.group.traverse((part) => {
          for (const material of [(part as Mesh).material ?? []].flat()) {
            const { map } = material as MeshBasicMaterial;
            if (map) this.renderer.initTexture(map);
          }
        });
        await compiled.catch(() => {});
        return set;
      })();
      this.built.set(chapter, pending);
      pending.catch(() => this.built.delete(chapter));
    }
    return pending;
  }

  private async enter(index: number): Promise<void> {
    const { chapters } = this;
    const stale = () => this.gone || chapters !== this.chapters || index !== this.wanted;
    // A scene that will not load should not end the journey: its words still show.
    const ready = this.prepare(chapters[index]).catch(() => null);
    const next = await Promise.race([ready, new Promise<undefined>((done) => setTimeout(done, PATIENCE))]);
    if (stale()) return;
    this.open(index, next ?? null, true);
    if (next === undefined) {
      // The words did not wait for it; now it joins them.
      const late = await ready;
      if (stale()) return;
      this.open(index, late, false);
    }
    this.warm(chapters.slice(index + 1, index + 4));
  }

  private open(index: number, set: StageSet | null, fresh: boolean): void {
    this.moved = fresh && this.set !== null;
    this.set?.group.removeFromParent();
    [this.set, this.index] = [set, index];
    if (set) this.scene.add(set.group);
    this.arrive();
    this.stop();
    this.began = performance.now();
    if (fresh) this.titled = this.began;
    if (this.calm) this.finish();
    else {
      // Softer while it moves, so slow graphics chips keep up.
      this.fit(this.width, this.height, Math.min(window.devicePixelRatio, 1.25));
      this.tick();
    }
  }

  private readonly tick = (): void => {
    const t = (performance.now() - this.began) / 1000;
    if (t > Math.max(LEAST, this.set?.lasts ?? 0)) return this.finish();
    this.frame = requestAnimationFrame(this.tick);
    this.draw(t, (performance.now() - this.titled) / 1000);
  };

  private stop(): void {
    cancelAnimationFrame(this.frame);
  }

  /** The scene at rest, as sharp as the screen. */
  private finish(): void {
    this.fit(this.width, this.height, Math.min(window.devicePixelRatio, 2));
    this.draw(Infinity);
  }

  /** Tell the page at once, with everything where it will end up. */
  private arrive(): void {
    this.fit(this.width, this.height, 1);
    this.light();
    this.aim(this.width, this.height);
    const { top, used } = this.write(Infinity);
    this.hooks.onArrive?.(this.index, this.tags(), Math.round((top + used / TALL) * this.height));
  }

  private write(t: number): { top: number; used: number } {
    const { narrow } = this.room;
    const wide = TALL * (this.width / this.height);
    const used = this.headline.set(
      this.chapters[this.index].title,
      narrow
        ? { width: wide * 0.88, big: TALL * 0.1, small: TALL * 0.034 }
        : { width: wide * 0.35, big: TALL * 0.2, small: TALL * 0.055 },
      t,
    );
    const top = narrow ? 0.095 : 0.12;
    this.headline.group.position.set(-wide * (narrow ? 0.44 : 0.445), TALL * (0.5 - top), -DEPTH);
    this.headline.group.rotation.y = 0.07;
    return { top, used };
  }

  private draw(t: number, title = t): void {
    if (!this.chapters[this.index]) return;
    this.light();
    this.set?.play?.(t);
    this.aim(this.width, this.height, out3(t / 0.9));
    this.write(title);
    this.burst(t);
    this.render();
  }

  private burst(t: number): void {
    const age = t / 0.45;
    this.shards.mesh.visible = age < 1 && this.moved;
    if (!this.shards.mesh.visible) return;
    const [x, y] = this.room.narrow ? [0, -3.5] : [TALL * (this.width / this.height) * 0.215, 0];
    for (let i = 0; i < SHARDS; i++) {
      const angle = i * 2.39996;
      const reach = out3(age) * (3 + Math.sqrt((i + 0.5) / SHARDS) * 11);
      this.shards.turned(
        i,
        x + Math.cos(angle) * reach,
        y + Math.sin(angle) * reach * 0.8 - age * age * 5,
        -DEPTH + chance(i, 3) * 8,
        (0.15 + chance(i, 4) * 0.4) * (1 - age ** 3),
        age * 6 * chance(i, 5),
        age * 6 * chance(i, 6),
        0,
      );
    }
    this.shards.flush();
  }

  private render(): void {
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    this.renderer.clearDepth();
    this.renderer.render(this.hud, this.eye);
  }

  /** The sun, and the unseen floor or wall that catches the scene's shadow. */
  private light(): void {
    if (!this.set) return;
    const { view, floor, wall } = this.set;
    this.floor.visible = floor !== undefined || wall !== undefined;
    this.floor.rotation.x = wall === undefined ? -Math.PI / 2 : 0;
    this.floor.position.set(0, floor ?? 0, wall ?? 0);
    const reach = Math.max(view.width, view.height) * 0.72;
    const [x, y, z] = view.target;
    this.sun.target.position.set(x, y, z);
    this.sun.position.set(x - reach * 0.8, y + reach * 1.5, z + reach * 0.9);
    const shadow = this.sun.shadow.camera;
    [shadow.left, shadow.right, shadow.top, shadow.bottom] = [-reach, reach, reach, -reach];
    [shadow.near, shadow.far] = [1, reach * 5];
    shadow.updateProjectionMatrix();
  }

  /** Point the camera so the set fills the part of the screen the words leave free. */
  private aim(width: number, height: number, near = 1, poster = false): void {
    if (!this.set) return;
    const { view } = this.set;
    const { narrow } = this.room;
    const [freeW, freeH] = poster ? [0.88, 0.52] : narrow ? [0.96, 0.5] : [0.54, 0.82];
    const tan = Math.tan((FOV * Math.PI) / 360);
    const distance =
      Math.max(view.height / (2 * tan * freeH), view.width / (2 * tan * (width / height) * freeW)) *
      (1.35 - near * 0.35);
    const yaw = view.yaw + (1 - near) * 0.5;
    const pitch = view.pitch + (1 - near) * 0.12;
    const target = new Vector3(...view.target);
    this.camera.position.set(
      target.x + Math.sin(yaw) * Math.cos(pitch) * distance,
      target.y + Math.sin(pitch) * distance,
      target.z + Math.cos(yaw) * Math.cos(pitch) * distance,
    );
    this.camera.lookAt(target);
    const [sx, sy] = poster ? [0, 0.118] : narrow ? [0, (view.rise ?? 0) - 0.155] : [-0.215, -0.02];
    this.camera.setViewOffset(width, height, width * sx, height * sy, width, height);
    this.camera.updateMatrixWorld();
  }

  private tags(): PlacedTag[] {
    if (!this.set) return [];
    const { tags = [], group } = this.set;
    group.updateMatrixWorld();
    return tags.map(({ at, text, strong }) => {
      const spot = at.clone().applyMatrix4(group.matrixWorld).project(this.camera);
      const x = ((spot.x + 1) / 2) * this.width;
      return { x, y: ((1 - spot.y) / 2) * this.height, text, strong };
    });
  }
}
