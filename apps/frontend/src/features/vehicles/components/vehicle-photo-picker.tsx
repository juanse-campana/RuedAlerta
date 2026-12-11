"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import { Button } from "@/components/ui/button";
import { InlineMessage } from "@/components/ui/inline-message";
import styles from "./vehicle-photo-picker.module.css";

/* eslint-disable @next/next/no-img-element -- Previews use ephemeral browser object URLs. */

const MAX_PHOTO_COUNT = 10;
// The requirement says 10 MB but leaves decimal vs. binary units unresolved.
// Use the conservative decimal interpretation until the product contract is clarified.
const MAX_PHOTO_BYTES = 10_000_000;

const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png"]);
const ALLOWED_EXTENSIONS = new Set(["jpg", "jpeg", "png"]);

interface LocalPhoto {
  id: string;
  file: File;
  previewUrl: string;
}

interface SelectionState {
  photos: LocalPhoto[];
  primaryPhotoId: string | null;
}

interface Feedback {
  message: string;
  tone: "error" | "info";
}

/** Browser-local photo selection exposed for presentation; this is not an API or persistence contract. */
export interface VehiclePhotoSelection {
  files: readonly File[];
  primaryIndex: number | null;
}

export interface VehiclePhotoPickerProps {
  onSelectionChange?: (selection: VehiclePhotoSelection) => void;
}

function isSupportedPhoto(file: File): boolean {
  const mimeType = file.type.trim().toLowerCase();

  if (ALLOWED_MIME_TYPES.has(mimeType)) {
    return true;
  }

  if (mimeType && mimeType !== "application/octet-stream") {
    return false;
  }

  const extension = file.name.split(".").pop()?.toLowerCase();
  return extension ? ALLOWED_EXTENSIONS.has(extension) : false;
}

function pluralizePhotoCount(count: number): string {
  return count === 1 ? "1 foto" : `${count} fotos`;
}

