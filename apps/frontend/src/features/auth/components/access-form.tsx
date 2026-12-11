"use client";

import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import styles from "./access-form.module.css";

export type AccessFormMode = "login" | "register" | "recovery";

/** Raw browser values; this is not an API request or authentication contract. */
export type AccessFormValues =
  | { mode: "login"; email: string; password: string }
  | {
      mode: "register";
      firstName: string;
      lastName: string;
      email: string;
      phone: string;
      nationalId: string;
      password: string;
    }
  | { mode: "recovery"; email: string };

export interface AccessFormProps {
  /** Selects which access form is presented; the component does not change modes. */
  mode: AccessFormMode;
  onSubmit: (values: AccessFormValues) => void;
  isSubmitting?: boolean;
}

function readStringField(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export function AccessForm({ mode, onSubmit, isSubmitting = false }: AccessFormProps) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);

    if (mode === "login") {
      onSubmit({
        mode,
        email: readStringField(formData, "email"),
        password: readStringField(formData, "password"),
      });
      return;
    }

    if (mode === "register") {
      onSubmit({
        mode,
        firstName: readStringField(formData, "firstName"),
        lastName: readStringField(formData, "lastName"),
        email: readStringField(formData, "email"),
        phone: readStringField(formData, "phone"),
        nationalId: readStringField(formData, "nationalId"),
        password: readStringField(formData, "password"),
      });
      return;
    }

    onSubmit({
      mode,
      email: readStringField(formData, "email"),
    });
  }

  const isRegistration = mode === "register";
  const includesPassword = mode !== "recovery";

  return (
    <form
      aria-busy={isSubmitting || undefined}
      className={styles.form}
      onSubmit={handleSubmit}
    >
      <fieldset className={styles.fields} disabled={isSubmitting}>
        <legend className={styles.legend}>
          {mode === "login"
            ? "Iniciar sesión"
            : mode === "register"
              ? "Crear cuenta"
              : "Recuperar contraseña"}
        </legend>

        <div className={styles.fieldGrid}>
          {isRegistration ? (
            <>
              <TextField
                autoComplete="given-name"
                label="Nombres"
                name="firstName"
                required
                type="text"
              />
              <TextField
                autoComplete="family-name"
                label="Apellidos"
                name="lastName"
                required
                type="text"
              />
            </>
          ) : null}

          <TextField
            autoComplete="email"
            label="Correo electrónico"
            name="email"
            required
            type="email"
          />

          {isRegistration ? (
            <>
              <TextField
                autoComplete="tel"
                label="Teléfono"
                name="phone"
                required
                type="tel"
              />
              <TextField
                inputMode="numeric"
                label="Cédula (opcional)"
                maxLength={10}
                name="nationalId"
                type="text"
              />
            </>
          ) : null}

          {includesPassword ? (
            <TextField
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              label="Contraseña"
              name="password"
              required
              type="password"
            />
          ) : null}
        </div>
      </fieldset>

      <div className={styles.actions}>
        <Button isProcessing={isSubmitting} type="submit">
          {mode === "login"
            ? "Iniciar sesión"
            : mode === "register"
              ? "Crear cuenta"
              : "Solicitar recuperación"}
        </Button>
      </div>
    </form>
  );
}
