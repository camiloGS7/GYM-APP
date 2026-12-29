import { Suspense } from "react";
import type { Metadata } from "next";
import { abrirCuaderno } from "@/servidor/cuaderno";
import { EntrenamientoAbierto, Retomar } from "./entrenamiento-abierto";

export const metadata: Metadata = { title: "Entrenamiento" };

// El que tienes en la memoria aparece al instante. Si abriste la app aquí, llega de la copia de este navegador o
// de la base.
export default function PaginaEntrenamiento() {
  return (
    <>
      <EntrenamientoAbierto />
      <Suspense fallback={null}>
        <Guardado />
      </Suspense>
    </>
  );
}

async function Guardado() {
  return <Retomar cuaderno={(await abrirCuaderno())?.cuaderno} />;
}
