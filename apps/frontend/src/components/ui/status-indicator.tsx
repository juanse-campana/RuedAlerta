import type { HTMLAttributes, ReactNode } from "react";
import styles from "./status-indicator.module.css";

export type StatusTone = "neutral" | "info" | "warning";

export interface StatusIndicatorProps
  extends Omit<HTMLAttributes<HTMLSpanElement>, "children"> {
  children: ReactNode;
  timestamp?: {
    dateTime: string;
    label: string;
  };
  tone?: StatusTone;
}

export function StatusIndicator({
  children,
  className,
  timestamp,
  tone = "neutral",
  ...spanProps
}: StatusIndicatorProps) {
  const classes = [styles.indicator, styles[tone], className]
    .filter(Boolean)
    .join(" ");

  return (
    <span {...spanProps} className={classes}>
      <span aria-hidden="true" className={styles.marker} />
      <span>{children}</span>
      {timestamp ? (
        <time className={styles.timestamp} dateTime={timestamp.dateTime}>
          {timestamp.label}
        </time>
      ) : null}
    </span>
  );
}
