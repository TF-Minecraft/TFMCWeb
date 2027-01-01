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
  "/wiki/characters#injuries": "/wiki/injury-and-death#injuries",
  "/wiki/characters#blind": "/wiki/injury-and-death#blind",
  "/wiki/characters#prosthetics": "/wiki/injury-and-death#prosthetics",
  "/wiki/characters#injuries-graves": "/wiki/injury-and-death#injuries-graves",
  "/wiki/characters#outside-a-fight": "/wiki/injury-and-death#outside-a-fight",
  "/wiki/characters#permadeath-zones": "/wiki/injury-and-death#permadeath-zones",
  "/wiki/characters#losing-a-fight": "/wiki/injury-and-death#losing-a-fight",
  "/wiki/characters#duels": "/wiki/injury-and-death#duels",
  "/wiki/characters#graves": "/wiki/injury-and-death#graves",
  "/wiki/characters#wills": "/wiki/injury-and-death#wills",
  "/wiki/getting-started#activity": "/wiki/activity#activity",
  "/wiki/getting-started#return-week": "/wiki/activity#return-week",
  "/wiki/getting-started#referrals": "/wiki/activity#referrals",
  "/wiki/classes#parties": "/wiki/characters#parties",
};

/** The new address of a moved section, or `undefined` when nothing moved. */
export function movedSectionTarget(pathname: string, hash: string): string | undefined {
  const key = `${pathname.replace(/\/$/, "")}${hash}`;
  return Object.hasOwn(movedSections, key) ? movedSections[key] : undefined;
}
