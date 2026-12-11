"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import {
  VehiclePhotoPicker,
  type VehiclePhotoSelection,
} from "./vehicle-photo-picker";
import styles from "./vehicle-form.module.css";

/** Browser form values and local files; this is not an API request shape. */
export interface VehicleFormSnapshot {
  alias: string;
  vehicleType: string;
  plate: string;
  make: string;
  model: string;
  photoFiles: readonly File[];
  primaryPhotoIndex: number | null;
}

export interface VehicleFormProps {
  onSubmit: (snapshot: VehicleFormSnapshot) => void;
  onCancel?: () => void;
  isSubmitting?: boolean;
}

function readStringField(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export function VehicleForm({
  onSubmit,
  onCancel,
  isSubmitting = false,
}: VehicleFormProps) {
  const [photoSelection, setPhotoSelection] = useState<VehiclePhotoSelection>({
    files: [],
    primaryIndex: null,
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);
    onSubmit({
      alias: readStringField(formData, "alias"),
      vehicleType: readStringField(formData, "vehicleType"),
      plate: readStringField(formData, "plate"),
      make: readStringField(formData, "make"),
      model: readStringField(formData, "model"),
      photoFiles: photoSelection.files,
      primaryPhotoIndex: photoSelection.primaryIndex,
    });
  }

  return (
    <form
      aria-busy={isSubmitting || undefined}
      className={styles.form}
      onSubmit={handleSubmit}
    >
      <fieldset className={styles.fields} disabled={isSubmitting}>
        <legend className={styles.legend}>Datos del vehículo y fotos</legend>

        <div className={styles.fieldGrid}>
          <TextField label="Alias" name="alias" required type="text" />

          <SelectField
            defaultValue=""
            label="Tipo de vehículo"
            name="vehicleType"
            required
          >
            <option value="">Selecciona un tipo de vehículo</option>
            <option value="bicicleta">Bicicleta</option>
            <option value="motocicleta">Motocicleta</option>
          </SelectField>

          <TextField label="Placa (opcional)" name="plate" type="text" />
          <TextField label="Marca (opcional)" name="make" type="text" />
          <TextField label="Modelo (opcional)" name="model" type="text" />
        </div>

        <p className={styles.catalogNote}>
          Marca y modelo se recopilan como texto opcional. Este formulario no
          consulta ni modifica el catálogo compartido.
        </p>

        <VehiclePhotoPicker onSelectionChange={setPhotoSelection} />
      </fieldset>

      <p className={styles.boundaryNote}>
        Este componente solo recopila valores y fotos seleccionadas en el
        navegador. El envío, la validación de negocio y cualquier guardado
        autorizado quedan a cargo de quien lo integre.
      </p>

      <div className={styles.actions}>
        {onCancel ? (
          <Button
            disabled={isSubmitting}
            onClick={onCancel}
            type="button"
            variant="secondary"
          >
            Cancelar
          </Button>
        ) : null}
        <Button isProcessing={isSubmitting} type="submit">
          Enviar
        </Button>
      </div>
    </form>
  );
}
