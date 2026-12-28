"use client";

import { startTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EstadoVacio } from "@/componentes/estado-vacio";
import { sinGuardar } from "@/lib/cola";
import { conEntrenamiento, type Hoy } from "@/lib/hoy";
import { AvisoCola } from "../aviso-cola";
import { useLlegada } from "../llegada";
import { useMemoria } from "../memoria";
import { Esqueleto } from "./esqueleto";
import { PantallaEntrenamiento } from "./pantalla-entrenamiento";

// El que está en la memoria, si no lo has terminado
function useAbierto() {
  const { enCurso } = useMemoria();
  return enCurso?.entrenamiento.terminadoEn === null ? enCurso : null;
}

export function EntrenamientoAbierto() {
  const { cola, despachar } = useMemoria();
  const abierto = useAbierto();
  const router = useRouter();
  if (!abierto) return null;

  function terminar() {
    // Las dos cosas en la misma transición, para que no se vea un paso intermedio.
    startTransition(() => {
      despachar({ tipo: "terminar", ahora: new Date().toISOString() });
      router.replace("/");
    });
  }

  const { hoy, entrenamiento } = abierto;
  return (
    <PantallaEntrenamiento
      hoy={conEntrenamiento(hoy, entrenamiento)}
      entrenamiento={entrenamiento}
      sinGuardar={sinGuardar(cola)}
      aviso={<AvisoCola />}
      despachar={despachar}
      alTerminar={terminar}
    />
  );
}

export function CargandoEntrenamiento() {
  return useAbierto() ? null : <Esqueleto />;
}

// Lo que llegó de la base pasa a la memoria y lo dibuja EntrenamientoAbierto. Aquí solo queda qué decir
// cuando no hay ninguno.
export function Retomar({ hoy }: { hoy: Hoy | null }) {
  const memoria = useMemoria();
  const abierto = useAbierto();
  useLlegada(hoy);
  if (abierto) return null;

  const enCamino = hoy?.entrenamiento?.terminadoEn === null && (memoria.hoy?.leidoEn ?? 0) < hoy.leidoEn;
  if (enCamino) return <Esqueleto />;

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
