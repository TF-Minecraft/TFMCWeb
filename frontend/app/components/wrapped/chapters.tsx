import type { ReactNode } from "react";

import {
  addDays,
  clock,
  distanceLine,
  duration,
  localHours,
  longDay,
  measure,
  num,
  peakHour,
  placeText,
  plural,
  quietHours,
  roughly,
} from "@/lib/wrapped/format";
import { RankLetters } from "@/app/components/wiki/RankName";
import { rankLetters, rankNow, RANKS } from "@/lib/wrapped/ranks";
import { getFaces } from "@/lib/wrapped/api";
import { byClass, className, knownClass } from "@/lib/wrapped/classes";
import { emblem } from "@/lib/wrapped/emblem";
import type {
  Alloy,
  Character,
  Edition,
  Made,
  PlayerPage,
  PublicPage,
  ServerPage,
  Supporter,
  WorldMap,
} from "@/lib/wrapped/types";
import { posterTitle } from "./poster";
import type { Chapter } from "./stage/engine";
import type { Line } from "./stage/kit";
import type * as Sets from "./stage/sets";

/** A chapter with the words that go beside it, a line for each fact. */
export type Page = Chapter & { words: ReactNode[]; ending?: boolean };

export type SetsModule = typeof Sets;

const word = (amount: number, one: string, many = `${one}s`) => (Math.round(amount) === 1 ? one : many).toUpperCase();
/** Words that lead up to a line in gold, and what follows it. */
const says = (lead: string, gold: string, after?: string): Line[] => [
  { text: lead },
  { text: gold, gold: true },
  ...(after ? [{ text: after }] : []),
];
const kept = (pages: (Page | false | null | undefined | 0)[]) => pages.filter((page): page is Page => !!page);

/** Who did the killing, from a death's point of view. */
export function killer(label: string): string {
  if (label === "Player") return "other players";
  const name = label.toLowerCase();
  if (/(fish|sheep|cod|salmon|squid)$/.test(name)) return name;
  if (name.endsWith("man")) return name.replace(/man$/, "men");
  if (name.endsWith("wolf")) return name.replace(/wolf$/, "wolves");
  return name.endsWith("x") ? `${name}es` : `${name}s`;
}

/** Hours played in each whole week, under the months they fall in. */
function byWeek(sets: SetsModule, minutes: number[], edition: Edition) {
  const hours = Array.from({ length: Math.floor(minutes.length / 7) }, (_, week) =>
    Math.round(minutes.slice(week * 7, week * 7 + 7).reduce((sum, n) => sum + n, 0) / 60),
  );
  const month = (week: number) =>
    longDay(addDays(edition.opened, week * 7))
      .split(" ")[1]
      .slice(0, 3);
  const months = hours.flatMap((_, week) =>
    !week || month(week) !== month(week - 1) ? [{ at: week, text: month(week) }] : [],
  );
  return sets.bars(hours, months, plural(Math.max(...hours), "hour"));
}

const byHour = (sets: SetsModule, hours: number[]) =>
  sets.bars(
    hours,
    [0, 6, 12, 18, 23].map((hour) => ({ at: hour, text: clock(hour) })),
    clock(peakHour(hours)),
  );

/** Real faces, or a book where there are too few to show without giving anyone away. */
async function withFaces(sets: SetsModule, places: number[], room: Sets.Room) {
  const sheet = places.length ? await getFaces() : null;
  return sheet ? sets.crowd(sheet, places, room) : sets.trophy("/wiki/textures/vanilla/writable_book.png");
}

const article = (noun: string) => (/^[aeiou]/i.test(noun) ? "An" : "A");
/** "Greedy, shy and flexible." */
const traitLine = (traits: string[]) =>
  `${traits
    .map((trait, i) => (i ? trait.toLowerCase() : trait))
    .join(", ")
    .replace(/, ([^,]*)$/, " and $1")}.`;
