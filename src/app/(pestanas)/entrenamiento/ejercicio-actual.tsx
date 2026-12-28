"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Icono } from "@/componentes/icono";
import {
  contarSeries,
  cuantasSeries,
  posicionActiva,
  serieAnterior,
  type EjercicioEnCurso,
  type Entrenamiento,
} from "@/lib/entrenamiento";
import { escribirObjetivo, escribirReps, escribirSerie, partesDelDia } from "@/lib/formato";
import estilos from "./ejercicio-actual.module.css";

type Props = {
  entrenamiento: Entrenamiento;
  sinGuardar: Set<string>;
  alCorregir: (posicion: number) => void;
  alQuitar: () => void; // la que se corrige
};

export function EjercicioActual({ entrenamiento, ...resto }: Props) {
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
        <Series ejercicio={ejercicio} activa={posicionActiva(entrenamiento)} {...resto} />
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

type PropsSeries = Omit<Props, "entrenamiento"> & { ejercicio: EjercicioEnCurso; activa: number };

function Series({ ejercicio, activa, sinGuardar, alCorregir, alQuitar }: PropsSeries) {
  const lista = useRef<HTMLOListElement>(null);

  // Si no caben todas, desplaza lo justo para que se vea la que toca. Lo revisa otra vez si cambia el
  // espacio, porque aparece un aviso o giras el teléfono.
  useEffect(() => {
    const contenido = lista.current?.parentElement;
    const sesion = contenido?.parentElement;
    const serie = lista.current?.children[activa];
    if (!contenido || !sesion || !serie) return;
    const vigia = new ResizeObserver(() => serie.scrollIntoView({ block: "nearest" }));
    vigia.observe(contenido); // en el teléfono, un aviso le quita sitio
    vigia.observe(sesion); // en escritorio alarga la página
    return () => vigia.disconnect();
  }, [activa]);

  function quitar() {
    alQuitar();
    lista.current?.focus({ preventScroll: true }); // el botón desaparece: que el teclado siga aquí
  }

  return (
    <ol ref={lista} className={estilos.series} aria-label="Series" tabIndex={-1}>
      {Array.from({ length: cuantasSeries(ejercicio) }, (_, posicion) => {
        const hecha = ejercicio.hechas.at(posicion);
        const esActiva = posicion === activa;
        return (
          <li key={posicion} aria-current={esActiva ? "step" : undefined}>
            <Fila
              ejercicio={ejercicio}
              posicion={posicion}
              esActiva={esActiva}
              sinGuardar={hecha !== undefined && sinGuardar.has(hecha.id)}
              alCorregir={() => alCorregir(posicion)}
            />
            {esActiva && hecha && (
              <button type="button" className={`${estilos.quitar} pulsable`} onClick={quitar}>
                Quitar <span className="oculto">la serie {posicion + 1}</span>
              </button>
            )}
          </li>
        );
      })}
    </ol>
  );
}

type PropsFila = {
  ejercicio: EjercicioEnCurso;
  posicion: number;
  esActiva: boolean;
  sinGuardar: boolean;
  alCorregir: () => void;
};

function Fila({ ejercicio, posicion, esActiva, sinGuardar, alCorregir }: PropsFila) {
  const hecha = ejercicio.hechas.at(posicion);
  const anterior = serieAnterior(ejercicio, posicion);
  const guia = hecha ?? anterior;
  const marca = guia ? escribirSerie(guia) : `${escribirReps(ejercicio)} reps`;
  const estaLista = Boolean(hecha) && !esActiva;

  let extra = "";
  if (!hecha) extra = anterior ? "última vez" : "";
  else if (sinGuardar) extra = "sin guardar";
  else if (hecha.rir !== null) extra = `RIR ${hecha.rir}`;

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
      {!(esActiva && hecha) && <span className="apoyo">{extra}</span>}
      <AnimatePresence initial={false}>
        {estaLista && (
          <motion.span
            key={sinGuardar ? "reloj" : "chulo"}
            className={sinGuardar ? estilos.reloj : estilos.chulo}
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 500, damping: 24 }}
          >
            {sinGuardar ? <Icono nombre="reloj" /> : <Icono nombre="chulo" lado={16} grosor={3} />}
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}
