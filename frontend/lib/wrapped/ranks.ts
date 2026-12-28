import { type DonorRank, RANK_STYLES } from "@/app/components/wiki/RankName";
import type { PublicPage, Rank } from "./types";

/**
 * How each supporter rank looks: the block a player's trophy stands on, one colour for the numbers on
 * their card, and the metal of its title from its foot to its top. The hues are the ranks' own from
 * the game (see RankName), light enough to read on the site's green.
 */
type Look = {
  name: Exclude<DonorRank, "Commoner">;
  block: string;
  accent: string;
  metal: string[];
  plate: [string, string];
};

export const RANKS: Record<Rank, Look> = {
  noble: {
    name: "Noble",
    block: "lapis_block",
    accent: "#7db8ff",
    metal: ["#1f49c8", "#3b7bea", "#6aa9ff", "#b4d8ff", "#eaf5ff"],
    plate: ["#0a1238", "#1b2f86"],
  },
  gilded: {
    name: "Gilded",
    block: "gold_block",
    accent: "#ffb13b",
    metal: ["#e0560a", "#f98e12", "#ffb819", "#ffe08a", "#fff6d8"],
    plate: ["#3a0b0d", "#a63a12"],
  },
  ascended: {
    name: "Ascended",
    block: "amethyst_block",
    accent: "#d69bff",
    metal: ["#8a1fb8", "#a94be6", "#c98aff", "#ecc9ff", "#fdf2ff"],
    plate: ["#25072f", "#6b1470"],
  },
  legacy: {
    name: "Legacy",
    block: "emerald_block",
    accent: "#5cf0a5",
    metal: ["#0f8a4c", "#27c274", "#41fb9c", "#b0ffd6", "#effff7"],
    plate: ["#04261a", "#0f5a38"],
  },
};

/** How bright a colour is, from 0 to 1. */
const light = (rgb: number[]) =>
  [0.2126, 0.7152, 0.0722].reduce((sum, part, i) => sum + part * (rgb[i] / 255) ** 2.2, 0);

/** The rank's own letters, the darkest of them (Noble's and Legacy's last) lifted until they read on green. */
export const rankLetters = (name: DonorRank): string[] =>
  RANK_STYLES[name].colours.map((colour) => {
    let rgb = [1, 3, 5].map((at) => Number.parseInt(colour.slice(at, at + 2), 16));
    if (light(rgb) >= 0.11) return colour;
    while (light(rgb) < 0.16) rgb = rgb.map((byte) => byte + (255 - byte) * 0.08);
    return `rgb(${rgb.map(Math.round).join(" ")})`;
  });

/** The rank a player holds now, which is what colours their card. */
export const rankNow = ({ supporter }: PublicPage): Rank | undefined =>
  supporter?.current ? supporter.rank : undefined;

export function rankLook(page: PublicPage): Look | null {
  const rank = rankNow(page);
  return rank ? RANKS[rank] : null;
}
