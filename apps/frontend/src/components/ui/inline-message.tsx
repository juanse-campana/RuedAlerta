import type { HTMLAttributes, ReactNode } from "react";
import styles from "./inline-message.module.css";

export type InlineMessageTone = "neutral" | "info" | "warning" | "error";

export interface InlineMessageProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  children: ReactNode;
  tone: InlineMessageTone;
}

export function InlineMessage({
  children,
  className,
  tone,
  ...divProps
}: InlineMessageProps) {
  const classes = [styles.message, styles[tone], className]
    .filter(Boolean)
    .join(" ");

  return (
    <div {...divProps} className={classes}>
      {children}
    </div>
  );
}
