"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { diaEnBogota } from "@/lib/fechas";
import { conEntrenamiento, type Hoy } from "@/lib/hoy";
import { useMemoria } from "./memoria";
import { PantallaHoy } from "./pantalla-hoy";

// Lo que llegó de la base más lo que llevas hecho en este navegador
export function HoyEnCurso({ hoy }: { hoy: Hoy }) {
  const { enCurso, despachar } = useMemoria();
  const router = useRouter();

  useEffect(() => despachar({ tipo: "llego", hoy }), [despachar, hoy]);

  // La app puede quedarse abierta de un día para otro. Al volver a ella, si ya es otro día,
  // pide los datos de nuevo.
  useEffect(() => {
    function revisar() {
      if (!document.hidden && diaEnBogota(new Date()) !== hoy.fecha) router.refresh();
    }
    document.addEventListener("visibilitychange", revisar);
    return () => document.removeEventListener("visibilitychange", revisar);
  }, [hoy.fecha, router]);

  const esDeHoy = enCurso?.hoy.fecha === hoy.fecha;

  return (
    <PantallaHoy
      hoy={esDeHoy ? conEntrenamiento(hoy, enCurso.entrenamiento, enCurso.terminado) : hoy}
      alEmpezar={() => despachar({ tipo: "empezar", hoy })}
    />
  );
}
