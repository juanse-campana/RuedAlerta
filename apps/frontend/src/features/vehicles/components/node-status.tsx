import type { HTMLAttributes } from "react";
import { StatusIndicator } from "@/components/ui/status-indicator";
import type { StatusTone } from "@/components/ui/status-indicator";

/** Connectivity known by the caller; no state is inferred from missing data. */
export type NodeConnectivityState =
  | "connected"
  | "disconnected"
  | "unknown"
  | "unlinked";

/** Caller-formatted label and datetime; this component does not judge freshness. */
export interface NodeLastCommunication {
  dateTime: string;
  label: string;
}

type NodeStatusCommonProps = Omit<
  HTMLAttributes<HTMLSpanElement>,
  "children"
>;

export type NodeStatusProps = NodeStatusCommonProps &
  (
    | {
        state: "connected" | "disconnected" | "unknown";
        lastCommunication?: NodeLastCommunication;
      }
    | {
        state: "unlinked";
        lastCommunication?: never;
      }
  );

const STATE_PRESENTATION = {
  connected: { label: "Conectado", tone: "info" },
  disconnected: { label: "Sin conexión", tone: "warning" },
  unknown: { label: "Estado desconocido", tone: "neutral" },
  unlinked: { label: "Sin nodo vinculado", tone: "neutral" },
} satisfies Record<NodeConnectivityState, { label: string; tone: StatusTone }>;

/**
 * Presents only an explicit node connectivity state. Connectivity does not
 * imply event persistence, alert delivery, or authorization.
 */
export function NodeStatus({
  lastCommunication,
  state,
  ...spanProps
}: NodeStatusProps) {
  const presentation = STATE_PRESENTATION[state];

  return (
    <StatusIndicator
      {...spanProps}
      timestamp={state === "unlinked" ? undefined : lastCommunication}
      tone={presentation.tone}
    >
      {presentation.label}
    </StatusIndicator>
  );
}
