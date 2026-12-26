"use client";

import { useState } from "react";

import { setMaintenance } from "@/lib/wrapped/api";
import type { Maintenance } from "@/lib/wrapped/types";
import css from "./wrapped.module.css";

const PAGES: { id: keyof Maintenance; name: string }[] = [
  { id: "server", name: "Server page" },
  { id: "players", name: "Players’ own pages" },
];

/** For admins: take either page down, or put it back, in one press. */
export default function MaintenanceSwitches({
  state,
  onChange,
}: {
  state: Maintenance;
  onChange: (state: Maintenance) => void;
}) {
  const [busy, setBusy] = useState<keyof Maintenance | null>(null);
  const [error, setError] = useState<string | null>(null);
  const flip = async (page: keyof Maintenance) => {
    setBusy(page);
    setError(null);
    try {
      onChange((await setMaintenance(page, !state[page])).maintenance);
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn’t work. Please try again.");
    } finally {
      setBusy(null);
    }
  };
  return (
    <section aria-label="Maintenance" className={css.panel}>
      <p>Maintenance. Only admins see this box.</p>
      {PAGES.map(({ id, name }) => (
        <div key={id} className="flex items-center justify-between gap-4">
          <div>
            <p role="status">
              <strong>{name}</strong> {state[id] ? "Hidden. Players see a maintenance message." : "Players can see it."}
            </p>
          </div>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => flip(id)}
            className={`${css.button} ${state[id] ? "" : css.quiet} shrink-0`}
          >
            {state[id] ? "Show" : "Hide"}
          </button>
        </div>
      ))}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
