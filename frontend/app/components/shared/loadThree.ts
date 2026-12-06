import type * as Runtime from "./threeRuntime";

export type ThreeModule = typeof Runtime;
export type ThreeRuntime = { THREE: ThreeModule; OrbitControls: ThreeModule["OrbitControls"] };

let pending: Promise<ThreeRuntime> | null = null;

/**
 * three.js and OrbitControls, loaded the first time a 3D preview is about to
 * draw rather than with the page's own JavaScript. A page whose previews never
 * scroll into view never downloads three, and every page with a preview
 * becomes interactive before it arrives. Viewers import three with
 * `import type` only and take the runtime from here; a static
 * `import * as THREE from "three"` in a client component puts three back into
 * the bundle of every page that renders it.
 *
 * Start it alongside the model fetch so the two downloads overlap. A failed
 * load is forgotten, so the next preview retries.
 */
export function loadThree(): Promise<ThreeRuntime> {
  pending ??= import("./threeRuntime").then(
    (THREE) => ({ THREE, OrbitControls: THREE.OrbitControls }),
    (error: unknown) => {
      pending = null;
      throw error;
    },
  );
  return pending;
}
