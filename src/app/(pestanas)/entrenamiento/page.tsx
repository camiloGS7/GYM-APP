import { Suspense } from "react";
import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import { leerHoy } from "@/servidor/hoy";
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
  return <Retomar hoy={await leerHoy().catch(noRespondio)} />;
}

// Que la base falle un momento no te saca del entrenamiento: sigues con el que tienes abierto.
function noRespondio(error: unknown) {
  unstable_rethrow(error); // sin sesión, Next.js te está llevando a Entrar
  console.error(error);
  return undefined;
}
