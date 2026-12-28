"use client";

import type { ReactNode } from "react";
import { conMayuscula, escribirFecha } from "@/lib/formato";
import type { Fecha } from "@/lib/fechas";
import { Volver } from "../volver";
import { useHistorial } from "./datos";
import { CALENDARIO } from "./rutas";

type Props = {
  fecha: Fecha;
  Titulo?: "h1" | "h2";
  volver?: ReactNode; // si no es al calendario
  children: ReactNode;
};

export function Encabezado({ fecha, Titulo = "h1", volver, children }: Props) {
  const { hoy } = useHistorial();
  return (
    <header>
      {volver ?? (
        <Volver a={CALENDARIO} soloTelefono>
          Historial
        </Volver>
      )}
      <Titulo>{conMayuscula(escribirFecha(fecha, hoy))}</Titulo>
      <p className="apoyo">{children}</p>
    </header>
  );
}
