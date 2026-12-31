# Gameplay guide authoring

Everything under `/wiki` is a public player manual. Write for someone joining the server for the first time. Explain the goal, the first action, the normal loop, costs, cooldowns, and consequences in plain language. Keep useful reference tables and link the next related activity.

## Content rules

- Use only facts supported by the research dossiers in [`docs/wiki-research`](../../../docs/wiki-research/) or another approved read-only source.
- Describe player actions. Leave plugin names, configuration details, database details, permission nodes, deployment notes, audit findings, and developer jargon in the research dossiers.
- Do not publish staff or administration commands, bug reports, draft notices, uncertainty reports, or unavailable workflows.
- Include every ordinary player command supported by the evidence. Omit commands that require an operator or an unconfirmed external grant.
- Keep real gameplay cautions, costs, command and activity cooldowns, item consumption, death effects, and irreversible choices.
- Keep balance numbers off the wiki: the damage, healing, mana costs, cooldowns, durations, health thresholds and radii of spells, skills and passives, attribute amounts, and the combat stats of weapons, armour, guns, ammunition and vehicles. Any balance pass would make the page wrong, so describe the effect in words. Prices, costs, timings and limits may stay. The one exception is the injury and prosthetic tables on Injury & Death, which show their exact attribute penalties.
- Do not use em dash characters or em dash HTML or JavaScript escapes. Use a comma, colon, parentheses, or a full stop. Use `N/A` or `None` for an empty table value.
- `WikiPage` displays an `Updated` date. Use the optional `lastModified` prop for a page-specific revision; otherwise the maintained `WIKI_LAST_MODIFIED` date is used.
- Cards and callouts use a uniform neutral border. Do not add a coloured left border.
- Use `SeeAlso` only with registered, existing player pages.

## Add a section

Create one module under `app/wiki/data`, export a `WikiSection`, add it exactly once to `data/registry.ts`, and export its data module from `data/index.ts`. Registration supplies the sidebar, overview, recipes, and command index.

```ts
import type { WikiSection } from "./types";

export const beekeepingSection: WikiSection = {
  nav: {
    href: "/wiki/beekeeping",
    label: "Beekeeping",
    category: "gathering",
    blurb: "Raise bees and turn honeycomb into useful materials.",
  },
};
```

Create `app/wiki/beekeeping/page.tsx` with the shared authoring kit:

```tsx
import { Callout, DataTable, SeeAlso, StatGrid, WikiPage, WikiSectionHeading } from "@/app/components/wiki";

export default function BeekeepingPage() {
  return (
    <WikiPage title="Beekeeping" intro="Raise bees and collect honey." lastModified="2026-09-11">
      <WikiSectionHeading id="start" intro="What you need before your first hive.">Getting started</WikiSectionHeading>
      {/* Concrete steps and reference data */}
      <SeeAlso hrefs={["/wiki/materials"]} />
    </WikiPage>
  );
}
```

Use the public barrel at `@/app/components/wiki` for `Callout`, `CommandTable`, `DataTable`, `ItemChip`, `SeeAlso`, `StatGrid`, `WikiPage`, and `WikiSectionHeading`. Import the client-only 3D viewers and instrument keyboard directly from their files.

Always show supporter ranks (Noble, Gilded, Ascended and Legacy) in their own colours. Write `<RankName rank="Noble" />` in page text and `<RankText text={...} />` for a plain string. `CommandTable`, `WikiItemText` and recipe cards already do it.

## Move a section to another page

Links to `/wiki/page#section` are saved in chats, in game and in search engines, and a redirect in `next.config.ts` never sees the part after `#`. When a section moves, add its old and new address to `app/wiki/data/moved-sections.ts`. `WikiMovedSections` then forwards visitors in the browser. Leave no empty heading behind, keep the ids of the sections that stay, and change every link to the new address. `app/wiki/wikiAnchors.test.tsx` fails when a link or a moved section points to an id that no page renders. Use `next.config.ts` when a whole page goes away.

