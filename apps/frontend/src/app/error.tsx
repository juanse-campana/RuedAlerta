"use client";

import { Button } from "@/components/ui/button";
import { ContentState } from "@/components/ui/content-state";
import styles from "./error.module.css";

interface ErrorBoundaryProps {
  error: unknown;
  retry: () => void;
}

export default function Error({ retry }: ErrorBoundaryProps) {
  return (
    <main className={styles.page}>
      <ContentState
        action={
          <Button onClick={retry} type="button">
            Intentar de nuevo
          </Button>
        }
        className={styles.content}
        description="Ocurrió un problema al mostrar el contenido. Puedes intentar cargarlo de nuevo."
        role="alert"
        title="No se pudo cargar esta pantalla"
        titleElement="h1"
        tone="error"
      />
    </main>
  );
}
