import type { Metadata } from "next";
import { EntrenamientoEnCurso } from "./entrenamiento-en-curso";

export const metadata: Metadata = { title: "Entrenamiento" };

export default function PaginaEntrenamiento() {
  return <EntrenamientoEnCurso />;
}
