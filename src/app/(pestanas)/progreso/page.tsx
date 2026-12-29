import type { Metadata } from "next";
import { leerProgreso } from "@/servidor/progreso";
import { PantallaProgreso } from "./pantalla-progreso";

export const metadata: Metadata = { title: "Progreso" };

// Entrega la lectura como promesa, igual que el Historial: el título aparece de una vez y las gráficas, cuando
// responde la base.
export default function PaginaProgreso() {
  return <PantallaProgreso lectura={leerProgreso()} />;
}
