"use client";

import { useEffect, useRef, useState } from "react";

import HubAtmosphere from "@/app/components/site/HubAtmosphere";
import { sharePage, unsharePage } from "@/lib/wrapped/api";
import type { Edition, PublicPage } from "@/lib/wrapped/types";
import { drawPoster, POSTER } from "./poster";
import css from "./wrapped.module.css";

type Props = {
  edition: Edition;
  page: PublicPage;
  /** The last chapter's scene, 1080 by 930. */
  scene: HTMLCanvasElement;
  onClose: () => void;
  /** Present on the player's own page: their link, or null while it is private. */
  sharing?: { token: string | null; onChange: (token: string | null) => void; disabled?: string };
};

/** The poster to keep, and the page's public link. */
export default function Keepsake({ edition, page, scene, sharing, onClose }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (canvas.current) void drawPoster(canvas.current, edition, page, scene);
  }, [edition, page, scene]);

  const run = async (work: () => Promise<string>) => {
    setBusy(true);
    try {
      setStatus(await work());
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  const picture = () =>
    new Promise<Blob>((resolve, reject) => {
      const failed = () => reject(new Error("Your browser couldn’t make the image."));
      if (canvas.current) canvas.current.toBlob((blob) => (blob ? resolve(blob) : failed()), "image/png");
      else failed();
    });
  const save = () =>
    run(async () => {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(await picture());
      link.download = `tfmc-wrapped-${page.name}.png`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
      return "Saved.";
    });
  const copy = () =>
    run(async () => {
      try {
        // Safari only allows the copy while the press is still being handled, so it gets the promise.
        await navigator.clipboard.write([new ClipboardItem({ "image/png": picture() })]);
      } catch {
        throw new Error("Your browser won’t copy images. Save it instead.");
      }
      return "Copied. Paste it into Discord.";
    });
  const address = (token: string) => `${window.location.origin}/wrapped/shared/${token}`;
  const share = () =>
    run(async () => {
      let token = sharing?.token ?? null;
      if (!token) {
        token = (await sharePage()).share;
        sharing?.onChange(token);
      }
      try {
        await navigator.clipboard.writeText(address(token));
        return "Link copied. Anyone who has it can see your page.";
      } catch {
        return `Your link: ${address(token)}`;
      }
    });
  const stop = () =>
    run(async () => {
      await unsharePage();
      sharing?.onChange(null);
      return "Your page is private again.";
    });

  const rest =
    sharing &&
    !sharing.disabled &&
    (sharing.token
      ? "Your page is public to anyone with the link."
      : "Your page is private. A shared link leaves out your map, hours, denars, lore and nation.");
  return (
    <div className={css.poster}>
      <HubAtmosphere />
      <canvas
        ref={canvas}
        width={POSTER.width}
        height={POSTER.height}
        role="img"
        aria-label={`${page.name}, ${page.archetype.title}: a poster to save`}
      />
      <div className="relative w-full max-w-xs">
        {(status ?? rest) && (
          <p className="mb-5" role="status">
            {status ?? rest}
          </p>
        )}
        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={copy} disabled={busy} className={css.button}>
            Copy image
          </button>
          <button type="button" onClick={save} disabled={busy} className={`${css.button} ${css.quiet}`}>
            Save image
          </button>
          {sharing && !sharing.disabled && (
            <button type="button" onClick={share} disabled={busy} className={`${css.button} ${css.quiet}`}>
              {sharing.token ? "Copy link" : "Share a link"}
            </button>
          )}
          {sharing?.token && (
            <button type="button" onClick={stop} disabled={busy} className={`${css.button} ${css.quiet}`}>
              Stop sharing
            </button>
          )}
        </div>
      </div>
      <button type="button" onClick={onClose} className={`${css.button} ${css.quiet} ${css.close}`}>
        Back
      </button>
    </div>
  );
}
