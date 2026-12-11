"use client";

import "./globals.css";
import { Button } from "@/components/ui/button";
import { ContentState } from "@/components/ui/content-state";
import styles from "./error.module.css";

interface GlobalErrorProps {
  error: unknown;
  retry: () => void;
}

export default function GlobalError({ retry }: GlobalErrorProps) {
  return (
    <html lang="es">
      <body>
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
      </body>
    </html>
  );
}
