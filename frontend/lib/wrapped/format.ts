import type { Place } from "./types";

const whole = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });
const tenth = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 });

export const num = (value: number) => whole.format(value);
/** One decimal below 100, none above. */
export const measure = (value: number) => (Math.abs(value) < 100 ? tenth : whole).format(value);
export const plural = (count: number, one: string, many = `${one}s`) => `${num(count)} ${count === 1 ? one : many}`;

export function duration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = Math.round(minutes % 60);
  if (!hours) return plural(rest, "minute");
  return rest ? `${num(hours)} h ${rest} min` : plural(hours, "hour");
}

/** "2026-10-11" as "11 October". */
export function longDay(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
}

export function addDays(day: string, count: number): string {
  const at = new Date(`${day}T00:00:00Z`);
  at.setUTCDate(at.getUTCDate() + count);
  return at.toISOString().slice(0, 10);
}

export function placeText(place: Place | undefined): string | null {
  if (!place) return null;
  if (place.rank === 1) return "More than anyone else";
  if (place.rank <= 20) return `#${place.rank} of ${num(place.of)} players`;
  const share = Math.ceil((place.rank / place.of) * 100);
  return share <= 50 ? `Top ${share}%` : null;
}

/** Hours counted in UTC, turned so index 0 is the viewer's midnight. */
export function localHours(hours: number[], offsetMinutes: number): number[] {
  const shift = Math.round(offsetMinutes / 60);
  return hours.map((_, hour) => hours[(((hour - shift) % 24) + 24) % 24]);
}

/** The longest run of hours with next to no play, when there is one. Never wraps past midnight. */
export function quietHours(hours: number[]): { from: number; to: number } | null {
  const limit = Math.max(...hours) * 0.06;
  let best: { from: number; to: number } | null = null;
  let from = 0;
  for (let hour = 0; hour <= 24; hour++) {
    if (hour < 24 && hours[hour] <= limit) continue;
    if (hour - from >= 3 && (!best || hour - from > best.to - best.from)) best = { from, to: hour };
    from = hour + 1;
  }
  return best;
}

export const peakHour = (hours: number[]) => hours.indexOf(Math.max(...hours));

export const clock = (hour: number) => `${String(hour).padStart(2, "0")}:00`;

/** Something real to hold a distance up against. */
export function distanceLine(km: number): string | null {
  const trips: [number, string][] = [
    [40_075, "all the way around the Earth"],
    [5_570, "London to New York"],
    [1_870, "London to Rome by road"],
    [1_050, "Paris to Berlin by road"],
    [344, "London to Paris"],
    [42.195, "a marathon"],
  ];
  const trip = trips.find(([length]) => km >= length);
  if (!trip) return null;
  const times = Math.floor(km / trip[0]);
  return times > 1
    ? `That’s ${trip[1]}, ${times === 2 ? "twice" : `${num(times)} times`} over.`
    : `That’s further than ${trip[1]}.`;
}

/** To two figures: an XP count worked out from blocks is no more exact than that. */
export function roughly(value: number): number {
  const step = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, value))) - 1);
  return Math.round(value / step) * step;
}
