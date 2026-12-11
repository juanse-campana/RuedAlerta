"use client";

import { useState } from "react";
import type { HTMLAttributes, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ContentState } from "@/components/ui/content-state";
import { DestructiveConfirmationDialog } from "@/components/ui/destructive-confirmation-dialog";
import { ResponsiveCollection } from "@/components/ui/responsive-collection";
import { LocationResult } from "./location-result";
import type {
  LocationAcquisition,
  LocationCoordinates,
  LocationResultState,
} from "./location-result";
import styles from "./location-request-history.module.css";

export interface LocationRequestHistoryRecord {
  /** Stable, unique request ID supplied by the caller. */
  id: string;
  /** Caller-provided status label; no status enum is inferred. */
  statusLabel: string;
  /** Caller-formatted request time, displayed without recalculation. */
  requestedAt: {
    dateTime: string;
    label: string;
  };
  /** Optional explicit result data; no location result is derived from the request. */
  locationResult?: LocationRequestResult;
}

export type LocationRequestResult =
  | {
      state: Exclude<LocationResultState, "unavailable">;
      coordinates?: LocationCoordinates;
      acquiredAt?: LocationAcquisition;
    }
  | {
      state: "unavailable";
      coordinates?: never;
      acquiredAt?: never;
    };

export interface LocationRequestHistoryEmptyState {
  title: string;
  description: ReactNode;
}

export interface LocationRequestHistoryProps
  extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  /** Caller-supplied records already selected for this view; visibility is not authorization. */
  requests: readonly LocationRequestHistoryRecord[];
  /** Empty-state copy remains caller-owned. */
  emptyState: LocationRequestHistoryEmptyState;
  /** Accessible name for the section and request list. */
  label: string;
  /** Optional caller-owned delete action; invoked only after confirmation. */
  onDelete?: (requestId: string) => void;
}

interface PendingDelete {
  id: string;
  requestedAtLabel: string;
}

interface LocationRequestCardProps {
  request: LocationRequestHistoryRecord;
  onDeleteRequest?: (request: PendingDelete) => void;
}

function LocationRequestCard({
  onDeleteRequest,
  request,
}: LocationRequestCardProps) {
  return (
    <article className={styles.card}>
      <h3 className={styles.cardTitle}>Solicitud de ubicación</h3>
      <p className={styles.statusLabel}>{request.statusLabel}</p>
      <dl className={styles.details}>
        <div className={styles.detail}>
          <dt className={styles.detailLabel}>Solicitada</dt>
          <dd className={styles.detailValue}>
            <time dateTime={request.requestedAt.dateTime}>
              {request.requestedAt.label}
            </time>
          </dd>
        </div>
      </dl>
      {request.locationResult ? (
        <LocationResult {...request.locationResult} />
      ) : null}
      {onDeleteRequest ? (
        <div className={styles.actions}>
          <Button
            aria-label={`Eliminar solicitud de ubicación solicitada ${request.requestedAt.label}`}
            onClick={() =>
              onDeleteRequest({
                id: request.id,
                requestedAtLabel: request.requestedAt.label,
              })
            }
            variant="destructive"
          >
            Eliminar solicitud
          </Button>
        </div>
      ) : null}
    </article>
  );
}

/** Presents only caller-supplied request history and does not remove records locally. */
export function LocationRequestHistory({
  className,
  emptyState,
  label,
  onDelete,
  requests,
  ...sectionProps
}: LocationRequestHistoryProps) {
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const classes = [styles.collection, className].filter(Boolean).join(" ");

  function confirmDelete() {
    if (pendingDelete === null || onDelete === undefined) return;

    onDelete(pendingDelete.id);
    setPendingDelete(null);
  }

  return (
    <section {...sectionProps} className={classes}>
      <h2 className={styles.heading}>{label}</h2>
      {requests.length === 0 ? (
        <ContentState
          className={styles.emptyState}
          description={emptyState.description}
          title={emptyState.title}
          titleElement="h3"
        />
      ) : (
        <ResponsiveCollection
          getItemKey={(request) => request.id}
          items={requests}
          label={label}
          presentation="list"
          renderItem={(request) => (
            <LocationRequestCard
              onDeleteRequest={
                onDelete
                  ? (pendingRequest) => setPendingDelete(pendingRequest)
                  : undefined
              }
              request={request}
            />
          )}
        />
      )}
      {onDelete ? (
        <DestructiveConfirmationDialog
          cancelLabel="Cancelar"
          confirmLabel="Eliminar solicitud"
          description={
            pendingDelete
              ? `Se solicitará eliminar la solicitud realizada ${pendingDelete.requestedAtLabel}. Confirmar no indica que el registro ya se haya eliminado.`
              : "La confirmación no indica que el registro ya se haya eliminado."
          }
          onCancel={() => setPendingDelete(null)}
          onConfirm={confirmDelete}
          open={pendingDelete !== null}
          title="Eliminar solicitud de ubicación"
        />
      ) : null}
    </section>
  );
}