/** How it ended for a character who died. */
const fate = ({ created, died }: Character) =>
  created && died
    ? `lived ${plural(Math.round((Date.parse(died) - Date.parse(created)) / 86_400_000), "day")}`
    : "died";

type PlayerOptions = {
  sets: SetsModule;
  edition: Edition;
  page: PlayerPage;
  map: WorldMap | null;
  /** Minutes the viewer's clock is ahead of UTC. */
  offsetMinutes: number;
};

/**
 * One player's season. A chapter is left out when there is nothing to say,
 * and a shared page has no private ones: see store.py's SHARED.
 */
export function playerPages({ sets, edition, page, map, offsetMinutes }: PlayerOptions): Page[] {
  const {
    time,
    travel,
    mined,
    fights,
    talk,
    ranks,
    shelf,
    typical,
    voyages,
    arrived,
    people,
    lore,
    money,
    alloys,
    cells,
  } = page;
  const own = page.uuid !== undefined;
  const You = own ? "You" : page.name;
  const WHO = own ? "YOU" : "THEY";
  const rank = (board: keyof typeof ranks) => {
    const text = placeText(ranks[board]);
    return text && <strong>{text}</strong>;
  };
  const hours = page.hours?.some(Boolean) ? localHours(page.hours, offsetMinutes) : null;
  const peak = hours ? peakHour(hours) : 0;
  const quiet = hours && quietHours(hours);
  const nation = [...(page.nations ?? [])].sort((a, b) => b.size - a.size)[0];
  const far = travel.foot + travel.horse + travel.water + travel.climb;
  const signature = shelf[0];
  // One made and left again within minutes was never really played.
  const actors = (page.cast ?? []).filter((one) => one.minutes >= 30 && knownClass(one.class));
  const lead = actors[0];
  return kept([
    arrived && {
      id: "arrived",
      title: says("YOU ARRIVED ON", `DAY ${dayIndex(edition, arrived.day) + 1}`),
      words: [
        `${longDay(arrived.day)}.`,
        arrived.before ? (
          <>
            <strong>{plural(arrived.before, "player")}</strong> came after you.
          </>
        ) : (
          "You were the last of us."
        ),
      ],
      build: () => sets.firstBlock(),
    },
    page.calendar && {
      id: "time",
      title: says("YOU SPENT", num(time.active / 60), "HOURS IN VARDERA"),
      words: [rank("active"), "Each bar is one week."],
      build: () => byWeek(sets, page.calendar ?? [], edition),
    },
    !page.calendar && {
      id: "time",
      title: says("THEY SPENT", num(time.active / 60), "HOURS IN VARDERA"),
      words: [rank("active"), `${page.name} was here on ${plural(time.days, "day")} of the season.`],
      build: () => sets.firstBlock(),
    },
    hours && {
      id: "clock",
      title: says("YOU PLAY MOST AT", clock(peak)),
      words: [
        "Each bar is one hour of the day, in your timezone.",
        quiet && `From ${clock(quiet.from)} to ${clock(quiet.to % 24)}, you are almost never online.`,
        time.longest !== undefined && `Your longest stay: ${duration(time.longest)}.`,
      ],
      build: () => byHour(sets, hours),
    },
    lead && {
      id: "cast",
      title:
        actors.length > 1
          ? says("YOU PLAYED", num(actors.length), "CHARACTERS")
          : says("YOU PLAYED AS", className(lead.class).toUpperCase()),
      words: [
        <>
          <strong>{lead.name}</strong>
          {actors.length > 1 && " was the one you played most."}
        </>,
        `${article(lead.race)} ${lead.race} ${className(lead.class)}${lead.died ? ` who ${fate(lead)}` : ""}.`,
        lead.traits.length > 0 && traitLine(lead.traits),
        lead.met > 0 &&
          `Talked to ${plural(lead.met, "character")} in ${plural(Math.round(lead.minutes / 60), "hour")}.`,
      ],
      build: (room) =>
        sets.armoury(
          actors.slice(0, 8).map((one) => ({
            class: one.class,
            dead: one.dead,
            size: actors.length === 1 ? 14 : 6 + 6 * Math.sqrt(one.minutes / lead.minutes),
            label: `${one.name}, ${one.dead ? fate(one) : plural(Math.round(one.minutes / 60), "hour")}`,
          })),
          room,
          2,
        ),
    },
    people &&
      people.met > 0 && {
        id: "people",
        title: says("YOU MET", num(people.met), word(people.met, "character")),
        words: [
          rank("met"),
          people.faces.length > 0 && "Here are some of the players you talked to.",
          page.pets?.[0] && `${page.pets[0].name} the ${page.pets[0].type} came along.`,
        ],
        build: (room) => withFaces(sets, people.faces, room),
      },
    talk.rp > 0 && {
      id: "talk",
      title: says(`${WHO} SAID`, num(talk.rp), `${word(talk.rp, "line")} IN CHARACTER`),
      words: [rank("speech"), typical.speech !== undefined && `A typical player: ${num(typical.speech)}.`],
      build: (room) => sets.speech(talk, room),
    },
    voyages.total > 0 && {
      id: "fleet",
      title: says(`${WHO} DROVE VEHICLES`, num(voyages.total), word(voyages.total, "time")),
      words: [rank("voyages"), `${You} mostly used the ${voyages.top[0].label}.`],
      build: (room) => sets.fleet(voyages.top, room),
    },
    far >= 1 && {
      id: "road",
      title: says(`${WHO} TRAVELLED`, num(far), "KM WITHOUT AN ENGINE"),
      words: [rank("travelled"), distanceLine(far)],
      build: (room) => sets.journeys(travel, room),
    },
    map &&
      cells &&
      cells.length > 0 && {
        id: "places",
        title: says("YOU VISITED", num(cells.length), `${word(cells.length, "part")} OF THE MAP`),
        words: [
          "The land rises where you spent your time.",
          edition.places_from && `Counted since ${longDay(edition.places_from)}.`,
        ],
        build: (room) => sets.vardera(room, { cells: { list: cells, blocks: edition.cell } }),
      },
    mined.total > 0 && {
      id: "mined",
      title: says(`${WHO} BROKE`, num(mined.total), word(mined.total, "block")),
      words: [
        rank("mined"),
        own ? "These are the blocks you broke most." : `These are the blocks ${page.name} broke most.`,
        page.placed > 0 && `${You} placed ${num(page.placed)}.`,
      ],
      build: (room) => sets.blocks(mined.top, room),
    },
    alloys &&
      alloys.length > 0 && {
        id: "alloys",
        title: says("YOU MADE", num(alloys.length), word(alloys.length, "alloy")),
        words: ["Players chose these names."],
        build: (room) => sets.alloys([...alloys].reverse(), room),
      },
    money &&
      money.earned > 0 && {
        id: "money",
        title: says("YOU EARNED", num(money.earned), word(money.earned, "denar")),
        words: [
          rank("earned"),
          `A typical player earned ${num(typical.earned ?? 0)}.`,
          page.fish > 0 && `You also caught ${num(page.fish)} fish.`,
          edition.money_from && `Counted since ${longDay(edition.money_from)}.`,
        ],
        build: () => sets.treasury(money.earned),
      },
    lore &&
      lore.found > 0 && {
        id: "lore",
        title: says("YOU FOUND", num(lore.found), `OF ${num(lore.of)} SECRETS`),
        words: [
          rank("lore"),
          lore.rarest[0] &&
            (lore.rarest[0].by === 1
              ? "Nobody else has found your rarest."
              : `Only ${num(lore.rarest[0].by)} players know your rarest.`),
        ],
        build: (room) => sets.library(lore.found, lore.of, lore.rarest[0]?.name, room),
      },
    fights.deaths > 0 && {
      id: "deaths",
      title: says(`${WHO} DIED`, num(fights.deaths), word(fights.deaths, "time")),
      words: [
        fights.nemesis && (
          <>
            Your worst enemy: <strong>{killer(fights.nemesis.label)}</strong>.
          </>
        ),
        `${You} killed ${plural(fights.mobs, "creature")}.`,
      ],
      build: () =>
        sets.graves(
          fights.deaths,
          fights.nemesis?.count ?? 0,
          fights.nemesis ? `${killer(fights.nemesis.label)}, ${num(fights.nemesis.count)}` : undefined,
        ),
    },
    map &&
      nation && {
        id: "nation",
        title: says("YOUR NATION HELD", num(nation.peak), word(nation.peak, "province")),
        words: [
          <>
            You stood with <strong>{nation.name}</strong>.
          </>,
          `This was its height, on ${longDay(nation.peak_day)}.`,
        ],
        build: (room) => sets.vardera(room, { nations: { map, only: nation.id, until: nation.peak_day } }),
      },
    signature && {
      id: "signature",
      title: says(own ? "YOU ARE" : "THEY ARE", `#${signature.rank}`, `AT ${signature.title.toUpperCase()}`),
      words: [
        <>
          <strong>
            {measure(signature.value)} {signature.unit}
          </strong>
          , out of {num(signature.of)} players.
        </>,
        shelf[1] && `${You} also came #${shelf[1].rank} at ${shelf[1].title.toLowerCase()}.`,
      ],
      build: (room) => sets.awards(shelf, room),
    },
    ...(page.supporter ? supporterPages(sets, page.supporter, own) : []),
    {
      id: "finale",
      title: [
        { text: own ? "YOU ARE THE" : "THEY ARE THE" },
        ...page.archetype.title
          .toUpperCase()
          .replace(/^THE /, "")
          .split(" ")
          .map((text) => ({ text, gold: true, rank: rankNow(page) })),
      ],
      words: [
        page.archetype.line,
        page.supporter && own && (
          <>
            {page.supporter.current ? "Thank you for supporting TFMC," : "Thank you for supporting TFMC this season as"}{" "}
            <b>
              <span className="sr-only">{RANKS[page.supporter.rank].name}</span>
              <RankLetters
                rank={RANKS[page.supporter.rank].name}
                colours={rankLetters(RANKS[page.supporter.rank].name)}
              />
            </b>
            .
          </>
        ),
      ],
      ending: true,
      build: () => pose(sets, page),
    },
  ]);
}

