import type { ReactNode } from "react";
import Link from "next/link";

import { getPerk, perkHref, splitPerkNames, totalCost } from "@/app/wiki/data/perks";
import DataTable from "./DataTable";
import { RankText } from "./RankName";

export interface PerkLinkProps {
  /** The perk's exact name. An unknown name fails the build. */
  name: string;
  children?: ReactNode;
}

const link = "text-[var(--tfmc-accent)] hover:underline";

/** A perk's name, linked to its row in the perk list. */
export default function PerkLink({ name, children = name }: PerkLinkProps) {
  return (
    <Link href={`/wiki/professions#${getPerk(name).id}`} className={link}>
      {children}
    </Link>
  );
}

/** A recipe's requirement, with its perk linked and its supporter rank in colour. */
export function RequirementText({ text }: { text: string }): ReactNode {
  return splitPerkNames(text).map((part, index) =>
    index % 2 === 1 ? (
      <Link key={index} href={perkHref(part)!} className="underline decoration-dotted underline-offset-2">
        {part}
      </Link>
    ) : (
      <RankText key={index} text={part} />
    ),
  );
}

/** A few perks side by side, straight from the generated list. */
export function PerkTable({ names }: { names: readonly string[] }) {
  return (
    <DataTable
      className="mt-4"
      columns={[
        { header: "Perk" },
        { header: "Points", align: "center" },
        { header: "Needs first" },
        { header: "What it does" },
      ]}
      rows={names.map((name) => {
        const perk = getPerk(name);
        const before = totalCost(perk) - perk.cost;
        return [
          <PerkLink key={name} name={name} />,
          perk.cost,
          perk.needs ? `${perk.needs} (${before} ${before === 1 ? "point" : "points"})` : "None",
          perk.does,
        ];
      })}
    />
  );
}
