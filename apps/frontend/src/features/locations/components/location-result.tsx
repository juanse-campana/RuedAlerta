import type { HTMLAttributes } from "react";
import { StatusIndicator } from "@/components/ui/status-indicator";
import type { StatusTone } from "@/components/ui/status-indicator";
import styles from "./location-result.module.css";

/** Location-result state supplied explicitly by the caller. */
export type LocationResultState = "current" | "stale" | "unavailable";

export interface LocationCoordinates {
  latitude: number;
  longitude: number;
}

/** Caller-formatted acquisition time; no freshness policy is applied here. */
export interface LocationAcquisition {
  dateTime: string;
  label: string;
}

type LocationResultCommonProps = Omit<
  HTMLAttributes<HTMLDivElement>,
  "children"
>;

export type LocationResultProps = LocationResultCommonProps &
  (
    | {
        state: "current" | "stale";
        coordinates?: LocationCoordinates;
        acquiredAt?: LocationAcquisition;
      }
    | {
        state: "unavailable";
        coordinates?: never;
        acquiredAt?: never;
      }
  );

const STATE_PRESENTATION = {
  current: { label: "Ubicación actual", tone: "info" },
  stale: { label: "Ubicación antigua", tone: "warning" },
  unavailable: {
    label: "No hay una ubicación actual disponible",
    tone: "neutral",
  },
} satisfies Record<LocationResultState, { label: string; tone: StatusTone }>;

/**
 * Renders only caller-provided location data. It does not infer freshness,
 * accuracy, or authorization, and never sends coordinates outside the view.
 */
export function LocationResult(props: LocationResultProps) {
  const { acquiredAt, className, coordinates, state, ...divProps } = props;
  const presentation = STATE_PRESENTATION[state];
  const isAvailable = state !== "unavailable";
  const classes = [styles.result, className].filter(Boolean).join(" ");

  return (
    <div {...divProps} className={classes}>
      <StatusIndicator
        timestamp={isAvailable ? acquiredAt : undefined}
        tone={presentation.tone}
      >
        {presentation.label}
      </StatusIndicator>
      {isAvailable && coordinates ? (
        <dl className={styles.coordinates}>
          <div className={styles.coordinate}>
            <dt className={styles.coordinateLabel}>Latitud</dt>
            <dd className={styles.coordinateValue}>{coordinates.latitude}</dd>
          </div>
          <div className={styles.coordinate}>
            <dt className={styles.coordinateLabel}>Longitud</dt>
            <dd className={styles.coordinateValue}>{coordinates.longitude}</dd>
          </div>
        </dl>
      ) : null}
    </div>
  );
}
