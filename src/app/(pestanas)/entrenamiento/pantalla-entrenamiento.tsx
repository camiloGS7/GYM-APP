"use client";

import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { MotionConfig } from "motion/react";
import { Icono } from "@/componentes/icono";
import {
  contarSeries,
  cuantasSeries,
  estaCompleto,
  type Accion,
  type Entrenamiento,
} from "@/lib/entrenamiento";
import type { Hoy } from "@/lib/hoy";
import { CabeceraDia, Columnas } from "../marco-dia";
import { EjercicioActual } from "./ejercicio-actual";
import { HojaCambiar } from "./hoja-cambiar";
import { HojaNotas } from "./hoja-notas";
import { HojaTerminar } from "./hoja-terminar";
import { Panel } from "./panel";
import estilos from "./pantalla-entrenamiento.module.css";

type Props = {
  hoy: Hoy;
  entrenamiento: Entrenamiento;
  sinGuardar: Set<string>; // los id de las series que la base todavía no tiene
  aviso: ReactNode;
  agua: ReactNode;
  despachar: (accion: Accion) => void;
};

export function PantallaEntrenamiento({ hoy, entrenamiento, sinGuardar, aviso, agua, despachar }: Props) {
  const { nombre, ejercicios, actual, descanso } = entrenamiento;
  const ejercicio = ejercicios[actual];
  const { hechas, total } = contarSeries(entrenamiento);
  const [abierta, setAbierta] = useState<"cambiar" | "notas" | "terminar" | null>(null);
  const titulo = useRef<HTMLHeadingElement>(null);

  const cerrar = () => setAbierta(null);
  const terminar = () => despachar({ tipo: "terminar", ahora: new Date().toISOString() });

  return (
    <MotionConfig reducedMotion="user">
      <main className={`${estilos.pantalla} pantalla`}>
        <div className="solo-escritorio">
          <CabeceraDia hoy={hoy} titulo={nombre} />
        </div>

        <Columnas agua={agua} racha={hoy.racha}>
          <section className={estilos.sesion} aria-label="Entrenamiento">
            <header className={estilos.cabecera}>
              <h1 className="oculto solo-telefono">{nombre}</h1>
              <div className={estilos.barra}>
                <Link href="/" className={`${estilos.volver} pulsable`} aria-label="Volver a Hoy sin terminar">
                  <Icono nombre="abajo" />
                </Link>
                <p className="apoyo">
                  Ejercicio {actual + 1} de {ejercicios.length}
                </p>
                <button type="button" className="pulsable" onClick={() => setAbierta("terminar")}>
                  Terminar
                </button>
              </div>
              <div className={estilos.avance} aria-hidden="true">
                {ejercicios.map((ejercicio) => (
                  <span
                    key={ejercicio.id}
                    style={{ "--parte": ejercicio.hechas.length / cuantasSeries(ejercicio) } as CSSProperties}
                  />
                ))}
              </div>
              {/* Lo mismo que la barra. Los lectores de pantalla lo leen cada vez que cambia */}
              <p className="oculto" role="status">
                {hechas} de {total} series hechas. {ejercicio.nombre}.{" "}
                {descanso ? "Descansa." : !estaCompleto(ejercicio) && `Sigue la serie ${ejercicio.hechas.length + 1}.`}
              </p>
            </header>

            <div className={estilos.aviso}>{aviso}</div>
            <EjercicioActual
              entrenamiento={entrenamiento}
              sinGuardar={sinGuardar}
              titulo={titulo}
              despachar={despachar}
              alCambiar={() => setAbierta("cambiar")}
              alAnotar={() => setAbierta("notas")}
            />
            <Panel
              entrenamiento={entrenamiento}
              quieto={abierta !== null}
              despachar={despachar}
              alTerminar={terminar}
            />
          </section>
        </Columnas>

        <HojaCambiar
          abierta={abierta === "cambiar"}
          alCerrar={cerrar}
          alternativa={titulo}
          entrenamiento={entrenamiento}
          alternativas={hoy.alternativas}
          despachar={despachar}
        />
        <HojaNotas
          abierta={abierta === "notas"}
          alCerrar={cerrar}
          ejercicio={ejercicio}
          despachar={despachar}
        />
        <HojaTerminar
          abierta={abierta === "terminar"}
          alCerrar={cerrar}
          entrenamiento={entrenamiento}
          alTerminar={terminar}
        />
      </main>
    </MotionConfig>
  );
}
