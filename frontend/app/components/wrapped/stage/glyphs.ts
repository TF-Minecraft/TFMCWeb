/**
 * TFMC Block: capitals and figures drawn on the grid of the logo's own T, F, M
 * and C. Five rows, and a sixth below the line for the comma's tail; bars are one unit thick, stems two wide, and a unit is
 * 1.24 times as tall as it is wide. A leading "h" sets a row in by a unit and a half.
 */
export const UNIT_Y = 1.24;
export const CAP = 5 * UNIT_Y;

const GLYPHS: Record<string, string> = {
  T: "11111 h11 h11 h11 h11",
  F: "11111 11 11111 11 11",
  M: "11...11 111.111 1111111 11.1.11 11...11",
  C: "11111 11 11 11 11111",
  "0": "11111 11.11 11.11 11.11 11111",
  "1": "111 .11 .11 .11 1111",
  "2": "11111 ...11 11111 11 11111",
  "3": "11111 ...11 .1111 ...11 11111",
  "4": "11.11 11.11 11111 ...11 ...11",
  "5": "11111 11 11111 ...11 11111",
  "6": "11111 11 11111 11.11 11111",
  "7": "11111 ...11 ...11 ...11 ...11",
  "8": "11111 11.11 11111 11.11 11111",
  "9": "11111 11.11 11111 ...11 11111",
  A: "11111 11.11 11111 11.11 11.11",
  B: "1111 11.11 1111 11.11 11111",
  D: "1111 11.11 11.11 11.11 1111",
  E: "11111 11 1111 11 11111",
  G: "11111 11 11.11 11.11 11111",
  H: "11.11 11.11 11111 11.11 11.11",
  I: "11 11 11 11 11",
  J: "...11 ...11 ...11 11.11 11111",
  K: "11.11 11.11 1111 11.11 11.11",
  L: "11 11 11 11 11111",
  N: "11..11 111.11 111111 11.111 11..11",
  O: "11111 11.11 11.11 11.11 11111",
  P: "11111 11.11 11111 11 11",
  Q: "11111 11.11 11.11 11111 ...11",
  R: "11111 11.11 1111 11.11 11.11",
  S: "11111 11 11111 ...11 11111",
  U: "11.11 11.11 11.11 11.11 11111",
  V: "11.11 11.11 11.11 11.11 .111",
  W: "11...11 11.1.11 1111111 111.111 11...11",
  X: "11.11 11.11 .111 11.11 11.11",
  Y: "11.11 11.11 11111 h11 h11",
  Z: "11111 ...11 .111 11 11111",
  ".": "- - - - 11",
  ",": "- - - - 11 .1",
  ":": "- 11 - 11 -",
  "#": ".1.1. 11111 .1.1. 11111 .1.1.",
  "'": "11 - - - -",
  "-": "- - 111 - -",
};

/** Left, bottom, right, top, with the baseline at 0. */
export type Bar = [number, number, number, number];

export function bars(char: string): { bars: Bar[]; width: number } {
  const glyph = GLYPHS[char.toUpperCase()];
  if (!glyph) return { bars: [], width: 2 };
  const out: Bar[] = [];
  let width = 0;
  glyph.split(" ").forEach((text, index) => {
    if (text === "-") return;
    const inset = text.startsWith("h") ? 1.5 : 0;
    const row = inset ? text.slice(1) : text;
    const top = (5 - index) * UNIT_Y;
    for (const run of row.matchAll(/1+/g)) {
      const from = inset + run.index;
      out.push([from, top - UNIT_Y, from + run[0].length, top]);
      width = Math.max(width, from + run[0].length);
    }
  });
  return { bars: out, width };
}

/** Where each letter starts, and how wide the line is. */
export function setLine(text: string): { at: number[]; width: number } {
  let x = 0;
  const at = [...text].map((char) => {
    const from = x;
    x += bars(char).width + 1;
    return from;
  });
  return { at, width: Math.max(0, x - 1) };
}

/** The same letters, flat, for name plates and the poster. `size` is the cap height. */
export function writeFlat(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number): void {
  const unit = size / CAP;
  const { at } = setLine(text);
  [...text].forEach((char, index) => {
    for (const [left, bottom, right, top] of bars(char).bars) {
      const from = Math.round(x + (at[index] + left) * unit);
      const up = Math.round(y - top * unit);
      ctx.fillRect(from, up, Math.round(x + (at[index] + right) * unit) - from, Math.round(y - bottom * unit) - up);
    }
  });
}
