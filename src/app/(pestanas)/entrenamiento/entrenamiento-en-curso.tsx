"use client";

import { startTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EstadoVacio } from "@/componentes/estado-vacio";
import { conEntrenamiento } from "@/lib/hoy";
import { useMemoria } from "../memoria";
import { PantallaEntrenamiento } from "./pantalla-entrenamiento";

export function EntrenamientoEnCurso() {
  const { enCurso, despachar } = useMemoria();
  const router = useRouter();

  if (!enCurso || enCurso.terminado) {
    return (
      <main className="pantalla">
        <h1>Entrenamiento</h1>
        <EstadoVacio
          icono="pesa"
          titulo="No tienes ninguno en curso"
          accion={
            <Link href="/" className="boton pulsable">
              Ir a Hoy
            </Link>
          }
        >
          Los entrenamientos se empiezan desde Hoy.
        </EstadoVacio>
      </main>
    );
  }

  function terminar() {
    // Las dos cosas en la misma transición, para que no se vea un paso intermedio.
    startTransition(() => {
      despachar({ tipo: "terminar" });
      router.replace("/");
    });
  }

  const { hoy, entrenamiento, terminado } = enCurso;
  return (
    <PantallaEntrenamiento
      hoy={conEntrenamiento(hoy, entrenamiento, terminado)}
      entrenamiento={entrenamiento}
      despachar={despachar}
      alTerminar={terminar}
    />
  );
}
