import type { Metadata } from "next";
import { Semana } from "./rutina/semana";

export const metadata: Metadata = { title: "Ajustes" };

// En el teléfono solo se ve el menú, que está en el marco.
export default function PaginaAjustes() {
  return <Semana Titulo="h2" />;
}
