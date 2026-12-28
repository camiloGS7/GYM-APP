"use client";

import { startTransition } from "react";
import { conEntrenamiento, esElMismoDia, type Hoy } from "@/lib/hoy";
import { AvisoCola } from "./aviso-cola";
import { useLlegada } from "./llegada";
import { useMemoria } from "./memoria";
import { PantallaHoy } from "./pantalla-hoy";

export function HoyEnCurso({ hoy }: { hoy: Hoy }) {
  const { enCurso, despachar } = useMemoria();
  useLlegada(hoy);

  // Lo que llevas en este navegador va por delante de lo que llegó de la base.
  const entrenamiento = enCurso && esElMismoDia(enCurso.hoy, hoy) ? enCurso.entrenamiento : hoy.entrenamiento;

  return (
    <PantallaHoy
      hoy={conEntrenamiento(hoy, entrenamiento)}
      aviso={<AvisoCola />}
      alEmpezar={() => despachar({ tipo: "empezar", hoy, ahora: new Date().toISOString() })}
      // En la misma transición que el cambio de pantalla, para que no se vea un paso intermedio
      alRetomar={() => startTransition(() => despachar({ tipo: "retomar" }))}
    />
  );
}
