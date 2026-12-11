import type { HTMLAttributes } from "react";
import { Activity, CircleOff, RefreshCw } from "lucide-react";
import styles from "./live-updates-indicator.module.css";

export type LiveUpdatesState = "available" | "reconnecting" | "unavailable";

export interface LiveUpdatesIndicatorProps
  extends Omit<HTMLAttributes<HTMLSpanElement>, "children"> {
  state: LiveUpdatesState;
}

const STATE_PRESENTATION = {
  available: {
    Icon: Activity,
    label: "Actualizaciones en vivo disponibles",
  },
  reconnecting: {
    Icon: RefreshCw,
    label: "Reconectando actualizaciones en vivo",
  },
  unavailable: {
    Icon: CircleOff,
    label: "Actualizaciones en vivo no disponibles",
  },
} satisfies Record<LiveUpdatesState, { Icon: typeof Activity; label: string }>;

export function LiveUpdatesIndicator({
  className,
  state,
  ...spanProps
}: LiveUpdatesIndicatorProps) {
  const { Icon, label } = STATE_PRESENTATION[state];
  const classes = [styles.indicator, styles[state], className]
    .filter(Boolean)
    .join(" ");

  return (
    <span {...spanProps} className={classes}>
      <span aria-hidden="true" className={styles.icon}>
        <Icon size={16} />
      </span>
      <span>{label}</span>
    </span>
  );
}
