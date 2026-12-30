import type { Metadata } from "next";
import { leerHoy } from "@/servidor/cuaderno";
import { exigirSesion } from "@/servidor/sesion";
import { Llegada } from "../llegada";
import { EntrenamientoAbierto } from "./entrenamiento-abierto";

export const metadata: Metadata = { title: "Entrenamiento" };

// Se ve el que hay en la memoria. Si abriste la app aquí, llega de la copia de este navegador o de la base.
export default function PaginaEntrenamiento() {
  return (
    <Llegada lectura="hoy" datos={exigirSesion().then(leerHoy)}>
      <EntrenamientoAbierto />
    </Llegada>
  );
}
