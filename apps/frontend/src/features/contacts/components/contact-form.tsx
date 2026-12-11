"use client";

import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import styles from "./contact-form.module.css";

/** Raw browser form values; this is not an API request shape. */
export interface ContactFormValues {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  nationalId: string;
}

export interface ContactFormProps {
  onSubmit: (values: ContactFormValues) => void;
  isSubmitting?: boolean;
}

function readStringField(formData: FormData, name: keyof ContactFormValues): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export function ContactForm({
  onSubmit,
  isSubmitting = false,
}: ContactFormProps) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);
    onSubmit({
      firstName: readStringField(formData, "firstName"),
      lastName: readStringField(formData, "lastName"),
      email: readStringField(formData, "email"),
      phone: readStringField(formData, "phone"),
      nationalId: readStringField(formData, "nationalId"),
    });
  }

  return (
    <form
      aria-busy={isSubmitting || undefined}
      className={styles.form}
      onSubmit={handleSubmit}
    >
      <fieldset className={styles.fields} disabled={isSubmitting}>
        <legend className={styles.legend}>Datos de contacto</legend>

        <div className={styles.fieldGrid}>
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
          <TextField
            autoComplete="email"
            label="Correo electrónico"
            name="email"
            required
            type="email"
          />
          <TextField
            autoComplete="tel"
            label="Teléfono"
            name="phone"
            required
            type="tel"
          />
          <TextField
            label="Cédula (opcional)"
            name="nationalId"
            type="text"
          />
        </div>
      </fieldset>

      <p className={styles.boundaryNote}>
        Este formulario entrega los valores del navegador al componente que lo
        integra; no los guarda por sí mismo.
      </p>

      <div className={styles.actions}>
        <Button isProcessing={isSubmitting} type="submit">
          Enviar
        </Button>
      </div>
    </form>
  );
}
