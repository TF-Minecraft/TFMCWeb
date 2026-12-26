"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import type { Own } from "@/lib/wrapped/types";
import Block from "./Block";
import { playerPages } from "./chapters";
import Front from "./Front";
import Journey from "./Journey";
import Keepsake from "./Keepsake";
import { posterTitle } from "./poster";
import { useStage } from "./useStage";
import css from "./wrapped.module.css";

/** A page its player made public. */
export default function SharedPage({ edition, page }: Pick<Own, "edition" | "page">) {
  const [open, setOpen] = useState(false);
  const loaded = useStage();
  const kit = loaded === "failed" ? null : loaded;
  const [scene, setScene] = useState<HTMLCanvasElement | null>(null);
  const pages = useMemo(
    () => (kit ? playerPages({ sets: kit.sets, edition, page, map: null, offsetMinutes: 0 }) : null),
    [kit, edition, page],
  );
  useEffect(() => {
    if (!open && pages) kit?.stage?.warm(pages.slice(0, 2));
  }, [kit, open, pages]);
  return (
    <>
      <Front title={`${page.name} ${page.archetype.title}`} kit={kit} busy={open && !!pages}>
        <p className={`${css.lead} mb-4 font-bold`}>{page.name}</p>
        <Block text={page.archetype.title.toUpperCase()} unit={7} className="mt-4 text-[#f2b21c]" />
        <p className={css.lead}>{page.archetype.line}</p>
        <p className={css.lead}>TFMC Wrapped: {edition.title}</p>
        <div className={`${css.actions} mt-6`}>
          <button type="button" className={css.button} disabled={loaded === "failed"} onClick={() => setOpen(true)}>
            {open ? "Opening" : "See their season"}
          </button>
          <Link href="/wrapped" className={`${css.button} ${css.quiet}`}>
            Find your own
          </Link>
        </div>
      </Front>
      {open && kit && pages && (
        <Journey
          kit={kit}
          pages={pages}
          label={`${page.name}’s season`}
          onClose={() => {
            setScene(null);
            setOpen(false);
          }}
          ending={(poster) => (
            <button type="button" className={css.button} onClick={() => setScene(poster(posterTitle(page)))}>
              See the poster
            </button>
          )}
        >
          {scene && <Keepsake edition={edition} page={page} scene={scene} onClose={() => setScene(null)} />}
        </Journey>
      )}
    </>
  );
}
