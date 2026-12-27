"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import { MotionConfig } from "motion/react";
import { Hoja } from "@/componentes/hoja";
import { Icono } from "@/componentes/icono";
import { contarSeries, type Accion, type Entrenamiento } from "@/lib/entrenamiento";
import { plural } from "@/lib/formato";
import type { Hoy } from "@/lib/hoy";
import { CabeceraDia, Columnas } from "../marco-dia";
import { EjercicioActual } from "./ejercicio-actual";
import { Panel } from "./panel";
import estilos from "./pantalla-entrenamiento.module.css";

type Props = {
  hoy: Hoy;
  entrenamiento: Entrenamiento;
  despachar: (accion: Accion) => void;
  alTerminar: () => void;
};

export function PantallaEntrenamiento({ hoy, entrenamiento, despachar, alTerminar }: Props) {
  const [preguntando, setPreguntando] = useState(false);
  const { nombre, ejercicios, actual } = entrenamiento;
  const { hechas, total } = contarSeries(entrenamiento);
  const [pregunta, consecuencia] = preguntar(hechas, total);

  return (
    <MotionConfig reducedMotion="user">
      <main className={`${estilos.pantalla} pantalla`}>
        <div className="solo-escritorio">
          <CabeceraDia hoy={hoy} titulo={nombre} />
        </div>

        <Columnas racha={hoy.racha}>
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
                <button type="button" className="pulsable" onClick={() => setPreguntando(true)}>
                  Terminar
                </button>
              </div>
              <div className={estilos.avance} aria-hidden="true">
                {ejercicios.map((ejercicio) => (
                  <span
                    key={ejercicio.id}
                    style={{ "--parte": ejercicio.hechas.length / ejercicio.series } as CSSProperties}
                  />
                ))}
              </div>
              {/* Lo mismo que la barra. Los lectores de pantalla lo leen cada vez que cambia */}
              <p className="oculto" role="status">
                {hechas} de {total} series hechas. {ejercicios[actual].nombre}.
              </p>
            </header>

            <EjercicioActual
              entrenamiento={entrenamiento}
              alCorregir={(posicion) => despachar({ tipo: "corregir", posicion })}
            />
            <Panel entrenamiento={entrenamiento} despachar={despachar} alTerminar={alTerminar} />
          </section>
        </Columnas>

        <Hoja abierta={preguntando} alCerrar={() => setPreguntando(false)} titulo={pregunta}>
          <p className="apoyo">{consecuencia}</p>
          <div className={estilos.opciones}>
            {hechas > 0 && (
              <button type="button" className="boton pulsable" onClick={alTerminar}>
                Terminar entrenamiento
              </button>
            )}
            <button type="button" className="boton secundario pulsable" onClick={() => setPreguntando(false)}>
              Seguir entrenando
            </button>
          </div>
        </Hoja>
      </main>
    </MotionConfig>
  );
}

function preguntar(hechas: number, total: number) {
  if (hechas === 0) {
    return ["Aún no has confirmado series", "El día cuenta cuando confirmas al menos una."];
  }
  if (hechas < total) {
    return [
      `¿Terminar con ${hechas} de ${plural(total, "serie")}?`,
      "El día queda hecho y tu racha sigue. Las series que faltan no se guardan.",
    ];
  }
  return [`Hiciste ${plural(total, "serie")}`, "Si hace falta, corrige alguna antes de terminar."];
}
