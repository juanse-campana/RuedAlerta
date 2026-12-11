"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ContentState } from "@/components/ui/content-state";
import { ResponsiveCollection } from "@/components/ui/responsive-collection";
import styles from "./event-history-collection.module.css";

/** Caller-formatted event information for a presentation-only history item. */
export interface EventHistoryItem {
  /** Stable, unique key supplied by the caller. */
  id: string;
  /** Human-readable event type or label; the component does not define event enums. */
  eventTypeLabel: string;
  /** Historical vehicle association, when the caller has one to present. */
  vehicleAtOccurrenceLabel?: string;
  /** Caller-formatted occurrence time, provided only when reliable; omitted means unknown. */
  occurrenceTimeLabel?: string;
  /** Caller-formatted server receipt time; occurrence is never derived from this value. */
  receiptTimeLabel: string;
}

export interface EventHistoryCollectionEmptyState {
  title: string;
  description: ReactNode;
}

export interface EventHistoryCollectionProps {
  /** Caller-supplied authorized persisted history; rendering does not prove either property. */
  events: readonly EventHistoryItem[];
  /** Empty-state copy remains caller-owned. */
  emptyState: EventHistoryCollectionEmptyState;
  /** Accessible name for the history section and collection. */
  label: string;
  /** Optional caller-owned selection action; this component does not navigate. */
  onSelectEvent?: (event: EventHistoryItem) => void;
}

interface EventHistoryCardProps {
  event: EventHistoryItem;
  onSelectEvent?: (event: EventHistoryItem) => void;
}

function EventHistoryCard({ event, onSelectEvent }: EventHistoryCardProps) {
  const detailButtonLabel = event.vehicleAtOccurrenceLabel
    ? `Ver detalle de ${event.eventTypeLabel} de ${event.vehicleAtOccurrenceLabel}`
    : `Ver detalle de ${event.eventTypeLabel}`;

  return (
    <article className={styles.card}>
      <h3 className={styles.eventType}>{event.eventTypeLabel}</h3>
      <dl className={styles.details}>
        {event.vehicleAtOccurrenceLabel ? (
          <div className={styles.detail}>
            <dt className={styles.detailLabel}>Vehículo al ocurrir</dt>
            <dd className={styles.detailValue}>{event.vehicleAtOccurrenceLabel}</dd>
          </div>
        ) : null}
        {event.occurrenceTimeLabel ? (
          <div className={styles.detail}>
            <dt className={styles.detailLabel}>Hora de ocurrencia</dt>
            <dd className={styles.detailValue}>{event.occurrenceTimeLabel}</dd>
          </div>
        ) : null}
        <div className={styles.detail}>
          <dt className={styles.detailLabel}>Hora de recepción</dt>
          <dd className={styles.detailValue}>{event.receiptTimeLabel}</dd>
        </div>
      </dl>
      {onSelectEvent ? (
        <div className={styles.actions}>
          <Button
            aria-label={detailButtonLabel}
            onClick={() => onSelectEvent(event)}
            variant="secondary"
          >
            Ver detalle
          </Button>
        </div>
      ) : null}
    </article>
  );
}

/** Presents caller-supplied event history without fetching or granting access. */
export function EventHistoryCollection({
  emptyState,
  events,
  label,
  onSelectEvent,
}: EventHistoryCollectionProps) {
  return (
    <section className={styles.collection}>
      <h2 className={styles.heading}>{label}</h2>
      {events.length === 0 ? (
        <ContentState
          className={styles.emptyState}
          description={emptyState.description}
          title={emptyState.title}
          titleElement="h3"
        />
      ) : (
        <ResponsiveCollection
          getItemKey={(event) => event.id}
          items={events}
          label={label}
          presentation="list"
          renderItem={(event) => (
            <EventHistoryCard event={event} onSelectEvent={onSelectEvent} />
          )}
        />
      )}
    </section>
  );
}
