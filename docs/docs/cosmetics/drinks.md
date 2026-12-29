# Drink Builder (BreweryX)

End-to-end design for donator **custom BreweryX recipes**: token → website brew form → Discord review → DrinkBuilder writes ItemsAdder `tfmc_drinks` (optional texture) + merges `recipes.yml`.

**Status:** Code **shipped**. Operator staging smoke in [STAGING.md](../../STAGING.md).

**Repos:** `drinkbuilder/` · `tfmcweb/` · `TFMCWeb/` · `tfmc_bot/` · ItemsAdder `tfmc_drinks` · BreweryX

**Related:** [cosmetics/skins.md](skins.md) · [identity/tfmcweb.md](../identity/tfmcweb.md) · [flows/journeys.md](../flows/journeys.md)

## Goals

- Curated ingredient allowlist in DrinkBuilder synced to the site.
- Optional custom potion PNG → IA `tfmc_drinks` with forced CMD; BreweryX `customModelData` matches.
- Texture **reuse** across drinks (refcount); staff delete without orphaning shared skins.
- **Shared cooldown** skin↔drink owned by **TFMCWeb**, started by a submission.

## Locked product rules

| Rule | Choice |
|------|--------|
| Start | **New drink** on `/profile?tab=drinks` (`POST /profile/drinks/start`), or `/token create drink` → scope `drink`, redeemed under the Drinks tab's Use a code or at [Profile sign-in](skins.md#signing-in-with-a-skin-or-drink-code). Same rules as skins: [Profile wardrobe](skins.md#profile-wardrobe) |
| Shared cooldown | Skin + drink share one clock, started when one is submitted and given back if staff deny it; cooldown days come from TFMCWeb config, synced as `skin_token_cooldown_days` |
| Noble | Can mint drink; **color-only** (no custom texture upload/reuse) |
| Gilded+ | Can upload texture **or** reuse an existing owned drink texture |
| Ingredients | Allowlist in DrinkBuilder `ingredients.yml`; sync catalog to PS/web |
| Texture base | Vanilla **potion** + CMD - never paper |
| IA namespace | **`tfmc_drinks`** |
| Color xor texture | Color-only **or** custom texture, not both |
| Review | One Discord submission = recipe + optional texture / color sheet |
| Delete | `/drinkbuilder drink delete <id>`; remove recipe; free IA texture only if refcount = 0 |

## Rank ladder (mint + texture)

| Rank | Shared cooldown | Mint drink | Custom texture |
|------|-----------------|------------|----------------|
| defaults | disallowed | no | no |
| Noble | 28 days | yes | no (color only) |
| Gilded | 21 days | yes | yes |
| Ascended | 14 days | yes | yes |
| Legacy | 7 days | yes | yes |

## High-level flow

```mermaid
sequenceDiagram
  participant P as Player
  participant TW as TFMCWeb
  participant PS as TFMCWeb
  participant Web as DrinksUI
  participant Bot as drinksreview
  participant DB as DrinkBuilder
  participant BX as BreweryX

  P->>TW: /token create drink
  TW->>PS: POST /skins/codes scope=drink
  P->>Web: redeem + brew form
  Web->>PS: submit recipe
  Bot->>PS: approve
  DB->>IA: write tfmc_drinks CMD
  DB->>BX: merge recipes.yml and reload
```

## Data (TFMCWeb)

