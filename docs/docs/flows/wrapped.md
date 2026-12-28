# TFMC Wrapped

[Project index](../../README.md) · [Backend](../../../backend/src/wrapped) · [Pages](../../../frontend/app/components/wrapped)

A season recap at `/wrapped`: one story for the whole server, which names no player, and one for each player. A player's own page is private until they share it.

## Making an edition

Pages are built once from an export and saved, so a visit never reads the game server.

1. **Export** on the game host. `export.py` uses only the standard library, opens everything read-only and prints one JSON file. Positions, chat and transactions are reduced to counts there. It reads CoreProtect's `co_session` in small slices with a pause after each, because a reader holds off the server's writer (see [CoreProtect](../integrations/coreprotect.md)); allow about four minutes.

   ```sh
   sudo -n -u amp ionice -c3 python3 -I - <Minecraft directory> 2026-09-19 2026-12-27 < backend/src/wrapped/export.py > export.json
   ```

   The second date is the last day to count. Statistics, denars, lore and nations are totals with no dates, so for an exact end run it on a copy of those files from the backup taken the next morning, with `plugins/CoreProtect` linked to the live one.

2. **Build** on the site host, from `backend/`. It joins the export with the map chronicle's daily `nation` snapshots and writes `output/<map>/wrapped/<edition>/`.

   ```sh
   python -m src.wrapped.build --export export.json --edition season-5-first-100-days \
     --title "The First 100 Days" --opened 2026-09-19 --through 2026-12-27 --faces <folder> --money-from 2026-10-14
   ```

   `--exclude FILE` leaves out player UUIDs, one to a line, such as alts. Banned players are always left out. Neither takes a place in anybody's ranking.

3. **Release** it. An edition starts unreleased, and only website staff can open it. A rebuild keeps this state.

   ```sh
   python -m src.wrapped.store release season-5-first-100-days
   python -m src.wrapped.store withdraw season-5-first-100-days
   ```

## Supporters

Players who held a supporter rank during the season get one more chapter or two, and a card in their rank's colours. Their part is saved beside the pages, in `supporters/<uuid>.json`, so it can be added or changed without building the edition again.

1. **Count the boosts** on the game host. `boosts.py` works out what each `/tfmc booster` gave everybody, from the server's logs and CoreProtect. It makes thousands of short reads, so allow 15 to 45 minutes.

   ```sh
   sudo -n -u amp ionice -c3 python3 -I - <Minecraft directory> 2026-09-19 2026-12-27 < backend/src/wrapped/boosts.py > boosts.json
   ```

2. **Draft the list**, then check it by hand. Our records begin on 3 October 2026 and miss ranks given by command, and staff can give boosts without being supporters. `build` reads the columns `player` (a name) or `uuid`, and `rank`. For a paying member whose Minecraft account is not linked, add their Patreon user ID in a `patreon` column, so their card still knows whether they pay.

   ```sh
   python -m src.wrapped.supporters draft --edition season-5-first-100-days --boosts boosts.json > supporters.csv
   ```

3. **Build** their pages. This reads their skins and drinks from the site's database and files.

   ```sh
   python -m src.wrapped.supporters build --edition season-5-first-100-days --list supporters.csv --boosts boosts.json
   ```

| Chapter | Shown to |
|---------|----------|
| What they added to the game | Supporters whose skins or drinks went live that season |
| What their boosts gave everyone | Supporters who gave a boost: Ascended and Legacy only |
| One of so many supporters | Everyone else on the list |

The card follows the rank a player holds in game at that moment: its blocks, its colour and "Ascended supporter". Once it has ended they are a former supporter. They keep their chapters, told in the past, and get the same gold card as everyone else with "Former Ascended supporter" on it, for the best rank they held that season. Extra XP is an estimate, shown to two figures: MMOCore keeps no record of XP as it is earned, so it is the blocks broken while the boost ran, at the XP each gives. Boosts queue up rather than multiply, and a restart ends them. Smelting, fishing and animals are left out.

A shared page shows the rank and the boosts. It shows none of the things the player made, except one if they choose it, without its name: whoever knows an item from the game also knows the character who carries it.

## Maintenance

