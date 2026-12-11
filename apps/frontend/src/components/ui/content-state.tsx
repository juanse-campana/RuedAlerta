import type { HTMLAttributes, ReactNode } from "react";
import styles from "./content-state.module.css";

export type ContentStateTone = "neutral" | "info" | "warning" | "error";

export type ContentStateTitleElement =
  | "h1"
  | "h2"
  | "h3"
  | "h4"
  | "h5"
  | "h6"
  | "p";

export interface ContentStateProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  action?: ReactNode;
  description: ReactNode;
  icon?: ReactNode;
  title: string;
  titleElement?: ContentStateTitleElement;
  tone?: ContentStateTone;
}

export function ContentState({
  action,
  className,
  description,
  icon,
  title,
  titleElement: TitleElement = "p",
  tone = "neutral",
  ...divProps
}: ContentStateProps) {
  const hasIcon = icon !== undefined && icon !== null;
  const classes = [
    styles.state,
    styles[tone],
    hasIcon ? styles.withIcon : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div {...divProps} className={classes}>
      {hasIcon ? (
        <span aria-hidden="true" className={styles.icon}>
          {icon}
        </span>
      ) : null}
      <div className={styles.content}>
        <TitleElement className={styles.title}>{title}</TitleElement>
        <div className={styles.description}>{description}</div>
        {action ? <div className={styles.action}>{action}</div> : null}
      </div>
    </div>
  );
}
