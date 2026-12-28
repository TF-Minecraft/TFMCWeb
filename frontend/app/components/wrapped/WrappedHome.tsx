"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { DiscordSignInLink } from "@/app/components/account/BrandButtons";
import LoadingSkeleton from "@/app/components/shared/LoadingSkeleton";
import { discordSignInUrl } from "@/lib/account/api";
import { getOverview, getOwnPage, getPreviewPage, getWorldMap, WrappedError } from "@/lib/wrapped/api";
import { longDay } from "@/lib/wrapped/format";
import type { Made, Overview, Own, WorldMap } from "@/lib/wrapped/types";
import Block from "./Block";
import { playerPages, posterChapter, serverPages } from "./chapters";
import Front from "./Front";
import Journey, { type Poser } from "./Journey";
import Keepsake from "./Keepsake";
import MaintenanceSwitches from "./MaintenanceSwitches";
import PreviewPicker from "./PreviewPicker";
import { useStage } from "./useStage";
import css from "./wrapped.module.css";

type OwnState =
  | { kind: "loading" }
  | { kind: "ready"; own: Own }
  | { kind: "signin" | "unlinked" | "none" | "maintenance" | "failed" };

function ownFailure(err: unknown): OwnState {
  const status = err instanceof WrappedError ? err.status : 0;
  if (status === 401) return { kind: "signin" };
  if (status === 409) return { kind: "unlinked" };
  if (status === 503 && err instanceof WrappedError && err.message === "maintenance") return { kind: "maintenance" };
  return { kind: status === 404 ? "none" : "failed" };
}

function overviewFailure(err: unknown): keyof typeof CLOSED {
  if (!(err instanceof WrappedError)) return "failed";
  if (err.status === 503 && err.message === "maintenance") return "maintenance";
  return err.status === 404 ? "missing" : "failed";
}

/** What stands here instead of the way in. */
const CLOSED = {
  missing: ["NOT YET", "Wrapped will open here when it is ready."],
  maintenance: ["NOT YET", "Wrapped is down for maintenance. Please come back in a while."],
  failed: ["NO LUCK", "Wrapped didn’t load. Please reload the page."],
};

/** Only where a button would otherwise be missing without a word. */
const NOTES: Partial<Record<OwnState["kind"], string>> = {
  none: "You need an hour of play this season to get your own page.",
  maintenance: "Players’ pages are down for maintenance. Please come back in a while.",
  failed: "Your own page didn’t load. Please reload to try again.",
};

