import type { Metadata } from "next";
import { NuevoEjercicio } from "./nuevo-ejercicio";

export const metadata: Metadata = { title: "Nuevo ejercicio" };

export default function PaginaNuevoEjercicio() {
  return <NuevoEjercicio />;
}
