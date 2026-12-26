"use client";

import { type ReactNode, useEffect, useMemo, useRef } from "react";

import HubAtmosphere from "@/app/components/site/HubAtmosphere";
import type { WorldMap } from "@/lib/wrapped/types";
import type { Room } from "./stage/sets";
import type { StageKit } from "./useStage";
import css from "./wrapped.module.css";

/** The way in: Vardera and its nations beside the title. Lends its stage to a journey while one is open. */
export default function Front({
  title,
  kit,
  map,
  busy,
  children,
}: {
  title: string;
  kit: StageKit | null;
  /** Null while it loads; left out where the land stands alone. */
  map?: WorldMap | null;
  busy: boolean;
  children: ReactNode;
}) {
  const view = useRef<HTMLDivElement>(null);
  // Built once, and kept for when the journey ends.
  const chapter = useMemo(
    () =>
      kit && map !== null
        ? {
            id: "front",
            title: [],
            build: async (room: Room) => {
              const land = await kit.sets.vardera(room, map ? { nations: { map } } : {});
              // Clear of the title: above it on a phone, and further off beside it.
              if (room.narrow) land.view.rise = 0.35;
              else Object.assign(land.view, { width: 158, target: [6, 0, 2] });
              return land;
            },
          }
        : null,
    [kit, map],
  );
  useEffect(() => {
    const box = view.current;
    if (busy || !box || !kit?.stage || !chapter) return;
    const { stage } = kit;
    stage.show(box, css.view);
    const watch = new ResizeObserver(([entry]) => stage.resize(entry.contentRect.width, entry.contentRect.height));
    watch.observe(box);
    stage.resize(box.clientWidth, box.clientHeight);
    stage.load([chapter]);
    return () => watch.disconnect();
  }, [kit, chapter, busy]);
  return (
    <main className={css.front}>
      <HubAtmosphere />
      <div ref={view} aria-hidden className={css.view} />
      <div className={css.way}>
        <h1 className="sr-only">{title}</h1>
        {children}
      </div>
    </main>
  );
}
