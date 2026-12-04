import type { ButtonHTMLAttributes, ReactNode } from "react";
import styles from "./button.module.css";

export type ButtonVariant = "primary" | "secondary" | "destructive";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  isProcessing?: boolean;
  variant?: ButtonVariant;
}

export function Button({
  "aria-busy": ariaBusy,
  children,
  className,
  disabled = false,
  isProcessing = false,
  type = "button",
  variant = "primary",
  ...buttonProps
}: ButtonProps) {
  const classes = [
    styles.button,
    styles[variant],
    isProcessing ? styles.processing : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      {...buttonProps}
      aria-busy={isProcessing ? true : ariaBusy}
      className={classes}
      disabled={disabled || isProcessing}
      type={type}
    >
      {isProcessing ? <span aria-hidden="true" className={styles.spinner} /> : null}
      <span className={styles.label}>{children}</span>
    </button>
  );
}
