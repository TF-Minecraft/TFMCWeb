import { measure, num, roughly } from "@/lib/wrapped/format";
import { rankLetters, rankLook, rankNow, RANKS } from "@/lib/wrapped/ranks";
import type { Edition, PlayerPage, PublicPage } from "@/lib/wrapped/types";
import type { Line } from "./stage/kit";
import { loadPicture } from "./stage/picture";

const GOLD = "#f2b21c";
const CREAM = "#e8e4d9";
/** `foot` is how far down the title ends. */
export const POSTER = { width: 1080, height: 1350, foot: 0.74 };

/** The numbers a poster and a shared page lead with. */
export function figures(page: PublicPage & Pick<PlayerPage, "money">): { label: string; value: string }[] {
  const { time, travel, mined, talk, fights, voyages, money, supporter } = page;
  const given = supporter?.boosts?.xp;
  return [
    { label: "hours", value: num(time.active / 60) },
    { label: "blocks dug", value: num(mined.total) },
    voyages.total > 9
      ? { label: "trips in vehicles", value: num(voyages.total) }
      : { label: "km travelled", value: measure(travel.foot + travel.horse + travel.water + travel.climb) },
    talk.rp > 0
      ? { label: "lines in character", value: num(talk.rp) }
      : { label: fights.deaths === 1 ? "death" : "deaths", value: num(fights.deaths) },
    // Only on the player's own card: a shared page never has it.
    ...(money?.earned
      ? [
          { label: "denars earned", value: num(money.earned) },
          given
            ? { label: "XP given to all", value: num(roughly(given)) }
            : { label: "creatures killed", value: num(fights.mobs) },
        ]
      : given
        ? [
            { label: "XP given to all", value: num(roughly(given)) },
            { label: "creatures killed", value: num(fights.mobs) },
          ]
        : []),
  ];
}

/** "The Fieldkeeper" as the poster's title: the article small, the rest in gold. */
export function posterTitle(page: PublicPage): Line[] {
  const rank = rankNow(page);
  const [first, ...rest] = page.archetype.title.toUpperCase().split(" ");
  return first === "THE"
    ? [{ text: first }, { text: rest.join(" "), gold: true, rank }]
    : [{ text: page.name, gold: true, rank }];
}

/** The poster: the scene and its title, with the player's name and numbers. Shows only what a shared page may show. */
export async function drawPoster(
  canvas: HTMLCanvasElement,
  edition: Edition,
  page: PublicPage & Pick<PlayerPage, "money">,
  scene: HTMLCanvasElement,
): Promise<void> {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const sans = getComputedStyle(document.body).getPropertyValue("--font-source-sans") || "system-ui, sans-serif";
  const [logo] = await Promise.all([
    loadPicture("/logo-256.webp"),
    document.fonts.load(`400 40px ${sans}`).catch(() => null),
    document.fonts.load(`700 40px ${sans}`).catch(() => null),
  ]);
  const { width, height } = POSTER;
  const [left, right] = [64, width - 64];
  // The homepage's green: its three gradients, in the same order.
  const [deep, forest, moss] = ["#0f1c16", "#1a2e24", "45 74 58"];
  const slope = ctx.createLinearGradient(width * 0.32, 0, width * 0.68, height);
  slope.addColorStop(0, deep);
  slope.addColorStop(0.45, forest);
  slope.addColorStop(1, "#152820");
  ctx.fillStyle = slope;
  ctx.fillRect(0, 0, width, height);
  for (const [y, wide, high, inner, outer, end] of [
    [1, 1, 0.8, "rgb(21 37 29)", "rgb(21 37 29 / 0)", 1],
    [0.35, 0.8, 0.6, `rgb(${moss} / 0.55)`, `rgb(${moss} / 0)`, 0.7],
  ] as const) {
    ctx.save();
    ctx.translate(width / 2, height * y);
    ctx.scale(width * wide, height * high);
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    glow.addColorStop(0, inner);
    glow.addColorStop(end, outer);
    ctx.fillStyle = glow;
    ctx.fillRect(-2, -2, 4, 4);
    ctx.restore();
  }
  ctx.drawImage(scene, 0, 0, width, height);
  if (logo) {
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(logo, right - 128, 44, 128, 128);
  }
  // Two sizes: the name, and everything else.
  const write = (text: string, x: number, y: number, bold = false, colour: string = CREAM) => {
    ctx.fillStyle = colour;
    ctx.font = `${bold ? 700 : 400} 40px ${sans}`;
    ctx.fillText(text, x, y);
    return ctx.measureText(text).width;
  };
  ctx.fillStyle = CREAM;
  ctx.font = `700 56px ${sans}`;
  ctx.fillText(page.name, left, 110);
  write(`TFMC Wrapped: ${edition.title}`, left, 166);
  const look = rankLook(page);
  const { supporter } = page;
  if (supporter) {
    const { name } = RANKS[supporter.rank];
    const letters = rankLetters(name);
    let x = left + (supporter.current ? 0 : write("Former ", left, 222));
    [...name].forEach((letter, i) => {
      x += write(letter, x, 222, true, letters[i]);
    });
    write(" supporter", x, 222);
  }
  const line = height * POSTER.foot + 80;
  figures(page).forEach(({ label, value }, i) => {
    const [x, y] = [left + (i % 2) * 490, line + Math.floor(i / 2) * 60];
    write(label, x + write(value, x, y, true, look?.accent ?? GOLD) + 12, y);
  });
  write("tfminecraft.net/wrapped", left, height - 64);
}
