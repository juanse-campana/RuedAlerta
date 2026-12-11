"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ContentState } from "@/components/ui/content-state";
import { ResponsiveCollection } from "@/components/ui/responsive-collection";
import styles from "./vehicle-collection.module.css";

/** A caller-supplied, presentation-only vehicle summary. */
export interface VehicleSummary {
  id: string;
  alias: string;
  type: string;
  /** Optional caller-rendered context; no node or connectivity state is inferred. */
  context?: ReactNode;
}

export interface VehicleCollectionEmptyState {
  title: string;
  description: ReactNode;
}

export interface VehicleCollectionProps {
  /** Caller-supplied summaries; rendering an item does not establish authorization. */
  vehicles: readonly VehicleSummary[];
  /** Copy for the empty collection; the collection does not invent sample content. */
  emptyState: VehicleCollectionEmptyState;
  /** Accessible name for the vehicle list. */
  label: string;
  /** Caller-owned action for adding a vehicle. */
  onAddVehicle?: () => void;
  /** Caller-owned action for selecting a vehicle or opening its detail. */
  onSelectVehicle?: (vehicle: VehicleSummary) => void;
}

interface VehicleCardProps {
  vehicle: VehicleSummary;
  onSelectVehicle?: (vehicle: VehicleSummary) => void;
}

function VehicleCard({ vehicle, onSelectVehicle }: VehicleCardProps) {
  return (
    <article className={styles.card}>
      <h3 className={styles.vehicleAlias}>{vehicle.alias}</h3>
      <dl className={styles.details}>
        <div className={styles.detail}>
          <dt className={styles.detailLabel}>Tipo</dt>
          <dd className={styles.detailValue}>{vehicle.type}</dd>
        </div>
      </dl>
      {vehicle.context !== undefined && vehicle.context !== null ? (
        <div className={styles.context}>{vehicle.context}</div>
      ) : null}
      {onSelectVehicle ? (
        <div className={styles.actions}>
          <Button
            aria-label={`Ver detalle de ${vehicle.alias}`}
            onClick={() => onSelectVehicle(vehicle)}
            variant="secondary"
          >
            Ver detalle
          </Button>
        </div>
      ) : null}
    </article>
  );
}

export function VehicleCollection({
  emptyState,
  label,
  onAddVehicle,
  onSelectVehicle,
  vehicles,
}: VehicleCollectionProps) {
  if (vehicles.length === 0) {
    return (
      <ContentState
        action={
          onAddVehicle ? (
            <Button onClick={onAddVehicle}>Agregar vehículo</Button>
          ) : undefined
        }
        className={styles.emptyState}
        description={emptyState.description}
        title={emptyState.title}
      />
    );
  }

  return (
    <div className={styles.collection}>
      {onAddVehicle ? (
        <div className={styles.addAction}>
          <Button onClick={onAddVehicle}>Agregar vehículo</Button>
        </div>
      ) : null}
      <ResponsiveCollection
        getItemKey={(vehicle) => vehicle.id}
        items={vehicles}
        label={label}
        presentation="grid"
        renderItem={(vehicle) => (
          <VehicleCard
            onSelectVehicle={onSelectVehicle}
            vehicle={vehicle}
          />
        )}
      />
    </div>
  );
}
