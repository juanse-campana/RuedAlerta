import type { ReactNode } from "react";
import { ContentState } from "@/components/ui/content-state";
import { ResponsiveCollection } from "@/components/ui/responsive-collection";
import { StatusIndicator } from "@/components/ui/status-indicator";
import styles from "./notification-attempt-collection.module.css";

export type NotificationAttemptOutcome =
  | { kind: "unconfirmed"; evidenceLabel?: never }
  | { kind: "simulation"; evidenceLabel?: never }
  /** Evidence is required for this outcome; the presentation does not validate it. */
  | { kind: "delivery-confirmed"; evidenceLabel: string };

export interface NotificationAttemptTimeLabel {
  /** Stable, unique key supplied by the caller. */
  id: string;
  /** Caller-provided time label; this component does not format dates or times. */
  label: string;
  /** Caller-formatted time value. */
  value: string;
}

/** Presentation data for one caller-supplied notification attempt. */
export interface NotificationAttemptItem {
  /** Stable, unique key supplied by the caller. */
  id: string;
  /** Caller-provided channel name, such as a channel label chosen by the integration. */
  channelLabel: string;
  outcome: NotificationAttemptOutcome;
  /** Optional caller-labeled times; no timestamp is inferred or formatted here. */
  timeLabels?: readonly NotificationAttemptTimeLabel[];
}

export interface NotificationAttemptCollectionEmptyState {
  title: string;
  description: ReactNode;
}

export interface NotificationAttemptCollectionProps {
  attempts: readonly NotificationAttemptItem[];
  /** Empty-state content remains caller-owned. */
  emptyState: NotificationAttemptCollectionEmptyState;
  /** Accessible name for the collection. */
  label: string;
}

interface NotificationAttemptCardProps {
  attempt: NotificationAttemptItem;
}

interface NotificationAttemptStatus {
  label: string;
  tone: "neutral" | "info";
}

function getOutcomePresentation(
  outcome: NotificationAttemptOutcome,
): NotificationAttemptStatus {
  switch (outcome.kind) {
    case "unconfirmed":
      return { label: "Sin confirmación disponible", tone: "neutral" };
    case "simulation":
      return { label: "Simulación", tone: "info" };
    case "delivery-confirmed":
      return { label: "Entrega confirmada", tone: "neutral" };
  }
}

function NotificationAttemptCard({ attempt }: NotificationAttemptCardProps) {
  const status = getOutcomePresentation(attempt.outcome);

  return (
    <article className={styles.attempt}>
      <h3 className={styles.channel}>{attempt.channelLabel}</h3>
      <StatusIndicator tone={status.tone}>{status.label}</StatusIndicator>
      {attempt.timeLabels?.length || attempt.outcome.kind === "delivery-confirmed" ? (
        <dl className={styles.details}>
          {attempt.timeLabels?.map((time) => (
            <div className={styles.detail} key={time.id}>
              <dt className={styles.detailLabel}>{time.label}</dt>
              <dd className={styles.detailValue}>{time.value}</dd>
            </div>
          ))}
          {attempt.outcome.kind === "delivery-confirmed" ? (
            <div className={styles.detail}>
              <dt className={styles.detailLabel}>Evidencia de entrega</dt>
              <dd className={styles.detailValue}>{attempt.outcome.evidenceLabel}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}
    </article>
  );
}

/** Presents attempt outcomes without fetching, retrying, or promising external delivery. */
export function NotificationAttemptCollection({
  attempts,
  emptyState,
  label,
}: NotificationAttemptCollectionProps) {
  return (
    <section className={styles.collection}>
      <h2 className={styles.heading}>{label}</h2>
      {attempts.length === 0 ? (
        <ContentState
          className={styles.emptyState}
          description={emptyState.description}
          title={emptyState.title}
          titleElement="h3"
        />
      ) : (
        <ResponsiveCollection
          getItemKey={(attempt) => attempt.id}
          items={attempts}
          label={label}
          presentation="list"
          renderItem={(attempt) => <NotificationAttemptCard attempt={attempt} />}
        />
      )}
    </section>
  );
}