/** `initial` is what anyone may see, drawn with the page; what this viewer may see replaces it. */
export default function WrappedHome({ initial }: { initial: Overview | null }) {
  const [overview, setOverview] = useState<Overview | "missing" | "maintenance" | "failed" | null>(initial);
  const [map, setMap] = useState<WorldMap | "failed" | null>(null);
  const loaded = useStage();
  const [own, setOwn] = useState<OwnState>({ kind: "loading" });
  const [open, setOpen] = useState<"server" | "player" | null>(null);
  const [poser, setPoser] = useState<Poser | null>(null);
  const [offsetMinutes] = useState(() => -new Date().getTimezoneOffset());

  useEffect(() => {
    getOverview()
      .then(setOverview)
      .catch((err) => setOverview(overviewFailure(err)));
    getWorldMap()
      .then(setMap)
      .catch(() => setMap("failed"));
    getOwnPage()
      .then((found) => setOwn({ kind: "ready", own: found }))
      .catch((err) => setOwn(ownFailure(err)));
  }, []);

  const found = overview && typeof overview === "object" ? overview : null;
  const preview = found?.preview ?? false;
  const mine = own.kind === "ready" ? own.own : null;
  // The page itself, so sharing it does not restart the journey.
  const [edition, page] = [mine?.edition, mine?.page];
  const kit = loaded === "failed" ? null : loaded;
  const pose = useCallback(
    async (item: Made | null) => (poser && kit && page ? poser(posterChapter(kit.sets, page, item)) : null),
    [poser, kit, page],
  );
  const land = map === "failed" ? null : map;
  const [shownEdition, server] = [found?.edition, found?.server];
  const journeys = useMemo(
    () => ({
      player:
        kit && map && edition && page ? playerPages({ sets: kit.sets, edition, page, map: land, offsetMinutes }) : null,
      server:
        kit && land && shownEdition && server ? serverPages(kit.sets, shownEdition, server, land, offsetMinutes) : null,
    }),
    [kit, map, land, edition, page, offsetMinutes, shownEdition, server],
  );
  const pages = open && journeys[open];
  useEffect(() => {
    // Both ways in are ready before either is chosen.
    if (kit && !open) kit.stage?.warm([journeys.player, journeys.server].flatMap((list) => list?.slice(0, 2) ?? []));
  }, [kit, open, journeys]);

  if (overview === null) return <LoadingSkeleton />;
  if (!found) {
    const [title, line] = CLOSED[overview as keyof typeof CLOSED];
    return (
      <main className={`${css.front} grid place-items-center px-6 text-center`}>
        <div>
          <Block text={title} unit={9} className="mx-auto text-[#f2b21c]" />
          <h1 className={css.lead}>{line}</h1>
        </div>
      </main>
    );
  }

  const stuck = loaded === "failed";
  const [first, ...rest] = found.edition.title.toUpperCase().split(" ");
  return (
    <>
      <Front title={found.edition.title} kit={kit} map={map === "failed" ? undefined : map} busy={!!pages}>
        <Block text={first} unit={5} />
        <Block text={rest.join(" ")} unit={10} className="mt-3 text-[#f2b21c]" />
        <p className={css.lead}>
          TFMC Wrapped, {longDay(found.edition.opened)} to {longDay(found.edition.through)}
        </p>
        {!server && (
          <p className={css.lead}>The server’s season is down for maintenance. Please come back in a while.</p>
        )}
        {stuck && <p className={css.lead}>The scenes didn’t load. Please reload the page.</p>}
        {!preview && NOTES[own.kind] && <p className={css.lead}>{NOTES[own.kind]}</p>}
        <div className={`${css.actions} mt-6`}>
          {own.kind === "ready" && (
            <button type="button" className={css.button} disabled={stuck} onClick={() => setOpen("player")}>
              {open === "player" ? "Opening" : "See your season"}
            </button>
          )}
          {own.kind === "signin" && <DiscordSignInLink href={discordSignInUrl("/wrapped")} />}
          {own.kind === "unlinked" && (
            <Link className={css.button} href="/profile?tab=accounts">
              Link Minecraft
            </Link>
          )}
          <button
            type="button"
            className={`${css.button} ${["signin", "failed", "none", "maintenance"].includes(own.kind) ? "" : css.quiet}`}
            disabled={stuck || map === "failed" || !server}
            onClick={() => setOpen("server")}
          >
            {open === "server" ? "Opening" : "See the server’s season"}
          </button>
        </div>
        {stuck && (
          <p className="mt-4 text-base text-[var(--tfmc-cream)]">The scenes didn’t load. Please reload the page.</p>
        )}
        {found.can_manage && (
          <MaintenanceSwitches
            state={found.maintenance}
            onChange={(maintenance) =>
              setOverview((now) => (now && typeof now === "object" ? { ...now, maintenance } : now))
            }
          />
        )}
        {preview && (
          <PreviewPicker
            onPick={async (uuid) => {
              setOwn({ kind: "ready", own: await getPreviewPage(uuid) });
              setOpen("player");
            }}
          />
        )}
      </Front>
      {open && kit && pages && (
        <Journey
          key={open}
          kit={kit}
          pages={pages}
          label={open === "server" ? "The server’s season" : "Your season"}
          onClose={() => {
            setPoser(null);
            setOpen(null);
          }}
          ending={(poster) =>
            open === "player" && page ? (
              <button type="button" className={css.button} onClick={() => setPoser(() => poster)}>
                Get your poster
              </button>
            ) : (
              page && (
                <button type="button" className={css.button} onClick={() => setOpen("player")}>
                  See your season
                </button>
              )
            )
          }
        >
          {poser && mine && (
            <Keepsake
              edition={mine.edition}
              page={mine.page}
              pose={pose}
              onClose={() => setPoser(null)}
              sharing={{
                token: mine.share,
                item: mine.item,
                onChange: (share, item) =>
                  setOwn((now) => (now.kind === "ready" ? { kind: "ready", own: { ...now.own, share, item } } : now)),
                disabled: preview
                  ? "Share links need a real sign-in, so they are off on this test site."
                  : found.maintenance.players
                    ? "Share links are off while the players’ pages are down."
                    : undefined,
              }}
            />
          )}
        </Journey>
      )}
    </>
  );
}
