"use client";

import { useId, useState, type ReactNode } from "react";
import { companionPetTypes } from "@/app/wiki/data/companion-pets";
import WikiModelViewer from "./WikiModelViewer";
import ItemChipLabel from "./ItemChipLabel";
import RankName from "./RankName";

/**
 * `station` is the Animal Station link, rendered by the server page: StationLink
 * and ItemChip import the whole wiki dataset, which a client component would
 * ship to the browser.
 */
export default function CompanionPetGallery({ station }: { station: ReactNode }) {
  const selectId = useId();
  const [selectedId, setSelectedId] = useState(companionPetTypes[0].id);
  const pet = companionPetTypes.find((candidate) => candidate.id === selectedId)!;

  return (
    <div className="my-5 rounded-md border border-[color-mix(in_srgb,var(--tfmc-cream)_12%,transparent)] p-4">
      <label htmlFor={selectId} className="block text-sm font-semibold text-[var(--tfmc-cream)]">
        Meet the companions
      </label>
      <select
        id={selectId}
        value={selectedId}
        onChange={(event) => setSelectedId(event.target.value)}
        className="mt-2 mb-4 w-full rounded border border-[color-mix(in_srgb,var(--tfmc-cream)_18%,transparent)] bg-[var(--tfmc-forest-deep)] p-2 text-sm text-[var(--tfmc-cream)] focus-visible:outline-2 focus-visible:outline-[var(--tfmc-accent)]"
      >
        {companionPetTypes.map((candidate) => (
          <option key={candidate.id} value={candidate.id}>
            {candidate.name}
          </option>
        ))}
      </select>
      <p aria-live="polite" aria-atomic="true" className="mb-4 text-sm text-[var(--tfmc-mist)]">
        Hatch {pet.name} with a <ItemChipLabel name={pet.egg} icon={pet.eggTexture} />. Craft it at the {station}.{" "}
        {pet.unlock === "Pet Master" ? (
          <>
            Requires the <strong>Pet Master</strong> profession perk.
          </>
        ) : (
          <>
            Requires <RankName rank={pet.unlock} /> rank or higher.
          </>
        )}
      </p>
      <WikiModelViewer key={pet.id} modelUrl={pet.modelUrl} textures={pet.textures} label={pet.name} height="sm" />
    </div>
  );
}
