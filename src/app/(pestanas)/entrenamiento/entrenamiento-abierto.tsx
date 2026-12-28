"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { EstadoVacio } from "@/componentes/estado-vacio";
import { sinGuardar } from "@/lib/cola";
import { conEntrenamiento, type Hoy } from "@/lib/hoy";
import { AvisoCola } from "../aviso-cola";
import { useLlegada } from "../llegada";
import { useMemoria } from "../memoria";
import { PantallaFallo } from "../pantalla-fallo";
import { Esqueleto } from "./esqueleto";
import { PantallaEntrenamiento } from "./pantalla-entrenamiento";
import { Resumen } from "./resumen";

// El que está en la memoria. Si ya lo terminaste, su resumen.
export function EntrenamientoAbierto() {
  const { enCurso, respuesta, cola, despachar } = useMemoria();
  const router = useRouter();
  if (!enCurso) {
    if (respuesta === "fallo") return <PantallaFallo alReintentar={() => router.refresh()} />;
    return respuesta === "llego" ? <NingunoEnCurso /> : <Esqueleto />;
  }

  const { entrenamiento } = enCurso;
  const hoy = conEntrenamiento(enCurso.hoy, entrenamiento);
  if (entrenamiento.terminadoEn !== null) {
    return (
      <Resumen
        hoy={hoy}
        entrenamiento={entrenamiento}
        aviso={<AvisoCola />}
        alSeguir={() => despachar({ tipo: "retomar" })}
      />
    );
  }
  return (
    <PantallaEntrenamiento
      hoy={hoy}
      entrenamiento={entrenamiento}
      sinGuardar={sinGuardar(cola)}
      aviso={<AvisoCola />}
      despachar={despachar}
    />
  );
}

function NingunoEnCurso() {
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

// No dibuja nada: pasa a la memoria lo que llegó de la base, y de ahí sale lo que ves.
export function Retomar({ hoy }: { hoy: Hoy | null | undefined }) {
  useLlegada(hoy);
  return null;
}
