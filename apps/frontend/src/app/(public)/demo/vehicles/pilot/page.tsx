import type { Metadata } from "next";
import { VehicleDetailPilot } from "@/features/vehicles/components/vehicle-detail-pilot";

export const metadata: Metadata = {
  title: "Piloto visual S-04 | RuedAlerta",
  description:
    "Muestra local de estados de detalle de vehículo; no consulta servicios ni representa datos reales.",
};

export default function VehicleDetailPilotPage() {
  return <VehicleDetailPilot />;
}
