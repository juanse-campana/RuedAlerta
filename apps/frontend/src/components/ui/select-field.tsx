import { useId } from "react";
import type { SelectHTMLAttributes } from "react";
import styles from "./select-field.module.css";

export interface SelectFieldProps
  extends SelectHTMLAttributes<HTMLSelectElement> {
  description?: string;
  error?: string;
  label: string;
}

export function SelectField({
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  children,
  className,
  description,
  disabled = false,
  error,
  id,
  label,
  required = false,
  ...selectProps
}: SelectFieldProps) {
  const generatedId = useId();
  const selectId = id ?? `select-field-${generatedId}`;
  const descriptionId = `${selectId}-description`;
  const errorId = `${selectId}-error`;
  const describedBy = [
    ariaDescribedBy,
    description ? descriptionId : "",
    error ? errorId : "",
  ]
    .filter(Boolean)
    .join(" ");
  const classes = [styles.select, className].filter(Boolean).join(" ");

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={selectId}>
        {label}
        {required ? (
          <span aria-hidden="true" className={styles.requiredMark}>
            *
          </span>
        ) : null}
      </label>
      <select
        {...selectProps}
        aria-describedby={describedBy || undefined}
        aria-invalid={error ? true : ariaInvalid}
        className={classes}
        disabled={disabled}
        id={selectId}
        required={required}
      >
        {children}
      </select>
      {description ? (
        <span className={styles.description} id={descriptionId}>
          {description}
        </span>
      ) : null}
      {error ? (
        <span className={styles.error} id={errorId}>
          {error}
        </span>
      ) : null}
    </div>
  );
}
