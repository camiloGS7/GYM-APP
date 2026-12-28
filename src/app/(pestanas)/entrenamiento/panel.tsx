"use client";

import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Icono } from "@/componentes/icono";
import {
  contarSeries,
  posicionActiva,
  precargar,
  serieAnterior,
  siguientePendiente,
  type Accion,
  type Entrenamiento,
} from "@/lib/entrenamiento";
import { escribirObjetivo, plural } from "@/lib/formato";
import { nuevoId } from "@/lib/id";
import { CamposSerie, leerSerie } from "../campos-serie";
import estilos from "./panel.module.css";

type Props = {
  entrenamiento: Entrenamiento;
  despachar: (accion: Accion) => void;
  alTerminar: () => void;
};

// El panel de abajo: registra la serie que toca y, al acabar el ejercicio, lleva al siguiente.
export function Panel({ entrenamiento, despachar, alTerminar }: Props) {
  const { ejercicios, actual, corrigiendo, despues } = entrenamiento;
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
  if (registrando) texto = `${corrigiendo === null ? "Confirmar" : "Guardar"} serie ${posicion + 1}`;
  else if (pendiente >= 0) texto = "Ir al siguiente ejercicio";

  function enviar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (recienGuardada) return; // un toque doble no confirma dos series

    if (registrando) {
      const serie = leerSerie(new FormData(evento.currentTarget));
      despachar({ tipo: "confirmar", serie, id: nuevoId(), ahora: new Date().toISOString() });
      setRecienGuardada(true);
      boton.current?.focus({ preventScroll: true });
    } else if (pendiente >= 0) {
      despachar({ tipo: "siguiente" });
    } else {
      alTerminar();
    }
  }

  return (
    <form className={estilos.panel} aria-label="Registrar serie" onSubmit={enviar} noValidate>
      {registrando ? (
        // Con otra "key", React crea los campos de nuevo y toman los valores de esa serie.
        <CamposSerie
          key={corregida?.id ?? `${ejercicio.id}-${posicion}`}
          inicial={precargar(ejercicio, corrigiendo)}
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

      <button ref={boton} type="submit" className="boton pulsable">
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
