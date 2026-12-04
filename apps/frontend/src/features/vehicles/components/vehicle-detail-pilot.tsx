"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { InlineMessage } from "@/components/ui/inline-message";
import {
  StatusIndicator,
  type StatusTone,
} from "@/components/ui/status-indicator";
import { toast } from "sonner";
import {
  ArrowLeft,
  Bell,
  Bike,
  CircleHelp,
  Clock3,
  MapPin,
  Radio,
  ShieldAlert,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useState } from "react";
import styles from "./vehicle-detail-pilot.module.css";

type LocationExample = "recent" | "stale" | "unavailable";
type NodeExample = "connected" | "offline" | "unknown";
type ContactExample = "pending" | "applied";

const locationExamples: Record<
  LocationExample,
  { label: string; detail: string; icon: typeof MapPin; tone: StatusTone }
> = {
  recent: {
    label: "Actual (solo muestra)",
    detail:
      "Estado visual equivalente a una ubicación actual. No hay coordenadas ni una medición real en esta muestra.",
    icon: MapPin,
    tone: "info",
  },
  stale: {
    label: "Antigua (solo muestra)",
    detail:
      "La muestra representa un dato antiguo; no debe usarse ni presentarse como ubicación actual.",
    icon: Clock3,
    tone: "warning",
  },
  unavailable: {
    label: "No disponible (solo muestra)",
    detail:
      "Esta variante no incluye un resultado de ubicación. La causa y los tiempos de espera dependen de decisiones pendientes.",
    icon: CircleHelp,
    tone: "neutral",
  },
};

const nodeExamples: Record<
  NodeExample,
  { label: string; detail: string; icon: typeof Wifi; tone: StatusTone }
> = {
  connected: {
    label: "Conocido como conectado",
    detail:
      "Estado de conectividad de demostración. No confirma recepción de eventos ni entrega de avisos.",
    icon: Wifi,
    tone: "info",
  },
  offline: {
    label: "Conocido como desconectado",
    detail:
      "Estado de conectividad de demostración. La ubicación se selecciona por separado y no se actualiza aquí.",
    icon: WifiOff,
    tone: "warning",
  },
  unknown: {
    label: "Estado desconocido",
    detail:
      "La muestra no permite concluir si el nodo está conectado o desconectado.",
    icon: CircleHelp,
    tone: "neutral",
  },
};

