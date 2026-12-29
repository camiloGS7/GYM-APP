import type { Metadata } from "next";
import { leerExportacion } from "@/servidor/exportar";
import { PantallaExportar } from "./pantalla-exportar";

export const metadata: Metadata = { title: "Exportar a CSV" };

export default function PaginaExportar() {
  return <PantallaExportar lectura={leerExportacion()} />;
}
