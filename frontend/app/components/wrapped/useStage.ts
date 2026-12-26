"use client";

import { useEffect, useState } from "react";

import type { SetsModule } from "./chapters";
import type { Stage } from "./stage/engine";

export type StageKit = {
  sets: SetsModule;
  /** Null without WebGL: the words still tell the story. */
  stage: Stage | null;
};

type Modules = [typeof import("./stage/engine"), SetsModule];
let modules: Promise<Modules> | null = null;

function loadModules(): Promise<Modules> {
  modules ??= Promise.all([import("./stage/engine"), import("./stage/sets")]);
  modules.catch(() => {
    modules = null;
  });
  return modules;
}

// Fetched alongside the page rather than after it.
if (typeof window !== "undefined") loadModules().catch(() => {});

/** The page's one stage. The front page and the journey pass its canvas between them, so nothing is built twice. */
export function useStage(): StageKit | "failed" | null {
  const [kit, setKit] = useState<StageKit | "failed" | null>(null);
  useEffect(() => {
    let gone = false;
    let stage: Stage | null = null;
    loadModules()
      .then(([engine, sets]) => {
        if (gone) return;
        try {
          stage = new engine.Stage(document.createElement("canvas"));
        } catch {
          stage = null;
        }
        if (stage) sets.fetchBlocks().catch(() => {});
        setKit({ sets, stage });
      })
      .catch(() => {
        if (!gone) setKit("failed");
      });
    return () => {
      gone = true;
      stage?.dispose();
    };
  }, []);
  return kit;
}
