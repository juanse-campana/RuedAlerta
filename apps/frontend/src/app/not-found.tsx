import Link from "next/link";
import { ContentState } from "@/components/ui/content-state";
import layoutStyles from "./error.module.css";
import styles from "./not-found.module.css";

export default function NotFound() {
  return (
    <main className={layoutStyles.page}>
      <ContentState
        action={
          <Link className={styles.homeLink} href="/">
            Volver al inicio
          </Link>
        }
        className={layoutStyles.content}
        description="La dirección que intentaste abrir no corresponde a una página disponible."
        title="Página no encontrada"
        titleElement="h1"
        tone="neutral"
      />
    </main>
  );
}