export function VehicleDetailPilot() {
  const [location, setLocation] = useState<LocationExample>("stale");
  const [node, setNode] = useState<NodeExample>("offline");
  const [contacts, setContacts] = useState<ContactExample>("pending");

  const locationExample = locationExamples[location];
  const LocationIcon = locationExample.icon;
  const nodeExample = nodeExamples[node];
  const NodeIcon = nodeExample.icon;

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

        <header className={styles.heading}>
          <p className={styles.eyebrow}>Detalle de vehículo · piloto visual</p>
          <h1>Un mismo detalle, estados distintos</h1>
          <p className={styles.intro}>
            Explora cómo se separan ubicación, conectividad del nodo, contactos y
            resultado de un aviso sin depender del color ni inventar información.
          </p>
        </header>

        <aside aria-label="Aviso de demostración" className={styles.demoNotice}>
          <ShieldAlert aria-hidden="true" size={22} />
          <div>
            <strong>DEMO VISUAL · NO OPERATIVA</strong>
            <p>
              Todos los estados son ficticios. Esta página no consulta servicios,
              no muestra coordenadas ni contactos y no envía solicitudes o avisos.
              No usar para emergencias.
            </p>
          </div>
        </aside>

        <section aria-labelledby="vehicle-heading" className={styles.vehicleCard}>
          <div className={styles.vehicleIcon} aria-hidden="true">
            <Bike size={25} />
          </div>
          <div className={styles.vehicleIdentity}>
            <p className={styles.cardEyebrow}>Vehículo de demostración</p>
            <h2 id="vehicle-heading">Alias y datos de identidad omitidos</h2>
            <p>No hay un vehículo real asociado a esta página.</p>
          </div>
          <span className={styles.sampleTag}>Solo ejemplo</span>
        </section>

        <p className={styles.independenceNote}>
          Los controles cambian ejemplos locales de forma independiente. Sus
          combinaciones sirven para revisar la interfaz; no representan una
          sesión ni un estado coherente de un sistema en producción.
        </p>

        <div className={styles.contentGrid}>
          <section aria-labelledby="location-heading" className={styles.card}>
            <div className={styles.sectionHeading}>
              <span className={styles.sectionIcon} aria-hidden="true">
                <MapPin size={20} />
              </span>
              <div>
                <p className={styles.cardEyebrow}>Ubicación</p>
                <h2 id="location-heading">Vigencia del dato</h2>
              </div>
            </div>

            <fieldset className={styles.fieldset}>
              <legend>Cambiar ejemplo de ubicación</legend>
              <div
                aria-label="Variantes de ubicación"
                className={styles.choiceGroup}
                role="group"
              >
                {Object.entries(locationExamples).map(([key, example]) => (
                  <Button
                    aria-pressed={location === key}
                    className={styles.choiceButton}
                    key={key}
                    onClick={() => setLocation(key as LocationExample)}
                    variant={location === key ? "primary" : "secondary"}
                  >
                    {example.label.replace(" (solo muestra)", "")}
                  </Button>
                ))}
              </div>
            </fieldset>

            <InlineMessage aria-live="polite" tone={locationExample.tone}>
              <LocationIcon aria-hidden="true" size={19} />
              <div>
                <StatusIndicator tone={locationExample.tone}>
                  {locationExample.label}
                </StatusIndicator>
                <p>{locationExample.detail}</p>
              </div>
            </InlineMessage>
            <p className={styles.helperText}>
              La política de vigencia, precisión y respuesta tardía aún no está
              definida. Esta selección no fija esos criterios.
            </p>
          </section>

          <section aria-labelledby="node-heading" className={styles.card}>
            <div className={styles.sectionHeading}>
              <span className={styles.sectionIcon} aria-hidden="true">
                <Radio size={20} />
              </span>
              <div>
                <p className={styles.cardEyebrow}>Nodo</p>
                <h2 id="node-heading">Conectividad conocida</h2>
              </div>
            </div>

            <fieldset className={styles.fieldset}>
              <legend>Cambiar ejemplo de conectividad</legend>
              <div
                aria-label="Variantes del nodo"
                className={styles.choiceGroup}
                role="group"
              >
                {Object.entries(nodeExamples).map(([key, example]) => (
                  <Button
                    aria-pressed={node === key}
                    className={styles.choiceButton}
                    key={key}
                    onClick={() => setNode(key as NodeExample)}
                    variant={node === key ? "primary" : "secondary"}
                  >
                    {example.label}
                  </Button>
                ))}
              </div>
            </fieldset>

            <InlineMessage aria-live="polite" tone={nodeExample.tone}>
              <NodeIcon aria-hidden="true" size={19} />
              <div>
                <StatusIndicator tone={nodeExample.tone}>
                  {nodeExample.label}
                </StatusIndicator>
                <p>{nodeExample.detail}</p>
              </div>
            </InlineMessage>
            <p className={styles.helperText}>
              La conexión del navegador tampoco se deduce de este estado del
              nodo. No hay canal en vivo en este piloto.
            </p>
          </section>

          <section aria-labelledby="contacts-heading" className={styles.card}>
            <div className={styles.sectionHeading}>
              <span className={styles.sectionIcon} aria-hidden="true">
                <Radio size={20} />
              </span>
              <div>
                <p className={styles.cardEyebrow}>Contactos</p>
                <h2 id="contacts-heading">Guardado y aplicación</h2>
              </div>
            </div>

            <p className={styles.bodyText}>
              Selección de contactos de ejemplo; nombres y teléfonos omitidos.
            </p>
            <fieldset className={styles.fieldset}>
              <legend>Cambiar ejemplo de sincronización</legend>
              <div
                aria-label="Variantes de sincronización"
                className={styles.choiceGroup}
                role="group"
              >
                <Button
                  aria-pressed={contacts === "pending"}
                  className={styles.choiceButton}
                  onClick={() => setContacts("pending")}
                  variant={contacts === "pending" ? "primary" : "secondary"}
                >
                  Pendiente
                </Button>
                <Button
                  aria-pressed={contacts === "applied"}
                  className={styles.choiceButton}
                  onClick={() => setContacts("applied")}
                  variant={contacts === "applied" ? "primary" : "secondary"}
                >
                  Aplicada
                </Button>
              </div>
            </fieldset>

            <InlineMessage
              aria-live="polite"
              tone={contacts === "pending" ? "warning" : "info"}
            >
              <Radio aria-hidden="true" size={19} />
              <div>
                <StatusIndicator
                  tone={contacts === "pending" ? "warning" : "info"}
                >
                  {contacts === "pending"
                    ? "Guardada en el ejemplo · pendiente de aplicación"
                    : "Aplicación confirmada en el ejemplo"}
                </StatusIndicator>
                <p>
                  {contacts === "pending"
                    ? "Un nodo podría conservar una lista anterior hasta confirmar el cambio."
                    : "Esta confirmación es ficticia; ninguna lista se envió a un nodo."}
                </p>
              </div>
            </InlineMessage>
          </section>

          <section aria-labelledby="event-heading" className={styles.card}>
            <div className={styles.sectionHeading}>
              <span className={styles.sectionIcon} aria-hidden="true">
                <Bell size={20} />
              </span>
              <div>
                <p className={styles.cardEyebrow}>Evento y aviso</p>
                <h2 id="event-heading">Evidencia por separado</h2>
              </div>
            </div>

            <ol className={styles.evidenceList}>
              <li>
                <span className={styles.evidenceMarker} aria-hidden="true" />
                <div>
                  <strong>Registro presente en el ejemplo</strong>
                  <p>No se creó ni consultó un evento real.</p>
                </div>
              </li>
              <li>
                <span className={styles.evidenceMarker} aria-hidden="true" />
                <div>
                  <strong>Intento de notificación: simulado por Wi-Fi</strong>
                  <p>La muestra no ejecuta SMS celular, correo ni llamadas.</p>
                </div>
              </li>
              <li className={styles.unknownEvidence}>
                <CircleHelp aria-hidden="true" size={18} />
                <div>
                  <StatusIndicator tone="neutral">
                    Entrega del aviso: desconocida
                  </StatusIndicator>
                  <p>Un intento no prueba recepción o entrega.</p>
                </div>
              </li>
            </ol>
          </section>
        </div>

        <footer className={styles.footerNote}>
          <ShieldAlert aria-hidden="true" size={18} />
          <div className={styles.footerContent}>
            <p>
              La interfaz de demostración no es un servicio de emergencia. No hay
              acciones de producto, peticiones HTTP, conexión MQTT ni datos reales.
            </p>
            <Button
              onClick={() =>
                toast.info("Ejemplo visual de aviso", {
                  description:
                    "Este mensaje es ficticio y solo muestra el estilo visual; no corresponde a un evento ni confirma la entrega de un aviso.",
                })
              }
              variant="secondary"
            >
              Mostrar ejemplo visual
            </Button>
          </div>
        </footer>
      </div>
    </main>
  );
}
