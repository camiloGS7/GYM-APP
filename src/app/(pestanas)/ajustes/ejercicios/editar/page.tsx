import type { Metadata } from "next";
import { EditarEjercicio } from "./editar-ejercicio";

export const metadata: Metadata = { title: "Editar ejercicio" };

export default function PaginaEditarEjercicio() {
  return <EditarEjercicio />;
}