## Commands

Store command rows in the section data and pass the same rows to `CommandTable`. The command index derives its rows from the registry. `CommandTable` displays only rows whose `access` is omitted or is `player`; permission-gated rows remain internal data and never render.

```ts
export const beekeepingCommands: WikiCommandSet = {
  system: "Beekeeping",
  href: "/wiki/beekeeping",
  commands: [
    {
      command: "/hives",
      description: "Lists your hives.",
    },
  ],
};
```

Set the `WikiCommandSet.commands` array to `[]` when the feature has no player command and interaction happens through blocks, items, or menus. Never invent a command.

## Recipes and assets

Recipes registered on a section join `allRecipes`, which supplies station pages and material usage lists. Use the helpers from `@/app/wiki/data`:

| Helper | Result | Use |
|---|---|---|
| `T("materials/coke.png")` | `/wiki/textures/materials/coke.png` | Wiki textures |
| `V("diamond.png")` | `/wiki/textures/vanilla/diamond.png` | Vanilla textures |
| `M("alchemy-station.json")` | `/wiki/models/alchemy-station.json` | Wiki models |
| `empty` | Empty crafting slot | Crafting grids |
| `slugify(name)` | URL-safe slug | Detail links |

Place referenced assets under `frontend/public/wiki`. Ingredient and station links depend on exact names, so reuse the registered names.

Source artwork that the site does not serve stays outside `public/`. The ammunition sprite source is `frontend/assets/wiki/ammo_sheet.png`; the wiki serves the cut 16×16 icons from `frontend/public/wiki/textures/ammunition/`. The grindstone station page renders `models/vanilla/grindstone.json` with the vanilla `grindstone_*` textures under `textures/vanilla/`. The `models/stations/grindstone.json` model and `textures/stations/grindstone/` textures are kept in the repository but are not referenced by the wiki data.

## Refresh the reward guides

The guide may publish the effective chance of established public rewards from Mining, Woodcutting, Farming, Fishing, Gathering, the Arcane Trace Detector, Resource Nodes, Trial Room keys, Animal Husbandry and Recycling. Give new content at least two weeks of discovery and confirm it is public and obtainable in the current Act before adding it. Trial Room chests list what they can hold without odds, because those depend on the key. All other secrecy rules still apply: no ruins or other secret spots, no artifact sources except the Artifact Mine (by rarity only), no spawn rates, no anti-abuse details. Keep private inputs, internal weights and unapproved entries out of the repository, fixtures, logs and client data.

`app/wiki/data/rewards.ts` puts every activity in one shape. `RewardGuide` is the picker on each activity page and `RewardSearch` is the Drops & Rewards page. Both keep groups and items in a fixed order, so switching equipment only changes the numbers. State what one chance is for (`per`), because a bite, a block and a cache take very different amounts of time. Never turn chances into hourly rates.

Show a reward the way the player gets it. An Arcane Cache is one size with fixed items and one of its real sets on top, with exact amounts (`CacheRewards`), a Gathering harvest is one kind of spot (`split` on the place), and a node cycle is a number of items with one chance each (`items`, `fastest` and `slowest` on the place), and an animal gives a few random entries of a list (`bundles` on the place). Never merge outcomes that can't happen together into one line. Items that share one chance can be one row with `covers`, which the search still finds by name. Amounts become ranges only through `amountText`, which names the step and any gap.

Never publish chances that let a reader work out an entry you left out: check what the rest of its pool adds up to, in the page, the JSON, tests and PR text. Leave out a row whose chance can't be shown, and don't hint at it. Only Trial Room chest loot has no `chance` and shows as **Varies**. Where something is missing on purpose, only the server owner decides to add it.

### Every activity except Fishing

`data/generated/rewards.json` is built by a private script that the server owner keeps outside this repository with its approved item list. It stops when an item is not on that list or when a rule it depends on changed on Main. Take a private snapshot of Main's configs as described below, check the loaded plugin versions and drop logic, then run it with the verification date, first with `--check` to see drift. Format the result and run `npm test -- app/wiki`. Refresh after any change to block or crop drops, denar drops, Gathering, the detector, node production, Trial Rooms, husbandry or recycling.

