"use client";

import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Icono } from "@/componentes/icono";
import {
  contarSeries,
  cuantasSeries,
  estaCompleto,
  posicionActiva,
  serieAnterior,
  type Accion,
  type EjercicioEnCurso,
  type Entrenamiento,
} from "@/lib/entrenamiento";
import { escribirNumero, escribirObjetivo, escribirReps, escribirSerie, partesDelDia } from "@/lib/formato";
import { describirSubida, type Subida } from "@/lib/marcas";
import estilos from "./ejercicio-actual.module.css";

type Props = {
  entrenamiento: Entrenamiento;
  sinGuardar: Set<string>;
  titulo: RefObject<HTMLHeadingElement | null>;
  subida: Subida | null; // el peso que te propone, si toca
  alSubir: () => void;
  despachar: (accion: Accion) => void;
  alCambiar: () => void;
  alAnotar: () => void;
};

export function EjercicioActual(props: Props) {
  const { ejercicios, actual } = props.entrenamiento;
  return (
    <AnimatePresence mode="wait" initial={false}>
      <Contenido key={ejercicios[actual].id} {...props} />
    </AnimatePresence>
  );
}

function Contenido({
  entrenamiento,
  sinGuardar,
  titulo,
  subida,
  alSubir,
  despachar,
  alCambiar,
  alAnotar,
}: Props) {
  const { nombre, recupera, ejercicios, actual, descanso } = entrenamiento;
  const ejercicio = ejercicios[actual];
  const sinEmpezar = contarSeries(entrenamiento).hechas === 0;
  // Lo que se desliza al cambiar de ejercicio. Con movimiento reducido solo se funde.
  const paso = useReducedMotion() ? 0 : 24;

  // El botón que te trajo pudo irse con el ejercicio anterior. Sin esto, el teclado y los lectores de
  // pantalla empezarían otra vez desde arriba.
  useEffect(() => {
    if (document.activeElement === document.body) titulo.current?.focus({ preventScroll: true });
  }, [titulo]);

  return (
    <motion.div
      className={estilos.contenido}
      initial={{ opacity: 0, x: paso }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -paso }}
      transition={{ duration: 0.12 }}
    >
      <Aplazados entrenamiento={entrenamiento} alVolver={(id) => despachar({ tipo: "volver", id })} />
      <Plegable visible={recupera !== null && sinEmpezar}>
        {recupera && (
          <p className={estilos.recupera}>
            <Icono nombre="llama" lado={20} />
            Recuperas {nombre} del {partesDelDia(recupera).nombre} {partesDelDia(recupera).numero}
          </p>
        )}
      </Plegable>
      <div className={estilos.titulo}>
        <div>
          <h2 ref={titulo} tabIndex={-1}>
            {ejercicio.nombre}
          </h2>
          <p className="apoyo">
            {escribirObjetivo(ejercicio)}
            {ejercicio.sustituyeA && `, en lugar de ${ejercicio.sustituyeA.nombre}`}
          </p>
        </div>
        {!estaCompleto(ejercicio) && (
          <button type="button" className={`${estilos.cambiar} pulsable`} onClick={alCambiar}>
            <Icono nombre="cambiar" lado={20} />
            Cambiar
          </button>
        )}
      </div>
      <Notas ejercicio={ejercicio} alAnotar={alAnotar} />
      <Plegable visible={ejercicio.anteriores.length === 0 && ejercicio.hechas.length === 0}>
        <p className={`${estilos.primera} tarjeta`}>
          <Icono nombre="lapiz" lado={20} />
          {ejercicio.usaPeso
            ? "Primera vez. Toca el número y escribe con cuánto peso empiezas."
            : "Primera vez. Anota cuántas repeticiones haces."}
        </p>
      </Plegable>
      <Plegable visible={subida !== null}>
        {subida && <Sugerencia subida={subida} ejercicio={ejercicio} alUsar={alSubir} />}
      </Plegable>
      <Series
        ejercicio={ejercicio}
        activa={posicionActiva(entrenamiento)}
        descansando={descanso !== null}
        sinGuardar={sinGuardar}
        alCorregir={(posicion) => despachar({ tipo: "corregir", posicion })}
        alQuitar={() => despachar({ tipo: "quitar" })}
      />
    </motion.div>
  );
}

// Lo que dejaste para después, por si se desocupa antes de que termines este.
function Aplazados({ entrenamiento, alVolver }: { entrenamiento: Entrenamiento; alVolver: (id: string) => void }) {
  const { ejercicios, despues } = entrenamiento;
  const primero = ejercicios.find(({ id }) => id === despues[0]);
  if (!primero) return null;
  return (
    <button type="button" className={`${estilos.aplazado} pulsable`} onClick={() => alVolver(primero.id)}>
      <Icono nombre="reloj" lado={20} />
      <span>
        Luego, {primero.nombre}
        {despues.length > 1 && ` y ${despues.length - 1} más`}
      </span>
      <strong>Ir ahora</strong>
    </button>
  );
}

type PropsSugerencia = { subida: Subida; ejercicio: EjercicioEnCurso; alUsar: () => void };

function Sugerencia({ subida, ejercicio, alUsar }: PropsSugerencia) {
  const { titulo, detalle } = describirSubida(subida, ejercicio);
  return (
    <div className={estilos.sugerencia}>
      <Icono nombre="arriba" lado={20} />
      <p>
        <strong>{titulo}</strong>
        <span className="apoyo">{detalle}</span>
      </p>
      <button
        type="button"
        className="pulsable"
        onClick={alUsar}
        aria-label={`Usar ${escribirNumero(subida.siguienteKg)} kg`}
      >
        Usar
      </button>
    </div>
  );
}

function Notas({ ejercicio, alAnotar }: { ejercicio: EjercicioEnCurso; alAnotar: () => void }) {
  const { nota, notaDeHoy } = ejercicio;
  return (
    <button type="button" className={`${estilos.notas} pulsable`} onClick={alAnotar}>
      <Icono nombre="chinche" lado={20} />
      <span>
        {!nota && !notaDeHoy && <span className="apoyo">Añadir una nota</span>}
        {nota && <span>{nota}</span>}
        {notaDeHoy && <span>Hoy: {notaDeHoy}</span>}
        {(nota || notaDeHoy) && <span className="oculto">Editar las notas</span>}
      </span>
      <Icono nombre="lapiz" lado={20} />
    </button>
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
  descansando: boolean; // todavía no toca: no la resalta
  sinGuardar: Set<string>;
  alCorregir: (posicion: number) => void;
  alQuitar: () => void; // la que se corrige
};

function Series({ ejercicio, activa, descansando, sinGuardar, alCorregir, alQuitar }: PropsSeries) {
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
        const esActiva = posicion === activa && !descansando;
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
  else if (sinGuardar) extra = "por enviar";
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
