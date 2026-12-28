import { detailMessage, getApiBase, parseJson } from "../site/api";
import type { Maintenance, Overview, Own, PreviewPlayer, WorldMap } from "./types";

export class WrappedError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "WrappedError";
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${getApiBase()}/wrapped${path}`, { credentials: "include", ...init });
  const data = await parseJson(res);
  if (!res.ok) throw new WrappedError(detailMessage(data, "Something went wrong. Please try again."), res.status);
  return data as T;
}

export const getOverview = (init?: RequestInit) => call<Overview>("", init);
export const getWorldMap = () => call<WorldMap>("/map");
let faces: Promise<HTMLImageElement | null> | null = null;

/** Everyone's skin faces in one picture, 20 across and 8 pixels each. */
export function getFaces(): Promise<HTMLImageElement | null> {
  // Fetched rather than linked, so the canvas may read it when the API is on another address.
  faces ??= fetch(`${getApiBase()}/wrapped/faces`, { credentials: "include" })
    .then(async (res) => {
      if (!res.ok) return null;
      const image = new Image();
      image.src = URL.createObjectURL(await res.blob());
      await image.decode();
      return image;
    })
    .catch(() => null);
  return faces;
}

export const getOwnPage = () => call<Own>("/me");
/** Make the link, or change which item it shows. */
export const sharePage = (item: string | null) =>
  call<{ share: string }>("/me/share", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ item }),
  });
export const unsharePage = () => call<{ share: null }>("/me/share", { method: "DELETE" });
export const setMaintenance = (page: keyof Maintenance, on: boolean) =>
  call<{ maintenance: Maintenance }>("/maintenance", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ page, on }),
  });
export const getSharedPage = (token: string) => call<Own>(`/shared/${encodeURIComponent(token)}`);
export const getPreviewPlayers = () => call<{ players: PreviewPlayer[] }>("/preview/players");
export const getPreviewPage = (uuid: string) => call<Own>(`/preview/players/${encodeURIComponent(uuid)}`);
