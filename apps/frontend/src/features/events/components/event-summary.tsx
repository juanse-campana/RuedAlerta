import styles from "./event-summary.module.css";

/** Display model with caller-provided labels; this component does not format values. */
export interface EventSummaryViewModel {
  eventTypeLabel: string;
  vehicleAtOccurrenceLabel: string;
  nodeLabel?: string;
  /** Provide only when occurrence time is reliable; omit when unknown. */
  occurrenceTimeLabel?: string;
  /** Kept distinct from the occurrence time and shown only when provided. */
  receiptTimeLabel?: string;
}

export interface EventSummaryProps {
  event: EventSummaryViewModel;
}

/** Presents only the event labels and known times supplied by the caller. */
export function EventSummary({ event }: EventSummaryProps) {
  return (
    <article className={styles.summary}>
      <h2 className={styles.heading}>Resumen del evento</h2>
      <dl className={styles.details}>
        <div className={styles.detail}>
          <dt className={styles.detailLabel}>Tipo de evento</dt>
          <dd className={styles.detailValue}>{event.eventTypeLabel}</dd>
        </div>
        <div className={styles.detail}>
          <dt className={styles.detailLabel}>Vehículo al ocurrir</dt>
          <dd className={styles.detailValue}>{event.vehicleAtOccurrenceLabel}</dd>
        </div>
        {event.nodeLabel ? (
          <div className={styles.detail}>
            <dt className={styles.detailLabel}>Nodo</dt>
            <dd className={styles.detailValue}>{event.nodeLabel}</dd>
          </div>
        ) : null}
        {event.occurrenceTimeLabel ? (
          <div className={styles.detail}>
            <dt className={styles.detailLabel}>Hora de ocurrencia</dt>
            <dd className={styles.detailValue}>{event.occurrenceTimeLabel}</dd>
          </div>
        ) : null}
        {event.receiptTimeLabel ? (
          <div className={styles.detail}>
            <dt className={styles.detailLabel}>Hora de recepción</dt>
            <dd className={styles.detailValue}>{event.receiptTimeLabel}</dd>
          </div>
        ) : null}
      </dl>
    </article>
  );
}
