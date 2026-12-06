import { cx, wikiPixelIcon } from "./wikiStyles";

export interface ItemChipLabelProps {
  name: string;
  icon?: string;
  className?: string;
}

/**
 * ItemChip's icon + name, without the catalogue lookup or link. Client
 * components use this instead of ItemChip, which imports the whole wiki
 * dataset to resolve names.
 */
export default function ItemChipLabel({ name, icon, className }: ItemChipLabelProps) {
  return (
    <span className={cx("inline-flex items-center gap-1.5 align-middle", className)}>
      {icon ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={icon} alt="" aria-hidden="true" className={cx("h-4 w-4 shrink-0", wikiPixelIcon)} />
      ) : null}
      <span className="text-[var(--tfmc-cream)]">{name}</span>
    </span>
  );
}