- `drink_submissions` - recipe JSON, status, player UUID, optional texture
- `drink_edits` - players' edits to their live drinks: recipe before and after, status, deny reason, times.
  Kept as usage history, so rows outlive the drink ([Editing a live drink](#editing-a-live-drink))
- `drink_textures` - owner UUID, `custom_model_data` (DrinkBuilder's route and payload call it `cmd`), IA id, refcount, png path
- `drink_catalog` - ingredients allowlist + category labels + effects blacklist
- `drink_notifications` - staff/bot outbox

**API (`/drinks`):** redeem · submit · edit · catalog · staff pending/approve/deny · plugin catalog. Drink entitlements (`allow_drink_texture`, `allow_drink_message`, name colours) come from TFMCWeb via `PUT /characters/plugin/rpc-player-meta` and are stored in `web_entitlements`.

## Editing a live drink

The owner of a live (`applied`) drink can edit it from its page in Profile: `POST /drinks/submissions/{id}/edit`
with a Profile session (a drink code can't) and `{"recipe": {...}}`. Fields left out keep their value. Code:
[`drink_edits.py`](../../../backend/src/skins/drink_edits.py).

| Rule | Choice |
|------|--------|
| Editable | Ingredients, cooking, distilling, wood, age, difficulty, alcohol, effects, bottle colour, lore, drink message and title, glint |
| Locked | Name, quality names and their colours (BreweryX finds a bottle's recipe by its full coloured name, so a rename breaks brewed bottles), the texture, and switching between colour and texture |
| Checks | The same as for a new drink. What a lapsed rank no longer allows may stay or be taken off, not changed or added. An edit that changes nothing is refused |
| Limits | Staff review every edit, one waiting edit per drink, 3 days between approved edits of a drink. Denied edits don't count. No token is used and the shared cooldown isn't touched |

- The live drink stays as it is during review. Its row is **never** set back to `pending`: denying a pending drink deletes it.
- A waiting edit can't be cancelled or replaced, as an old Discord review button would then approve something staff never saw.
- `/drinks/staff/pending` lists the edit under the drink's own id with "(edit)" after its name, and the `submitted`
  notification makes the `drinksreview` cog post that id again. The usual approve and deny calls decide it.
- The review sheet shows the edited colour, every changed value as old -> new, and how often edits are used: this
  drink's approved and denied edits in total and in the last 30 days, and the player's edits of any drink in the last
  30 days. These are counts only; nothing is blocked by them.
- Approving writes the new recipe, sets `approved` and clears `applied_at`, so DrinkBuilder lists the drink again,
  overwrites the recipe under the same key, reloads BreweryX and acks it. A texture keeps its model number.
- Denying ends only the edit. Revoking the drink closes its waiting edit and keeps the history.
- Finished bottles use the new effects and strength (sealed ones keep their alcohol). Brews still ageing or
  distilling are judged by the new recipe and can be ruined. The form says so.

An overview of who edits most:

```sql
SELECT player_uuid, COUNT(*), COUNT(*) FILTER (WHERE status = 'denied') AS denied
FROM drink_edits WHERE created_at > now() - interval '30 days' GROUP BY 1 ORDER BY 2 DESC;
```

## Plugin surface (DrinkBuilder)

| Command | Role |
|---------|------|
| `/drinkbuilder reload` | Reload config + re-push catalog + assets |
| `/drinkbuilder catalog sync` | Push ingredients + categories + blacklist to PS |
| `/drinkbuilder pack pull [force]` | Pull approved → IA + Brewery merge + ack |
| `/drinkbuilder drink delete <id>` | Remove recipe; free CMD iff refcount 0 |

## Website

- Profile Drinks tab: cards with the potion in the drink's colour, or the drink's own texture from `GET /drinks/submissions/{id}/texture` (owner only; the upload, else the shared `drink_textures` file it reuses), review state and New drink
- Brew editor at `/profile?tab=drinks&drink=new` and the drink's page at `&drink=<id>`, inside the Drinks tab; `/drinks` redirects to the tab for the in-game code message
- A drink's page shows the potion beside its name, alcohol and difficulty, review state, the in-game tooltip with lore, then ingredients (catalogue names), brewing steps (cook, distil, age and barrel), effects, colour and dates ([`DrinkShowcase.tsx`](../../../frontend/app/components/profile/DrinkShowcase.tsx))
- A live drink's page has Edit drink for its owner, or the waiting edit, the last denial's reason, or when the next edit may come. The editor is the brew form with the drink's values and locked names
- Session key `tfmc_drinks_session`; gate texture UI on `allow_drink_texture`
- Recipe fields: name, ingredients, cooking/distill, lore, effects, message/title, glint, color **xor** PNG/reuse
- `alcohol` is a whole number from -100 to 100. Below 0 the drink sobers the drinker (BreweryX drains that much
  drunkenness, scaled by the brew's quality; it never banks any for a sober player), and the drink's page says
  "Sobers by N". Every other number is 0 or more
- PNG: 16×16 potion icon

## Discord

`drinksreview` cog polls `/drinks/staff/pending`, posts recipe embed + review sheet, Approve/Deny; player DMs via drink notifications outbox. See [integrations/discord-bot.md](../integrations/discord-bot.md).

## Out of scope

- Migrating every hand-authored Brewery recipe to IA fruit tokens
- Player-authored servercommands
- ArmourShop writing drinks
