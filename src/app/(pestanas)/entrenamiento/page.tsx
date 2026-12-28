import { Suspense } from "react";
import type { Metadata } from "next";
import { leerHoy } from "@/servidor/hoy";
import { CargandoEntrenamiento, EntrenamientoAbierto, Retomar } from "./entrenamiento-abierto";

export const metadata: Metadata = { title: "Entrenamiento" };

// El que tienes en la memoria aparece al instante. Si abriste la app aquí, vuelve de la base.
export default function PaginaEntrenamiento() {
  return (
    <>
      <EntrenamientoAbierto />
      <Suspense fallback={<CargandoEntrenamiento />}>
        <Guardado />
      </Suspense>
    </>
  );
}

async function Guardado() {
  return <Retomar hoy={await leerHoy()} />;
}
