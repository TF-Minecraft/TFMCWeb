import type { InstancedMesh } from "three";

/** Lays a scene out as it is `t` seconds after it opened; Infinity is how it ends up. */
export type Motion = (t: number) => void;

const part = (t: number) => Math.min(1, Math.max(0, t));
export const out3 = (t: number) => 1 - (1 - part(t)) ** 3;

/** From 0 to 1, gently at both ends. */
export const inOut = (t: number) => part(t) ** 2 * (3 - 2 * part(t));

/** From 0 to 1, a little past it, and back. */
export function spring(t: number, speed = 2.6, damping = 0.5): number {
  if (t <= 0) return 0;
  if (t > 4) return 1;
  const w = 2 * Math.PI * speed;
  const d = Math.sqrt(1 - damping * damping);
  return 1 - Math.exp(-damping * w * t) * (Math.cos(w * d * t) + (damping / d) * Math.sin(w * d * t));
}

const FALL = 0.36;

/** How high a falling thing still is, from 1 to 0, with a small bounce where it lands. */
export function drop(t: number): number {
  if (t <= 0) return 1;
  if (t < FALL) return 1 - (t / FALL) ** 2;
  const after = t - FALL;
  return after > 0.6 ? 0 : 0.07 * Math.exp(-after * 6) * Math.abs(Math.sin(after * 13));
}

type From = {
  /** When this one sets off, in seconds. */
  wait: (i: number) => number;
  /** Where it is, away from its place, when it has `left` of the way to go. */
  away: (i: number, left: number) => [x: number, y: number, z: number];
  /** How much is left at this many seconds after it set off. */
  left: (t: number) => number;
};

/** Bring every copy in a mesh to the place it has now. */
export function arriving(mesh: InstancedMesh, { wait, away, left }: From): Motion {
  const now = mesh.instanceMatrix.array as Float32Array;
  const home = now.slice();
  return (t) => {
    now.set(home);
    for (let i = 0; t !== Infinity && i < mesh.count; i++) {
      const since = t - wait(i);
      const o = i * 16;
      if (since <= 0) {
        // Not here yet: no size.
        now.fill(0, o, o + 12);
        continue;
      }
      const [x, y, z] = away(i, left(since));
      now[o + 12] += x;
      now[o + 13] += y;
      now[o + 14] += z;
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
}

/** Several motions as one, each after its own wait. */
export const together =
  (...motions: (readonly [Motion | undefined, number])[]): Motion =>
  (t) =>
    motions.forEach(([motion, wait]) => motion?.(t - wait));
