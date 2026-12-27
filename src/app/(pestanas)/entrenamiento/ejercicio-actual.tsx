"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Icono } from "@/componentes/icono";
import {
  contarSeries,
  posicionActiva,
  serieAnterior,
  type EjercicioEnCurso,
  type Entrenamiento,
} from "@/lib/entrenamiento";
import { escribirObjetivo, escribirReps, escribirSerie, partesDelDia } from "@/lib/formato";
import estilos from "./ejercicio-actual.module.css";

type Props = {
  entrenamiento: Entrenamiento;
  alCorregir: (posicion: number) => void;
};

export function EjercicioActual({ entrenamiento, alCorregir }: Props) {
  const { nombre, recupera, ejercicios, actual } = entrenamiento;
  const ejercicio = ejercicios[actual];
  const sinEmpezar = contarSeries(entrenamiento).hechas === 0;
  // Lo que se desliza al cambiar de ejercicio. Con movimiento reducido solo se funde.
  const paso = useReducedMotion() ? 0 : 24;

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={ejercicio.id}
        className={estilos.contenido}
        initial={{ opacity: 0, x: paso }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -paso }}
        transition={{ duration: 0.12 }}
      >
        <Plegable visible={recupera !== null && sinEmpezar}>
          {recupera && (
            <p className={estilos.recupera}>
              <Icono nombre="llama" lado={20} />
              Recuperas {nombre} del {partesDelDia(recupera).nombre} {partesDelDia(recupera).numero}
            </p>
          )}
        </Plegable>
        <div>
          <h2>{ejercicio.nombre}</h2>
          <p className="apoyo">{escribirObjetivo(ejercicio)}</p>
        </div>
        {ejercicio.nota && (
          <p className={estilos.nota}>
            <Icono nombre="chinche" lado={20} />
            {ejercicio.nota}
          </p>
        )}
        <Plegable visible={ejercicio.anteriores.length === 0 && ejercicio.hechas.length === 0}>
          <p className={`${estilos.primera} tarjeta`}>
            <Icono nombre="lapiz" lado={20} />
            {ejercicio.usaPeso
              ? "Primera vez. Toca el número y escribe con cuánto peso empiezas."
              : "Primera vez. Anota cuántas repeticiones haces."}
          </p>
        </Plegable>
        <Series ejercicio={ejercicio} activa={posicionActiva(entrenamiento)} alCorregir={alCorregir} />
      </motion.div>
    </AnimatePresence>
  );
}

// Avisos que sobran al confirmar la primera serie: se pliegan para que la lista no salte.
// El margen de -8 quita también el espacio que los separa del bloque siguiente.
function Plegable({ visible, children }: { visible: boolean; children: ReactNode }) {
  return (
    <AnimatePresence initial={false}>
      {visible && (
        <motion.div
          className={estilos.plegable}
          exit={{ height: 0, marginBottom: -8, opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

type PropsSeries = {
  ejercicio: EjercicioEnCurso;
  activa: number;
  alCorregir: (posicion: number) => void;
};

function Series({ ejercicio, activa, alCorregir }: PropsSeries) {
  const lista = useRef<HTMLOListElement>(null);

  // Si no caben todas, desplaza lo justo para que se vea la que toca.
  useEffect(() => {
    lista.current?.children[activa]?.scrollIntoView({ block: "nearest" });
  }, [activa]);

  return (
    <ol ref={lista} className={estilos.series} aria-label="Series">
      {Array.from({ length: ejercicio.series }, (_, posicion) => (
        <li key={posicion} aria-current={posicion === activa ? "step" : undefined}>
          <Fila
            ejercicio={ejercicio}
            posicion={posicion}
            esActiva={posicion === activa}
            alCorregir={() => alCorregir(posicion)}
          />
        </li>
      ))}
    </ol>
  );
}

type PropsFila = {
  ejercicio: EjercicioEnCurso;
  posicion: number;
  esActiva: boolean;
  alCorregir: () => void;
};

function Fila({ ejercicio, posicion, esActiva, alCorregir }: PropsFila) {
  const hecha = ejercicio.hechas[posicion];
  const anterior = serieAnterior(ejercicio, posicion);
  const guia = hecha ?? anterior;
  const marca = guia ? escribirSerie(guia) : `${escribirReps(ejercicio)} reps`;
  const estaLista = Boolean(hecha) && !esActiva;

  let extra = "";
  if (hecha) extra = esActiva ? "corrigiendo" : hecha.rir === null ? "" : `RIR ${hecha.rir}`;
  else if (anterior) extra = "última vez";

  return (
    <button
      type="button"
      className={`${estilos.fila} pulsable`}
      data-estado={esActiva ? "activa" : hecha ? "hecha" : "pendiente"}
      disabled={!estaLista}
      onClick={alCorregir}
    >
      {estaLista && <span className="oculto">Corregir serie</span>}
      <span className={estilos.numero}>{posicion + 1}</span>
      <span className={estilos.marca}>{marca}</span>
      <span className="apoyo">{extra}</span>
      <AnimatePresence initial={false}>
        {estaLista && (
          <motion.span
            className={estilos.chulo}
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 500, damping: 24 }}
          >
            <Icono nombre="chulo" lado={16} grosor={3} />
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}