### Fishing

After a Main balance change, confirm the loaded versions and review the current Act, station recipes, profession perks, game conditions, equipment, commands and Cooking conversions. Check the loaded plugin logic for group division, amount ranges and any modifiers. A bite precedes a game. Winning affects what players keep. Do not infer a player's win rate. Check the gear cards and Act label separately.

1. Outside the checkout, take a private read-only snapshot of Main's plugins directory containing CustomFishing's config.yml, loot-conditions.yml, game-conditions.yml and contents, Cooking/custom-fishing.yml and MMOItems/item/{currency,loot,materials,music}.yml. Keep the directory layout. Never place the snapshot under the web root.
2. In `frontend/scripts/fishing/public.yml`, review the approved item names and biomes. Check the eligible rods in `generate.py`. Never derive the approved list automatically. Keep the three Main list headings in order. The first group appears as Local finds for inland biome drops. These labels affect display order only. The generator splits group totals equally, counts all eligible outcomes in the denominator, then combines published amounts of the same item. Stop and adapt it if conditions, award semantics or chance modifiers change.
3. From `frontend/`, using Python 3.11+ with PyYAML, run the following with the private snapshot path and verification date. Use the existing date with `--check` alone to detect drift before refreshing.

```sh
python -I -X utf8 scripts/fishing/generate.py "$PLUGINS" --verified "$DATE"
npm run format -- --write app/wiki/data/generated/fishing.json
python -I -X utf8 scripts/fishing/generate.py "$PLUGINS" --verified "$DATE" --check
python -I -X utf8 scripts/fishing/test_generate.py
npm test -- app/wiki
```

Compare the diff with Main for each rod and biome. Check amounts, game markers and links, then run the checks below. Update the public regression expectations only after confirming the change.

## Refresh the perk list

`app/wiki/data/generated/perks.json` feeds the list on Professions & Perks and every perk table and link on other pages. Costs, names and what each perk needs come from Main's configs. What a perk does is reviewed text in `frontend/scripts/perks/public.yml`. On other pages, write a perk as `<PerkLink name="..." />` and a table as `<PerkTable names={[...]} />` instead of repeating its cost or effect.

The generator stops when a perk is new, gone, checked by nothing on Main, or checked by other configs than `read_by` records. Find out what the perk really unlocks in the plugin that reads it before changing the text. A perk whose effect is not confirmed stays off the page, and so does anything the script prints as "Not published" until the server owner approves it.

Take a private read-only snapshot of Main's plugins directory, outside the checkout, with the same layout. It needs `RPCharacters/professions.yml`, the `RPCharacters/professions` folder and every path in `READERS` in `generate.py`. From `frontend/`, use the existing date with `--check` alone to see drift, then:

```sh
python -I -X utf8 scripts/perks/generate.py "$PLUGINS" --verified "$DATE"
npm run format -- --write app/wiki/data/generated/perks.json
python -I -X utf8 scripts/perks/generate.py "$PLUGINS" --verified "$DATE" --check
python -I -X utf8 scripts/perks/test_generate.py
npm test -- app/wiki
```

The first picks and the notes on removing perks are written by hand in `app/wiki/professions/page.tsx`. Check them too when a cost or a line changes, or after an RPCharacters update.

## Validation

From `frontend/`, run `npm run lint`, `npm run format:check`, `npm test` and `npx tsc --noEmit --pretty false`, then the guarded production build with `PS_PRODUCTION=1 NEXT_PUBLIC_API_URL=http://127.0.0.1:8000 npm run build`. Check every `SeeAlso` target, every top-level wiki route, dynamic detail routes, referenced assets, visible command filtering, and a rendered-output scan for prohibited player-facing copy. Verify the desktop sidebar has its own bounded vertical scroll and that smaller layouts retain normal page flow.
