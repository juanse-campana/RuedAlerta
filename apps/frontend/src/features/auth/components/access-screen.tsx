"use client";

import { useId, useState, type ReactNode } from "react";
import { InlineMessage } from "@/components/ui/inline-message";
import { PageHeader } from "@/components/layout/page-header";
import {
  AccessForm,
  type AccessFormMode,
  type AccessFormValues,
} from "./access-form";
import styles from "./access-screen.module.css";

const modeOptions: ReadonlyArray<{ mode: AccessFormMode; label: string }> = [
  { mode: "login", label: "Iniciar sesión" },
  { mode: "register", label: "Crear cuenta" },
  { mode: "recovery", label: "Recuperar contraseña" },
];

export interface AccessScreenProps {
  /** The caller chooses the initial presentation mode; subsequent choices stay local. */
  initialMode: AccessFormMode;
  onSubmit: (values: AccessFormValues) => void;
  isSubmitting?: boolean;
  /** Neutral content supplied by the caller; its message and accessibility semantics stay caller-owned. */
  notice?: ReactNode;
}

export function AccessScreen({
  initialMode,
  isSubmitting = false,
  notice,
  onSubmit,
}: AccessScreenProps) {
  const [mode, setMode] = useState(initialMode);
  const selectorId = useId();
  const groupName = `${selectorId}-access-mode`;

  return (
    <div className={styles.screen}>
      <PageHeader title="Acceso a tu cuenta" />

      <fieldset
        className={styles.modeSelector}
        disabled={isSubmitting}
      >
        <legend className={styles.modeLegend}>Elige una opción</legend>
        <div className={styles.modeOptions}>
          {modeOptions.map((option) => {
            const inputId = `${selectorId}-${option.mode}`;

            return (
              <label className={styles.modeOption} htmlFor={inputId} key={option.mode}>
                <input
                  checked={mode === option.mode}
                  id={inputId}
                  name={groupName}
                  onChange={() => setMode(option.mode)}
                  type="radio"
                  value={option.mode}
                />
                <span>{option.label}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {notice !== undefined && notice !== null ? (
        <InlineMessage className={styles.notice} tone="neutral">
          {notice}
        </InlineMessage>
      ) : null}

      {/* Remount the native fields on mode changes so one mode's values cannot appear in another. */}
      <AccessForm
        key={mode}
        isSubmitting={isSubmitting}
        mode={mode}
        onSubmit={onSubmit}
      />
    </div>
  );
}
