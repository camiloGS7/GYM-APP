"use client";

import { armarHoy, recibir, type Cuaderno } from "@/lib/cuaderno";
import { conEntrenamiento, esElMismoDia } from "@/lib/hoy";
import { Agua } from "./agua";
import { AvisoDelDia } from "./aviso-cola";
import { useLlegada } from "./llegada";
import { useMemoria } from "./memoria";
import { PantallaHoy } from "./pantalla-hoy";

// Hoy, con lo que llegó de la base
export function LlegoHoy({ cuaderno }: { cuaderno: Cuaderno }) {
  useLlegada(cuaderno);
  return <HoyEnCurso llegado={cuaderno} />;
}

// Lo que hiciste en este navegador va por delante de lo que llegó de la base.
export function HoyEnCurso({ llegado }: { llegado: Cuaderno }) {
  const { cuaderno: recordado, enCurso, cola, despachar } = useMemoria();
  const cuaderno = recibir(recordado, llegado, cola);
  const planeado = armarHoy(cuaderno);
  const abierto = enCurso && esElMismoDia(enCurso.hoy, planeado) ? enCurso.entrenamiento : planeado.entrenamiento;
  const hoy = conEntrenamiento(planeado, abierto);

  return (
    <PantallaHoy
      hoy={hoy}
      aviso={<AvisoDelDia />}
      agua={<Agua {...cuaderno.agua} hoy={hoy} />}
      alEmpezar={() => despachar({ tipo: "empezar", hoy: planeado, ahora: new Date().toISOString() })}
    />
  );
}
