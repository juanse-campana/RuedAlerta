"use client";

import { SelectField } from "./select-field";

/** A caller-provided option; values should be unique within the option list. */
export interface ContextSelectorOption {
  label: string;
  value: string;
}

export interface ContextSelectorProps {
  description?: string;
  disabled?: boolean;
  label: string;
  onValueChange: (value: string) => void;
  options: readonly ContextSelectorOption[];
  placeholder?: string;
  required?: boolean;
  value: string;
}

/**
 * Controlled presentation only: callers own the options, value, and authorization.
 * A provided placeholder renders an empty-valued option; `required` delegates
 * empty-value validation to the native select.
 */
export function ContextSelector({
  description,
  disabled,
  label,
  onValueChange,
  options,
  placeholder,
  required,
  value,
}: ContextSelectorProps) {
  return (
    <SelectField
      disabled={disabled}
      label={label}
      description={description}
      required={required}
      value={value}
      onChange={(event) => onValueChange(event.currentTarget.value)}
    >
      {placeholder !== undefined ? (
        <option value="">{placeholder}</option>
      ) : null}
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </SelectField>
  );
}