/** What stands for the player at the end and on their poster, with one of their own things beside it if they chose one. */
function pose(sets: SetsModule, page: PublicPage & Pick<PlayerPage, "money">, item?: Made | null) {
  return sets.trophy(emblem(page.archetype.id), {
    vessel: page.archetype.id === "captain" ? page.voyages.top[0]?.id : undefined,
    denars: page.money?.earned,
    rank: rankNow(page),
    beside: item?.look,
  });
}

/** The poster's scene and title. */
export const posterChapter = (sets: SetsModule, page: PlayerPage, item: Made | null): Chapter => ({
  id: "poster",
  title: posterTitle(page),
  build: () => pose(sets, page, item),
});

/** What a supporter did for everybody else. Every supporter gets at least one of these. */
function supporterPages(
  sets: SetsModule,
  { rank, current, supporters, boosts, items }: Supporter,
  own: boolean,
): Page[] {
  const skins = items.filter(({ kind }) => kind === "skin").length;
  const drinks = items.length - skins;
  const all = Object.values(supporters).reduce((sum, count) => sum + count, 0);
  // A shared page has only the item its player chose, for the poster.
  const added = own && items.length > 0;
  return kept([
    added && {
      id: "added",
      title: says("YOU ADDED", num(items.length), `${word(items.length, "thing")} TO THE GAME`),
      words: [
        `${[skins && plural(skins, "skin"), drinks && plural(drinks, "drink")].filter(Boolean).join(" and ")}, made by you.`,
        items.length > 6 && "The newest come first.",
      ],
      build: (room) => sets.creations(items, room),
    },
    boosts &&
      boosts.xp > 0 && {
        id: "boosts",
        title: says(
          own ? "YOUR BOOSTS GAVE EVERYONE" : "THEIR BOOSTS GAVE EVERYONE",
          num(roughly(boosts.xp)),
          "EXTRA XP",
        ),
        words: [
          <>
            <strong>{plural(boosts.people, "other player")}</strong> earned more in {own ? "your" : "their"}{" "}
            {plural(boosts.boosts, "boost")}.
          </>,
          "About this much, from mining, wood and crops.",
          `Counted since ${longDay(boosts.from)}.`,
        ],
        build: () => sets.orbs(boosts.xp),
      },
    !added &&
      !boosts?.xp && {
        id: "supporter",
        title: says(`${own ? "YOU" : "THEY"} ${current ? "ARE" : "WERE"} ONE OF`, num(all), word(all, "supporter")),
        words: [
          `${own ? "Thank you. You" : "They"} ${current ? "help" : "helped"} keep TFMC running.`,
          "Each block is one supporter this season, in the colour of their rank.",
        ],
        build: (room) => sets.supporters(supporters, rank, room),
      },
  ]);
}

