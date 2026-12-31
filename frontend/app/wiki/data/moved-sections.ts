/**
 * Sections that moved to another guide page: old `page#id` to new `page#id`.
 *
 * The browser never sends the part after `#`, so `next.config.ts` redirects can't
 * forward a single section. `WikiMovedSections` does it in the browser instead.
 * Point straight at the final address: entries are not followed twice.
 *
 * Client code imports this file directly. Keep it free of other wiki data.
 */
export const movedSections: Readonly<Record<string, string>> = {
  "/wiki/vehicles#tracks": "/wiki/trains#tracks",
  "/wiki/vehicles#routes": "/wiki/trains#routes",
  "/wiki/vehicles#cargo-docks": "/wiki/trains#cargo-docks",
  "/wiki/vehicles#faction-vehicles": "/wiki/faction-vehicles#faction-vehicles",
  "/wiki/vehicles#upkeep-only": "/wiki/faction-vehicles#upkeep-only",
  "/wiki/guilds#vehicles": "/wiki/faction-vehicles#ownership-and-upkeep",
};

/** The new address of a moved section, or `undefined` when nothing moved. */
export function movedSectionTarget(pathname: string, hash: string): string | undefined {
  const key = `${pathname.replace(/\/$/, "")}${hash}`;
  return Object.hasOwn(movedSections, key) ? movedSections[key] : undefined;
}
