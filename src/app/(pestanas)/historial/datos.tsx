"use client";

import { useCallback, type ReactNode } from "react";
import { useSelectedLayoutSegment } from "next/navigation";
import { conEnCurso, type Historial } from "@/lib/historial";
import { Llegada, useCopia } from "../llegada";
import { useMemoria } from "../memoria";

// El calendario y el día que abras usan una misma lectura de la base.
export function ProveedorHistorial({ datos, children }: { datos: Promise<Historial>; children: ReactNode }) {
  const enCalendario = useSelectedLayoutSegment() === null;
  // Las series de un día solo llegan con la página. En escritorio siempre hay uno al lado del calendario.
  const hayUnDia = useCallback(
    () => !enCalendario || window.matchMedia("(min-width: 1024px)").matches,
    [enCalendario],
  );
  return (
    <Llegada lectura="historial" datos={datos} necesitaPagina={hayUnDia}>
      {children}
    </Llegada>
  );
}

// Lo que llevas en este navegador va por delante de lo que llegó de la base.
export function useHistorial() {
  const historial = useCopia("historial");
  const { enCurso, cola } = useMemoria();
  return conEnCurso(historial, enCurso, cola);
}
