/**
 * Barrel for the shared wiki UI components. Page authors import from here:
 *
 *   import { Callout, CommandTable, SeeAlso, WikiPage } from "@/app/components/wiki";
 *
 * Client components ("use client") are intentionally NOT re-exported: the 3D
 * viewers, the galleries, the keyboard and WikiSearch. A server component that
 * imports this barrel ships every client component re-exported here to the
 * browser, used or not, and the galleries pull in three.js and the whole wiki
 * dataset (~200 KB gzipped). The wiki layout imports the barrel, so one client
 * export here lands on every guide page. Import them from their own files.
 */

export { default as Callout } from "./Callout";
export type { CalloutProps, CalloutVariant } from "./Callout";

export { default as CommandTable } from "./CommandTable";
export type { CommandAccess, CommandRow, CommandTableProps } from "./CommandTable";

export { default as DataTable } from "./DataTable";
export type { DataTableAlign, DataTableCell, DataTableColumn, DataTableProps } from "./DataTable";

export { default as ItemChip } from "./ItemChip";
export type { ItemChipProps } from "./ItemChip";

export { default as PerkLink, PerkTable, RequirementText } from "./PerkLink";
export type { PerkLinkProps } from "./PerkLink";

export { default as RankName, RankText } from "./RankName";
export type { DonorRank, RankNameProps } from "./RankName";

export { default as SeeAlso } from "./SeeAlso";
export type { SeeAlsoProps } from "./SeeAlso";

export { default as StatGrid } from "./StatGrid";
export type { StatGridItem, StatGridProps } from "./StatGrid";

export { default as StationLink } from "./StationLink";
export type { StationLinkProps } from "./StationLink";

export { default as WikiPage, WIKI_LAST_MODIFIED } from "./WikiPage";
export type { WikiPageProps, WikiPageWidth } from "./WikiPage";

export { default as WikiItemLink, WikiItemText } from "./WikiItemLink";
export type { WikiItemLinkProps, WikiItemTextProps } from "./WikiItemLink";

export { default as WikiSectionHeading } from "./WikiSectionHeading";
export type { WikiSectionHeadingProps } from "./WikiSectionHeading";

export * from "./wikiStyles";
