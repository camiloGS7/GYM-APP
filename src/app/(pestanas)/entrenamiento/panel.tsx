"use client";

import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Icono } from "@/componentes/icono";
import {
  contarSeries,
  estaCompleto,
  posicionActiva,
  precargar,
  serieAnterior,
  siguientePendiente,
  type Accion,
  type Entrenamiento,
  type Serie,
} from "@/lib/entrenamiento";
import { escribirObjetivo, escribirSerie, plural } from "@/lib/formato";
import { nuevoId } from "@/lib/id";
import { CamposSerie, leerSerie } from "../campos-serie";
import { RelojDescanso } from "./descanso";
import estilos from "./panel.module.css";

type Props = {
  entrenamiento: Entrenamiento;
  pesoKg?: number; // el que aceptaste probar en este ejercicio
  quieto: boolean; // hay una hoja abierta encima
  despachar: (accion: Accion) => void;
  alConfirmar: (serie: Serie) => void; // una nueva, justo antes de anotarla
  alTerminar: () => void;
};

// El panel de abajo: registra la serie que toca, cuenta el descanso y, al acabar el ejercicio, lleva al siguiente.
export function Panel({ entrenamiento, pesoKg, quieto, despachar, alConfirmar, alTerminar }: Props) {
  const { ejercicios, actual, corrigiendo, despues, descanso } = entrenamiento;
  const ejercicio = ejercicios[actual];
  const posicion = posicionActiva(entrenamiento);
  const corregida = corrigiendo === null ? null : ejercicio.hechas[corrigiendo];
  const registrando = corregida !== null || posicion < ejercicio.series;
  const pendiente = siguientePendiente(entrenamiento);

  const [recienGuardada, setRecienGuardada] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);

  // El chulo del botón se queda un momento y vuelve el texto.
  useEffect(() => {
    if (!recienGuardada) return;
    const espera = setTimeout(() => setRecienGuardada(false), 600);
    return () => clearTimeout(espera);
  }, [recienGuardada]);

  let texto = "Terminar entrenamiento";
  if (descanso && registrando) texto = "Saltar descanso";
  else if (registrando) texto = `${corrigiendo === null ? "Confirmar" : "Guardar"} serie ${posicion + 1}`;
  else if (pendiente >= 0) texto = "Ir al siguiente ejercicio";

  // Los botones del reloj se van. Si el teclado estaba en uno de ellos, pasa a este.
  function seguir() {
    if (boton.current?.form?.contains(document.activeElement)) boton.current.focus({ preventScroll: true });
    despachar({ tipo: "seguir" });
  }

  function enviar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (recienGuardada) return; // un toque doble no confirma dos series

    if (registrando && !descanso) {
      const serie = leerSerie(new FormData(evento.currentTarget));
      if (corrigiendo === null) alConfirmar(serie);
      despachar({ tipo: "confirmar", serie, id: nuevoId(), ahora: new Date().toISOString() });
      setRecienGuardada(true);
      boton.current?.focus({ preventScroll: true });
    } else if (pendiente >= 0) {
      seguir();
    } else {
      alTerminar();
    }
  }

  return (
    <form
      className={estilos.panel}
      aria-label={descanso ? "Descanso" : "Registrar serie"}
      onSubmit={enviar}
      noValidate
    >
      {descanso ? (
        <RelojDescanso
          descanso={descanso}
          sigue={queSigue(entrenamiento)}
          quieto={quieto}
          despachar={despachar}
          alSeguir={seguir}
        />
      ) : registrando ? (
        // Con otra "key", React crea los campos de nuevo y toman los valores de esa serie.
        <CamposSerie
          key={corregida?.id ?? `${ejercicio.id}-${posicion}-${pesoKg}`}
          // Con más peso se empieza otra vez por el mínimo de repeticiones.
          inicial={pesoKg ? { pesoKg, repeticiones: ejercicio.repsMin, rir: null } : precargar(ejercicio, corrigiendo)}
          anterior={serieAnterior(ejercicio, posicion)}
          usaPeso={ejercicio.usaPeso}
          saltoKg={ejercicio.saltoKg}
          pidePeso={corrigiendo === null}
        />
      ) : pendiente >= 0 ? (
        <div className={estilos.aviso}>
          <p className="apoyo">
            {despues.includes(ejercicios[pendiente].id) ? "Sigue el que dejaste para después" : "Sigue"}
          </p>
          <h3>{ejercicios[pendiente].nombre}</h3>
          <p className="apoyo">{escribirObjetivo(ejercicios[pendiente])}</p>
        </div>
      ) : (
        <div className={estilos.aviso}>
          <h3>Hiciste {plural(contarSeries(entrenamiento).total, "serie")}</h3>
          <p className="apoyo">Toca una si quieres corregirla antes de terminar.</p>
        </div>
      )}

      <button
        ref={boton}
        type="submit"
        className={`boton ${descanso && !recienGuardada ? "secundario" : ""} pulsable`}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={recienGuardada ? "chulo" : texto}
            className={estilos.contenidoBoton}
            initial={{ opacity: 0, scale: recienGuardada ? 0.4 : 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.08 } }}
            transition={{ type: "spring", stiffness: 500, damping: 24 }}
          >
            {recienGuardada ? (
              <>
                <Icono nombre="chulo" lado={28} grosor={3} />
                <span className="oculto">Serie confirmada</span>
              </>
            ) : (
              texto
            )}
          </motion.span>
        </AnimatePresence>
      </button>
    </form>
  );
}

// "Sigue la serie 3: 100 kg × 12" o "Sigue Curl femoral"
function queSigue(entrenamiento: Entrenamiento) {
  const { ejercicios, actual, despues } = entrenamiento;
  const ejercicio = ejercicios[actual];
  if (!estaCompleto(ejercicio)) {
    return `Sigue la serie ${ejercicio.hechas.length + 1}: ${escribirSerie(precargar(ejercicio, null))}`;
  }
  const { id, nombre } = ejercicios[siguientePendiente(entrenamiento)];
  return `Sigue ${nombre}${despues.includes(id) ? ", que dejaste para después" : ""}`;
}
