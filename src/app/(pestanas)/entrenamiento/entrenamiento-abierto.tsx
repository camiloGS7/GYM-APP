"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { EstadoVacio } from "@/componentes/estado-vacio";
import { sinGuardar } from "@/lib/cola";
import { marcasAntesDe, ultimaVezDe, type Cuaderno } from "@/lib/cuaderno";
import { conEntrenamiento } from "@/lib/hoy";
import { recordsDe, type Marcas } from "@/lib/marcas";
import { Agua } from "../agua";
import { AvisoDelDia } from "../aviso-cola";
import { useLlegada } from "../llegada";
import { useMemoria } from "../memoria";
import { PantallaFallo } from "../pantalla-fallo";
import { Esqueleto } from "./esqueleto";
import { PantallaEntrenamiento } from "./pantalla-entrenamiento";
import { Resumen } from "./resumen";

// El que está en la memoria. Si ya lo terminaste, su resumen.
export function EntrenamientoAbierto() {
  const { enCurso, cuaderno, respuesta, cola, despachar } = useMemoria();
  const router = useRouter();
  if (!enCurso) {
    if (respuesta === "fallo") return <PantallaFallo alReintentar={() => router.refresh()} />;
    return respuesta === "espera" ? <Esqueleto /> : <NingunoEnCurso />;
  }

  const { entrenamiento } = enCurso;
  const hoy = conEntrenamiento(enCurso.hoy, entrenamiento);
  // Sin lo de antes no hay con qué comparar: no anuncia récords que quizá no lo son.
  const marcas: Marcas = cuaderno ? marcasAntesDe(cuaderno, hoy.fecha) : new Map();
  // En el teléfono se anota en Hoy: aquí el sitio es para las series.
  const agua = cuaderno && (
    <div className="solo-escritorio">
      <Agua {...cuaderno.agua} hoy={hoy} />
    </div>
  );
  if (entrenamiento.terminadoEn !== null) {
    return (
      <Resumen
        hoy={hoy}
        entrenamiento={entrenamiento}
        records={recordsDe(entrenamiento, marcas)}
        ultima={cuaderno ? ultimaVezDe(cuaderno, entrenamiento.nombre, hoy.fecha) : undefined}
        aviso={<AvisoDelDia />}
        agua={agua}
        alSeguir={() => despachar({ tipo: "retomar" })}
      />
    );
  }
  return (
    <PantallaEntrenamiento
      hoy={hoy}
      entrenamiento={entrenamiento}
      marcas={marcas}
      sinGuardar={sinGuardar(cola)}
      aviso={<AvisoDelDia />}
      agua={agua}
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
export function Retomar({ cuaderno }: { cuaderno: Cuaderno | null | undefined }) {
  useLlegada(cuaderno);
  return null;
}
