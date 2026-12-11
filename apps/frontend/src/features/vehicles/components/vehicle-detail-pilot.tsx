import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { ArrowLeft, Bike, ShieldAlert } from "lucide-react";
import styles from "./vehicle-detail-pilot.module.css";
import { VehicleDetailPilotContent } from "./vehicle-detail-pilot-content";

export function VehicleDetailPilot() {
  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <nav aria-label="Navegación de la muestra" className={styles.navigation}>
          <Link className={styles.backLink} href="/">
            <ArrowLeft aria-hidden="true" size={18} />
            Volver a RuedAlerta
          </Link>
          <span className={styles.routeLabel}>Muestra pública · S-04</span>
        </nav>

        <PageHeader
          context={
            <>
              <aside
                aria-label="Aviso de demostración"
                className={styles.demoNotice}
              >
                <ShieldAlert aria-hidden="true" size={22} />
                <div>
                  <strong>DEMO VISUAL · NO OPERATIVA</strong>
                  <p>
                    Todos los estados son ficticios. Esta página no consulta
                    servicios, no muestra coordenadas ni contactos y no envía
                    solicitudes o avisos. No usar para emergencias.
                  </p>
                </div>
              </aside>

              <section
                aria-labelledby="vehicle-heading"
                className={styles.vehicleCard}
              >
                <div className={styles.vehicleIcon} aria-hidden="true">
                  <Bike size={25} />
                </div>
                <div className={styles.vehicleIdentity}>
                  <p className={styles.cardEyebrow}>Vehículo de demostración</p>
                  <h2 id="vehicle-heading">
                    Alias y datos de identidad omitidos
                  </h2>
                  <p>No hay un vehículo real asociado a esta página.</p>
                </div>
                <span className={styles.sampleTag}>Solo ejemplo</span>
              </section>
            </>
          }
          description="Explora cómo se separan ubicación, conectividad del nodo, contactos y resultado de un aviso sin depender del color ni inventar información."
          eyebrow="Detalle de vehículo · piloto visual"
          title="Un mismo detalle, estados distintos"
        />

        <VehicleDetailPilotContent />
      </div>
    </main>
  );
}
