"use client";

import type { HTMLAttributes, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { InlineMessage } from "@/components/ui/inline-message";
import styles from "./location-request-action.module.css";

export interface LocationRequestActionProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Label for the node already selected by the caller. */
  selectedNodeLabel: string;
  /** Caller-owned action; this component does not issue a request itself. */
  onRequestLocation: () => void;
  /** Caller-owned control state for the action. */
  disabled?: boolean;
  isProcessing?: boolean;
  /** Optional caller-provided status copy; no status is inferred. */
  statusMessage?: ReactNode;
}

/** Presents a location-request action without networking or request state. */
export function LocationRequestAction({
  className,
  disabled = false,
  isProcessing = false,
  onRequestLocation,
  selectedNodeLabel,
  statusMessage,
  ...divProps
}: LocationRequestActionProps) {
  const classes = [styles.action, className].filter(Boolean).join(" ");

  return (
    <div {...divProps} className={classes}>
      <dl className={styles.selectedNode}>
        <div className={styles.nodeDetail}>
          <dt className={styles.nodeLabel}>Nodo seleccionado</dt>
          <dd className={styles.nodeValue}>{selectedNodeLabel}</dd>
        </div>
      </dl>
      <Button
        disabled={disabled}
        isProcessing={isProcessing}
        onClick={onRequestLocation}
      >
        Solicitar ubicación
      </Button>
      <p className={styles.note}>
        Solicitar ubicación no garantiza que haya una respuesta disponible ni
        que la ubicación sea actual.
      </p>
      {statusMessage !== undefined && statusMessage !== null ? (
        <InlineMessage className={styles.statusMessage} tone="neutral">
          {statusMessage}
        </InlineMessage>
      ) : null}
    </div>
  );
}