Both pages start down, on every site, and stay down until an admin shows them. Until then `/wrapped` works for website staff only, everyone else gets a maintenance message, and shared links work for nobody. The homepage has a button to `/wrapped` while the server's page is released and shown, and it follows the switch within a minute or two. Nothing else links there.

The server's page and the players' pages go down separately. Admins (`manage_wrapped`) press **Maintenance** on `/wrapped`; each change is in `admin_audit` as `wrapped.maintenance`. Staff can still open a page that is down, at `/wrapped`. From the host: `python -m src.wrapped.store maintenance server|players on|off`.

## What the numbers mean

| Number | Source | Note |
|--------|--------|------|
| Hours | CoreProtect | Position pings began on 2 October 2026. From then, time without moving for five minutes is left out. Before that, logins and logouts stand in, idle time included. |
| Places | CoreProtect pings | Minutes per 128-block square. The server's map leaves out squares fewer than five players visited. |
| Blocks, deaths, distance | Vanilla statistics | Flying is left out of distances. |
| Lines, crafting | `TFMCCore/stats.db` | Counts only. |
| Denars | `DenarEconomy/ledger.db` | The ledger began on 14 October 2026. Casino play is booked to guilds, so it is not shown per player. |
| Voyages | VehicleFramework logs | Times a player took a captain's seat. Matched by name, so a player who renamed loses their earlier ones. |
| Secrets | Codex | Achievements are left out. |
| Characters met | RPCharacters | Different characters spoken with, over all of a player's own. |
| Boosts | Server logs, CoreProtect | See [Supporters](#supporters). |
| Alloys | AdvancedCrafting | The server page skips rude names (`_RUDE` in `build.py`). |

Rankings cover players with an hour or more. `store.SHARED` lists what a shared page may show: it leaves out the map, hours, denars, secrets, characters and nations, which together could say who a character is.

## API

| Route | Auth | Purpose |
|-------|------|---------|
| `GET /wrapped` | public once released and shown | Edition, server page, maintenance state |
| `GET /wrapped/map` | public once released and shown | Province grid, nations and daily changes |
| `GET /wrapped/me` | Discord session with a linked Minecraft account | The player's own page (`401`, `409 not_linked`, `404 no_page`) |
| `POST`, `DELETE /wrapped/me/share` | same, site origin | Make or remove the public link. `POST {item}` also picks the one thing it shows |
| `GET /wrapped/shared/{token}` | the link | The public part of a page |
| `PUT /wrapped/maintenance` | `manage_wrapped`, site origin | `{page: "server" \| "players", on}` |

`WRAPPED_PREVIEW=1` opens every page without signing in, for a private test site. Production refuses to start with it.

## Pages

`stage/engine.ts` runs the chapters in three.js, `stage/sets.ts` builds one voxel scene for each, and `chapters.tsx` holds the words. A chapter is left out when there is nothing to say. Every page has the homepage's background, two colours of its own (green and gold), four sizes of type and a still interface, and each scene should be understood without its words: things side by side, bigger for more, with the label under them. Models and items are the game's own. One stage (`useStage.ts`) serves the front page and the journey, builds the next chapters ahead of time, and stops drawing once a scene has built itself. A scene moves only while it opens (`play` in its `StageSet`, `motion.ts`): the words and the Next button never wait for it, and visitors who ask for reduced motion see it finished. Many players read English as a second language, so titles and lines use plain words.

`faces.py` puts every player's skin face in one picture. A page points into it by number, each player is in it once, and a player who talked to fewer than ten others gets no faces, so nobody can work out who is behind a character. A player's own page also lists their characters by name (`cast`), which says that one player is behind them all: `store.public` keeps it, and everything else about a character, off shared pages. `stage/glyphs.ts` is TFMC Block, capitals drawn on the grid of the logo.

Blocks are drawn from Minecraft's own models and textures. `frontend/scripts/build-wrapped-blocks.py` packs them into `public/wrapped/blocks.json` and `blocks.png` from the `assets/minecraft` folder of a client jar; run it again when the server moves to a new version. It needs Pillow, so use the backend's Python. Beds have no model there, and a player head or note block could be any TFMC item, so the scene shows the next block instead of those.
