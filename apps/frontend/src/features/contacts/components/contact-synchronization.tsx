import { ContentState } from "@/components/ui/content-state";
import { StatusIndicator } from "@/components/ui/status-indicator";
import styles from "./contact-synchronization.module.css";

/** Caller-owned synchronization label and optional caller-formatted time. */
export interface ContactSynchronizationStage {
  statusLabel: string;
  timestamp?: {
    /** Caller-supplied machine-readable datetime; no freshness is calculated. */
    dateTime: string;
    /** Caller-formatted time label. */
    label: string;
  };
}

export interface ContactSynchronizationProps {
  /** Caller-provided label identifying the node. */
  nodeLabel: string;
  /** Explicitly indicates whether the previous list may remain active. */
  previousListMayRemainActive: boolean;
  /** Caller-supplied state for the list saved in the system. */
  systemSaved: ContactSynchronizationStage;
  /** Caller-supplied state for the list applied by the node. */
  nodeApplied: ContactSynchronizationStage;
}

/** Presents saved and applied contact-list states without inferring connectivity or effects. */
export function ContactSynchronization({
  nodeLabel,
  nodeApplied,
  previousListMayRemainActive,
  systemSaved,
}: ContactSynchronizationProps) {
  return (
    <section className={styles.synchronization}>
      <h2 className={styles.heading}>Sincronización de contactos</h2>

      <dl className={styles.node}>
        <div className={styles.nodeDetail}>
          <dt className={styles.detailLabel}>Nodo</dt>
          <dd className={styles.nodeValue}>{nodeLabel}</dd>
        </div>
      </dl>

      <div className={styles.stages}>
        <section className={styles.stage}>
          <h3 className={styles.stageHeading}>Estado del guardado en el sistema</h3>
          <StatusIndicator timestamp={systemSaved.timestamp}>
            {systemSaved.statusLabel}
          </StatusIndicator>
        </section>

        <section className={styles.stage}>
          <h3 className={styles.stageHeading}>Estado de aplicación por el nodo</h3>
          <StatusIndicator timestamp={nodeApplied.timestamp}>
            {nodeApplied.statusLabel}
          </StatusIndicator>
        </section>
      </div>

      {previousListMayRemainActive ? (
        <ContentState
          className={styles.warning}
          description="Si el nodo está sin conexión, podría seguir usando la lista anterior hasta que se aplique la nueva."
          role="status"
          title="La lista anterior podría seguir activa"
          titleElement="h3"
          tone="warning"
        />
      ) : null}
    </section>
  );
}
