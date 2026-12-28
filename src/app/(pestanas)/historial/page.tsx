import type { Metadata } from "next";
import { leerUltimoDia } from "@/servidor/historial";
import { UltimoDia } from "./dia/pantalla-dia";

export const metadata: Metadata = { title: "Historial" };

// El calendario está en el marco. En escritorio, al lado va el último día que entrenaste.
export default function PaginaHistorial() {
  return <UltimoDia lectura={leerUltimoDia()} />;
}