export function VehiclePhotoPicker({
  onSelectionChange,
}: VehiclePhotoPickerProps) {
  const componentId = useId();
  const [selection, setSelection] = useState<SelectionState>({
    photos: [],
    primaryPhotoId: null,
  });
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pickerControlRef = useRef<HTMLDivElement | null>(null);
  const photoListRef = useRef<HTMLUListElement | null>(null);
  const activeObjectUrlsRef = useRef(new Set<string>());
  const nextPhotoIdRef = useRef(0);
  const pendingFocusIndexRef = useRef<number | null>(null);
  const onSelectionChangeRef = useRef(onSelectionChange);
  const { photos, primaryPhotoId } = selection;

  useEffect(() => {
    onSelectionChangeRef.current = onSelectionChange;
  }, [onSelectionChange]);

  useEffect(() => {
    const primaryIndex = photos.findIndex(
      (photo) => photo.id === primaryPhotoId,
    );

    onSelectionChangeRef.current?.({
      files: photos.map((photo) => photo.file),
      primaryIndex: primaryIndex >= 0 ? primaryIndex : null,
    });
  }, [photos, primaryPhotoId]);

  useEffect(() => {
    const focusIndex = pendingFocusIndexRef.current;
    if (focusIndex === null) {
      return;
    }

    pendingFocusIndexRef.current = null;
    const removeButtons = photoListRef.current?.querySelectorAll<HTMLButtonElement>(
      "[data-photo-remove]",
    );
    const nextButtonIndex = Math.min(focusIndex, (removeButtons?.length ?? 0) - 1);
    const nextButton = removeButtons?.item(nextButtonIndex);

    if (nextButton) {
      nextButton.focus();
      return;
    }

    pickerControlRef.current?.querySelector("button")?.focus();
  }, [photos]);

  useEffect(
    () => () => {
      for (const objectUrl of activeObjectUrlsRef.current) {
        URL.revokeObjectURL(objectUrl);
      }
      activeObjectUrlsRef.current.clear();
    },
    [],
  );

  function handleFilesSelected(event: ChangeEvent<HTMLInputElement>) {
    const selectedFiles = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";

    if (selectedFiles.length === 0) {
      return;
    }

    const additions: LocalPhoto[] = [];
    let unsupportedCount = 0;
    let oversizedCount = 0;
    let overLimitCount = 0;
    let previewFailureCount = 0;

    for (const file of selectedFiles) {
      if (!isSupportedPhoto(file)) {
        unsupportedCount += 1;
        continue;
      }

      if (file.size > MAX_PHOTO_BYTES) {
        oversizedCount += 1;
        continue;
      }

      if (photos.length + additions.length >= MAX_PHOTO_COUNT) {
        overLimitCount += 1;
        continue;
      }

      try {
        const previewUrl = URL.createObjectURL(file);
        activeObjectUrlsRef.current.add(previewUrl);
        additions.push({
          id: `${componentId}-photo-${nextPhotoIdRef.current}`,
          file,
          previewUrl,
        });
        nextPhotoIdRef.current += 1;
      } catch {
        previewFailureCount += 1;
      }
    }

    if (additions.length > 0) {
      setSelection((current) => ({
        photos: [...current.photos, ...additions],
        primaryPhotoId: current.primaryPhotoId ?? additions[0].id,
      }));
    }

    const messages: string[] = [];
    if (additions.length > 0) {
      messages.push(`Se agregaron ${pluralizePhotoCount(additions.length)}.`);
    }
    if (unsupportedCount > 0) {
      messages.push(
        `${pluralizePhotoCount(unsupportedCount)} no se agregaron: solo se admiten archivos JPEG o PNG.`,
      );
    }
    if (oversizedCount > 0) {
      messages.push(
        `${pluralizePhotoCount(oversizedCount)} no se agregaron porque superan el límite de 10 MB por archivo.`,
      );
    }
    if (overLimitCount > 0) {
      messages.push(
        `No se agregaron ${pluralizePhotoCount(overLimitCount)} porque el máximo es ${MAX_PHOTO_COUNT}.`,
      );
    }
    if (previewFailureCount > 0) {
      messages.push(
        `${pluralizePhotoCount(previewFailureCount)} no se pudieron previsualizar y no se agregaron.`,
      );
    }

    if (messages.length > 0) {
      setFeedback({
        message: messages.join(" "),
        tone:
          unsupportedCount > 0 ||
          oversizedCount > 0 ||
          overLimitCount > 0 ||
          previewFailureCount > 0
            ? "error"
            : "info",
      });
    }
  }

  function handleRemove(photo: LocalPhoto, index: number) {
    const removedPrimaryPhoto = primaryPhotoId === photo.id;
    URL.revokeObjectURL(photo.previewUrl);
    activeObjectUrlsRef.current.delete(photo.previewUrl);
    pendingFocusIndexRef.current = index;

    setSelection((current) => {
      const remainingPhotos = current.photos.filter(
        (remainingPhoto) => remainingPhoto.id !== photo.id,
      );

      return {
        photos: remainingPhotos,
        primaryPhotoId:
          current.primaryPhotoId === photo.id
            ? (remainingPhotos[0]?.id ?? null)
            : current.primaryPhotoId,
      };
    });

    if (removedPrimaryPhoto && photos.length > 1) {
      setFeedback({
        message:
          "Se eliminó la foto principal. La foto agregada más antigua que permanece seleccionada ahora es la principal.",
        tone: "info",
      });
    } else if (removedPrimaryPhoto) {
      setFeedback({
        message:
          "Se eliminó la foto principal. No quedan fotos seleccionadas ni una foto principal.",
        tone: "info",
      });
    } else {
      setFeedback({ message: "Se eliminó la foto seleccionada.", tone: "info" });
    }
  }

  return (
    <section aria-labelledby={`${componentId}-heading`} className={styles.picker}>
      <div className={styles.header}>
        <div>
          <h2 id={`${componentId}-heading`} className={styles.heading}>
            Fotos del vehículo
          </h2>
          <p className={styles.description}>
            La selección de fotos es opcional. Puedes elegir hasta {MAX_PHOTO_COUNT}.
          </p>
        </div>

        <div className={styles.pickerControl} ref={pickerControlRef}>
          <input
            accept="image/jpeg,image/png,.jpg,.jpeg,.png"
            aria-hidden="true"
            className={styles.visuallyHiddenInput}
            disabled={photos.length >= MAX_PHOTO_COUNT}
            id={`${componentId}-file-input`}
            multiple
            onChange={handleFilesSelected}
            ref={fileInputRef}
            tabIndex={-1}
            type="file"
          />
          <Button
            aria-controls={`${componentId}-file-input`}
            aria-describedby={`${componentId}-requirements`}
            disabled={photos.length >= MAX_PHOTO_COUNT}
            onClick={() => fileInputRef.current?.click()}
            variant="secondary"
          >
            Seleccionar fotos
          </Button>
        </div>
      </div>

      <p className={styles.helperText} id={`${componentId}-requirements`}>
        Solo JPEG o PNG. Máximo 10 MB por archivo; como el requisito no precisa
        si MB es decimal o binario, se aplica de forma conservadora el límite
        decimal de 10,000,000 bytes.
      </p>

      <p className={styles.selectionCount}>
        {photos.length} de {MAX_PHOTO_COUNT} fotos seleccionadas.
      </p>

      {feedback ? (
        <InlineMessage
          aria-live="polite"
          className={styles.feedback}
          role="status"
          tone={feedback.tone}
        >
          <div>
            <p>{feedback.message}</p>
          </div>
        </InlineMessage>
      ) : null}

      {photos.length === 0 ? (
        <p className={styles.emptyState}>
          Aún no has seleccionado fotos. Puedes continuar sin añadir ninguna.
        </p>
      ) : (
        <fieldset className={styles.gallery}>
          <legend>Elige una foto principal</legend>
          <ul
            aria-label="Fotos seleccionadas"
            className={styles.photoList}
            ref={photoListRef}
          >
            {photos.map((photo, index) => {
              const isPrimary = photo.id === primaryPhotoId;

              return (
                <li className={styles.photoListItem} key={photo.id}>
                  <article className={styles.photoCard}>
                    <div className={styles.previewFrame}>
                      <img
                        alt={`Vista previa de la foto ${index + 1}`}
                        className={styles.previewImage}
                        src={photo.previewUrl}
                      />
                      {isPrimary ? (
                        <span className={styles.primaryBadge}>Principal</span>
                      ) : null}
                    </div>

                    <div className={styles.photoDetails}>
                      <p className={styles.photoNumber}>Foto {index + 1}</p>
                      <label className={styles.primaryChoice}>
                        <input
                          aria-label={`Elegir la foto ${index + 1} como foto principal`}
                          checked={isPrimary}
                          name={`${componentId}-primary-photo`}
                          onChange={() =>
                            setSelection((current) => ({
                              ...current,
                              primaryPhotoId: photo.id,
                            }))
                          }
                          type="radio"
                        />
                        <span>
                          {isPrimary ? "Foto principal" : "Hacer principal"}
                        </span>
                      </label>
                      <Button
                        aria-label={`Eliminar la foto ${index + 1}`}
                        data-photo-remove
                        onClick={() => handleRemove(photo, index)}
                        variant="destructive"
                      >
                        Eliminar
                      </Button>
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        </fieldset>
      )}

      <InlineMessage className={styles.localOnlyNotice} tone="info">
        <div>
          <p>
            La selección y las vistas previas se mantienen solo en este
            navegador; no se carga ni se guarda ninguna imagen.
          </p>
          <p>
            La validación definitiva de archivos y el almacenamiento privado
            con comprobación de permisos siguen pendientes de integración en el
            servidor.
          </p>
        </div>
      </InlineMessage>
    </section>
  );
}
