"use client";

import { type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { spread } from "@/lib/wrapped/labels";
import HubAtmosphere from "@/app/components/site/HubAtmosphere";
import type { Page } from "./chapters";
import { POSTER } from "./poster";
import type { Chapter, PlacedTag } from "./stage/engine";
import type { StageKit } from "./useStage";
import css from "./wrapped.module.css";

/** Draws a chapter as the poster's picture. Null without WebGL. */
export type Poser = (chapter: Chapter) => Promise<HTMLCanvasElement | null>;

type Props = {
  kit: StageKit;
  pages: Page[];
  label: string;
  onClose: () => void;
  /** Buttons for the last page. */
  ending: (poster: Poser) => ReactNode;
  /** Shown over everything, such as the poster. */
  children?: ReactNode;
};

/** The season, a chapter at a time. Arrow keys, scrolling and swipes move. */
export default function Journey({ kit: { stage }, pages, label, onClose, ending, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const place = useRef(0);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const [at, setAt] = useState(0);
  const [scene, setScene] = useState<{ tags: PlacedTag[]; fold: number }>({ tags: [], fold: 0 });
  const labels = useRef<HTMLDivElement>(null);
  const last = pages.length - 1;
  const page = pages[at];

  const go = useCallback(
    (to: number) => {
      const next = Math.max(0, Math.min(last, to));
      if (next === place.current) return;
      place.current = next;
      // The words change with the picture.
      if (stage) stage.go(next);
      else setAt(next);
    },
    [stage, last],
  );

  useEffect(() => {
    const box = dialog.current;
    if (box && !box.open) box.showModal();
    return () => box?.close();
  }, []);

  useEffect(() => {
    if (!stage || !view.current) return;
    stage.show(view.current, css.view, {
      onArrive: (index, tags, fold) => {
        setAt(index);
        setScene({ tags, fold });
      },
    });
    const fit = () => stage.resize(window.innerWidth, window.innerHeight);
    fit();
    stage.load(pages, place.current);
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [stage, pages]);

  // Before anything is painted, at the size the labels really have.
  useLayoutEffect(() => {
    const tags = [...(labels.current?.children ?? [])] as HTMLElement[];
    const sizes = scene.tags.map(({ x, y }, i) => ({ x, y, width: tags[i].offsetWidth, height: tags[i].offsetHeight }));
    spread(sizes, window.innerWidth).forEach(({ x, y }, i) => {
      tags[i].style.left = `${Math.round(x)}px`;
      tags[i].style.top = `${Math.round(y)}px`;
    });
  }, [scene]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) return;
      if (["ArrowRight", "ArrowDown", "PageDown"].includes(event.key)) go(place.current + 1);
      else if (["ArrowLeft", "ArrowUp", "PageUp"].includes(event.key)) go(place.current - 1);
      else return;
      event.preventDefault();
    };
    let rest = 0;
    let turned = 0;
    const onWheel = (event: WheelEvent) => {
      const push = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      const now = performance.now();
      // One flick of a trackpad keeps sending events long after the fingers lift.
      const coasting = now - turned < 140 && now < rest;
      turned = now;
      if (Math.abs(push) < 12 || coasting) return;
      rest = now + 900;
      go(place.current + Math.sign(push));
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("wheel", onWheel, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("wheel", onWheel);
    };
  }, [go]);

  const release = (event: React.PointerEvent) => {
    const start = swipe.current;
    swipe.current = null;
    if (!start) return;
    const [x, y] = [event.clientX - start.x, event.clientY - start.y];
    if (Math.abs(x) > 40 && Math.abs(x) > Math.abs(y)) go(place.current + (x < 0 ? 1 : -1));
    else if (Math.hypot(x, y) < 10) go(place.current + (event.clientX < window.innerWidth / 3 ? -1 : 1));
  };

  return (
    <dialog ref={dialog} aria-label={label} onCancel={onClose} className={css.stage}>
      <HubAtmosphere />
      <div
        ref={view}
        aria-hidden
        className={css.view}
        onPointerDown={(event) => {
          swipe.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerUp={release}
      />
      <div ref={labels} key={page.id} aria-hidden>
        {scene.tags.map(({ text, strong }) => (
          <span key={text} className={`${css.tag} ${strong ? css.strong : ""}`}>
            {text}
          </span>
        ))}
      </div>
      <section aria-live="polite" style={stage ? { top: scene.fold } : undefined} className={css.words}>
        <h2 className={stage ? "sr-only" : "font-bold"}>{page.title.map(({ text }) => text).join(" ")}</h2>
        {page.words.filter(Boolean).map((line, i) => (
          <p key={i}>{line}</p>
        ))}
        {page.ending && (
          <div className={`${css.actions} mt-5`}>
            {ending(async (chapter) => stage?.poster(POSTER.width, POSTER.height, chapter, POSTER.foot) ?? null)}
          </div>
        )}
      </section>
      <button type="button" onClick={onClose} className={`${css.button} ${css.quiet} ${css.close}`}>
        Close
      </button>
      <nav aria-label="Chapters" className={css.bar}>
        <button
          type="button"
          onClick={() => go(place.current - 1)}
          disabled={at === 0}
          className={`${css.button} ${css.quiet}`}
        >
          Back
        </button>
        <ol className={css.stops}>
          {pages.map((stop, index) => (
            <li key={stop.id}>
              <button
                type="button"
                aria-label={`Chapter ${index + 1}`}
                aria-current={index === at ? "step" : undefined}
                onClick={() => go(index)}
              />
            </li>
          ))}
        </ol>
        <button type="button" onClick={() => go(place.current + 1)} disabled={at === last} className={css.button}>
          Next
        </button>
      </nav>
      {children}
    </dialog>
  );
}
