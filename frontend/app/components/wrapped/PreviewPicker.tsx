"use client";

import { useEffect, useMemo, useState } from "react";

import PlayerAutocomplete from "@/app/components/precedent/PlayerAutocomplete";
import { getPreviewPlayers } from "@/lib/wrapped/api";
import css from "./wrapped.module.css";
import type { PreviewPlayer } from "@/lib/wrapped/types";

/** Test sites only: open any player's page by name. The API refuses this in production. */
export default function PreviewPicker({ onPick }: { onPick: (uuid: string) => Promise<void> }) {
  const [players, setPlayers] = useState<PreviewPlayer[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const known = useMemo(() => players.map((player) => player.name), [players]);

  useEffect(() => {
    getPreviewPlayers()
      .then((found) => setPlayers(found.players))
      .catch(() => setError("The player list didn’t load."));
  }, []);

  return (
    <form
      className={css.panel}
      onSubmit={(event) => {
        event.preventDefault();
        const player = players.find((row) => row.name.toLowerCase() === name.trim().toLowerCase());
        if (!player) return setError("No page for that name. Players need an hour of play.");
        setError(null);
        onPick(player.uuid).catch(() => setError("That page didn’t load."));
      }}
    >
      <label htmlFor="wrapped-preview" className="font-bold">
        Test site: open any player’s page
      </label>
      <div className={css.picker}>
        <PlayerAutocomplete
          id="wrapped-preview"
          value={name}
          known={known}
          onChange={(value) => setName(value.replace(/,\s*$/, ""))}
          placeholder="Minecraft name"
        />
        <button type="submit" className={`${css.button} ${css.quiet}`}>
          Open
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
