import type { HTMLAttributes, Key, ReactNode } from "react";
import styles from "./responsive-collection.module.css";

export type ResponsiveCollectionPresentation = "list" | "grid";

export interface ResponsiveCollectionProps<Item>
  extends Omit<
    HTMLAttributes<HTMLUListElement>,
    "aria-label" | "aria-labelledby" | "children"
  > {
  /** Accessible name for the collection. */
  label: string;
  /** Items are supplied and owned by the caller; an empty array renders an empty list. */
  items: readonly Item[];
  /** Must return a stable, unique key for each item. */
  getItemKey: (item: Item) => Key;
  /** Caller-owned item content, including any copy and actions. */
  renderItem: (item: Item, index: number) => ReactNode;
  /** Use a vertical list or an intrinsically flowing grid. */
  presentation?: ResponsiveCollectionPresentation;
}

/**
 * Renders caller-supplied collection items as a semantic list or intrinsic-flow grid.
 * Empty/loading/error states remain caller-owned. Use native table markup in the caller
 * when the data is truly tabular and needs explicit column or table accessibility behavior.
 */
export function ResponsiveCollection<Item>({
  className,
  getItemKey,
  items,
  label,
  presentation = "list",
  renderItem,
  ...listProps
}: ResponsiveCollectionProps<Item>) {
  const classes = [styles.collection, styles[presentation], className]
    .filter(Boolean)
    .join(" ");

  return (
    <ul {...listProps} aria-label={label} className={classes}>
      {items.map((item, index) => (
        <li className={styles.item} key={getItemKey(item)}>
          {renderItem(item, index)}
        </li>
      ))}
    </ul>
  );
}
