import styles from "./page.module.css";
import Link from "next/link";

export default function Home() {
  return (
    <main className={styles.home}>
      <span aria-hidden="true" className="brand-mark" />
      <h1>RuedAlerta</h1>
      <p className={styles.description}>Prototipo visual en desarrollo.</p>
      <Link className={styles.pilotLink} href="/demo/vehicles/pilot">
        Ver muestra visual S-04
      </Link>
      <p className={styles.disclaimer}>
        La muestra usa estados ficticios y no está conectada a servicios ni a
        dispositivos. No usar para emergencias.
      </p>
    </main>
  );
}