const dayIndex = (edition: Edition, day: string) =>
  Math.round((Date.parse(day) - Date.parse(edition.opened)) / 86_400_000);

const RACES: Record<string, string> = {
  human: "humans",
  elf: "elves",
  dryad: "dryads",
  oseni: "Oseni",
  dwarf: "dwarves",
  goblin: "goblins",
  orc: "orcs",
};

/** The season as the whole server lived it. Names no player. */
export function serverPages(
  sets: SetsModule,
  edition: Edition,
  server: ServerPage,
  map: WorldMap,
  offsetMinutes: number,
): Page[] {
  const { nations, fights, talk, travel, voyages, alloys, lore } = server;
  const far = travel.foot + travel.horse + travel.water + travel.climb;
  const families = byClass(server.classes);
  const hours = localHours(server.hours, offsetMinutes);
  const peak = peakHour(hours);
  const byPlayers = fights.killers[0]?.id === "player" ? fights.killers[0].count : 0;
  return kept([
    {
      id: "hours",
      title: says("TOGETHER WE SPENT", num(server.hours_online), "HOURS IN VARDERA"),
      words: [
        <>
          <strong>{num(server.players)} of us</strong>, in {edition.days} days.
        </>,
        "Each bar is one week.",
      ],
      build: () => byWeek(sets, server.calendar, edition),
    },
    {
      id: "nations",
      title: says("WE FOUNDED", num(nations.founded), "NATIONS"),
      words: [
        <>
          <strong>{num(nations.standing)}</strong> still exist.
        </>,
        nations.largest &&
          `The largest, ${nations.largest.name}, held ${num(nations.largest.peak)} provinces on ${longDay(nations.largest.peak_day)}.`,
      ],
      build: (room) => sets.vardera(room, { nations: { map } }),
    },
    {
      id: "characters",
      title: says("WE PLAYED", num(server.characters), "CHARACTERS"),
      words: [
        `${server.races
          .slice(0, 6)
          .map((race) => `${num(race.count)} ${RACES[race.id] ?? race.id}`)
          .join(", ")}.`,
        `${num(server.lost)} of them died forever.`,
      ],
      build: (room) =>
        withFaces(
          sets,
          Array.from({ length: server.faces }, (_, i) => i),
          room,
        ),
    },
    families.length > 0 && {
      id: "classes",
      title: says("OUR TOP CLASS IS", className(families[0].id).toUpperCase()),
      words: [
        "A path counts for its class: a Spellblade is a Warrior.",
        <>
          The most popular single choice is <strong>{className(server.classes[0].id)}</strong>.
        </>,
      ],
      build: (room) =>
        sets.armoury(
          families.map(({ id, count }) => ({
            class: id,
            size: 5 + 6 * (count / families[0].count),
            label: `${className(id)} ${num(count)}`,
          })),
          room,
          3,
        ),
    },
    {
      id: "talk",
      title: says("WE SAID", num(talk.rp), "LINES IN CHARACTER"),
      words: [
        <>
          That is one for every <strong>{plural(Math.round((server.hours_online * 60) / talk.rp), "minute")}</strong> of
          play.
        </>,
      ],
      build: (room) => sets.speech(talk, room),
    },
    {
      id: "clock",
      title: says("WE PLAY MOST AT", clock(peak)),
      words: ["Each bar is one hour of the day, in your timezone."],
      build: () => byHour(sets, hours),
    },
    voyages.total > 0 && {
      id: "fleet",
      title: says("WE DROVE VEHICLES", num(voyages.total), "TIMES"),
      words: [
        <>
          <strong>{num(voyages.captains)} of us</strong> drove one.
        </>,
        `${Math.round((voyages.top[0].count / voyages.total) * 100)}% of trips were in a ${voyages.top[0].label}.`,
      ],
      build: (room) => sets.fleet(voyages.top, room),
    },
    {
      id: "road",
      title: says("WE TRAVELLED", num(far), "KM WITHOUT AN ENGINE"),
      words: [distanceLine(far)],
      build: (room) => sets.journeys(travel, room),
    },
    {
      id: "places",
      title: says("WE LIVED ALL OVER", "VARDERA"),
      words: ["The land rises where we spent our time.", "Places fewer than five of us have visited are left out."],
      build: (room) => sets.vardera(room, { cells: { list: server.cells, blocks: edition.cell } }),
    },
    {
      id: "mined",
      title: says("WE BROKE", num(server.mined.total), "BLOCKS"),
      words: ["These are the blocks we broke most.", `We put ${num(server.placed)} back.`],
      build: (room) => sets.blocks(server.mined.top, room),
    },
    alloys.names.length > 0 && {
      id: "alloys",
      title: says("WE INVENTED", num(alloys.named), "ALLOYS"),
      words: [
        `It took ${num(alloys.tried)} tries.`,
        <>
          <strong>{num(alloys.scrap)}</strong> of them failed.
        </>,
      ],
      build: (room) => sets.alloys(mixed(alloys.names), room),
    },
    lore.entries > 0 && {
      id: "lore",
      title: says("NOBODY HAS FOUND", num(lore.hidden), `OF ${num(lore.entries)} SECRETS`),
      words: [
        <>
          Another <strong>{num(lore.rare)}</strong> are known to just one of us.
        </>,
      ],
      build: (room) => sets.library(lore.entries - lore.hidden, lore.entries, undefined, room),
    },
    {
      id: "deaths",
      title: says("WE DIED", num(fights.deaths), "TIMES"),
      words: [byPlayers > 0 && "No creature in Vardera killed as many of us as we did."],
      build: () => sets.graves(fights.deaths, byPlayers, byPlayers ? `each other, ${num(byPlayers)}` : undefined),
    },
    {
      id: "finale",
      title: [{ text: "THAT WAS US. NOW" }, { text: "YOUR", gold: true }, { text: "TURN", gold: true }],
      words: ["That was all of us.", "Now see your part in it."],
      ending: true,
      build: () => sets.badge(),
    },
  ]);
}

/** A steady shuffle, or every name on the wall would begin with A; one of each look before any comes twice. */
function mixed(alloys: Alloy[]): Alloy[] {
  const place = ({ name }: Alloy) => [...name].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 9973, 7);
  const seen = new Map<number, number>();
  return (
    alloys
      // Long names would be too small to read on a tile.
      .filter(({ name }) => name.length < 13)
      .sort((a, b) => place(a) - place(b))
      .map((alloy) => {
        const before = seen.get(alloy.look) ?? 0;
        seen.set(alloy.look, before + 1);
        return { alloy, before };
      })
      .sort((a, b) => a.before - b.before)
      .map(({ alloy }) => alloy)
  );
}
