"use client";

import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Icono } from "@/componentes/icono";
import {
  contarSeries,
  LIMITES_SERIE,
  posicionActiva,
  precargar,
  serieAnterior,
  siguientePendiente,
  type Accion,
  type Entrenamiento,
  type Serie,
} from "@/lib/entrenamiento";
import { escribirNumero, escribirObjetivo, leerNumero, plural } from "@/lib/formato";
import { nuevoId } from "@/lib/id";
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
        <Campos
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

type Campo = "pesoKg" | "repeticiones";

function limitar(campo: Campo, valor: number) {
  const [minimo, maximo] = LIMITES_SERIE[campo];
  return Math.min(maximo, Math.max(minimo, valor));
}

// También limita aquí: si confirmas con el teclado abierto, el campo aún tiene lo que escribiste.
function leerSerie(datos: FormData): Serie {
  const rir = datos.get("rir");
  return {
    // Cero es lo mismo que no anotarlo
    pesoKg: limitar("pesoKg", leerNumero(String(datos.get("pesoKg") ?? ""))) || null,
    repeticiones: limitar("repeticiones", leerNumero(String(datos.get("repeticiones")))),
    rir: rir ? Number(rir) : null,
  };
}

type PropsCampos = {
  inicial: Serie;
  anterior?: Serie;
  usaPeso: boolean;
  saltoKg: number;
  pidePeso: boolean;
};

function Campos({ inicial, anterior, usaPeso, saltoKg, pidePeso }: PropsCampos) {
  return (
    <>
      {usaPeso && (
        <Control
          nombre="pesoKg"
          etiqueta="peso"
          unidad="kg"
          inicial={inicial.pesoKg ?? 0}
          salto={saltoKg}
          pideValor={pidePeso && inicial.pesoKg === null}
          decimales
        />
      )}
      <Control
        nombre="repeticiones"
        etiqueta="repeticiones"
        unidad="reps"
        inicial={inicial.repeticiones}
      />
      <Rir inicial={inicial.rir} anterior={anterior?.rir ?? null} />
    </>
  );
}

type PropsControl = {
  nombre: Campo;
  etiqueta: string;
  unidad: string;
  inicial: number;
  salto?: number;
  decimales?: boolean;
  pideValor?: boolean; // se resalta mientras siga en cero
};

function Control({
  nombre,
  etiqueta,
  unidad,
  inicial,
  salto = 1,
  decimales = false,
  pideValor = false,
}: PropsControl) {
  // Se guarda el texto y no el número, para poder escribir "102," antes del 5.
  const [texto, setTexto] = useState(escribirNumero(inicial));
  const valor = leerNumero(texto);

  function fijar(nuevo: number) {
    setTexto(escribirNumero(limitar(nombre, nuevo)));
  }

  return (
    <div className={estilos.control}>
      <button
        type="button"
        className={`${estilos.paso} pulsable`}
        aria-label={`Bajar ${etiqueta}`}
        onClick={() => fijar(valor - salto)}
      >
        <Icono nombre="menos" lado={28} grosor={2.5} />
      </button>
      <label className={estilos.valor} data-pide-valor={(pideValor && valor === 0) || undefined}>
        <span className="oculto">{etiqueta}</span>
        <span className={estilos.numero} data-texto={texto || "0"}>
          <input
            name={nombre}
            value={texto}
            inputMode={decimales ? "decimal" : "numeric"}
            autoComplete="off"
            onClick={(evento) => evento.currentTarget.select()} // escribir reemplaza el número
            onChange={(evento) =>
              setTexto(
                decimales
                  ? evento.target.value.replace(/[^\d.,]/g, "").slice(0, 6)
                  : evento.target.value.replace(/\D/g, "").slice(0, 3),
              )
            }
            onBlur={() => fijar(valor)}
          />
        </span>
        <span className={estilos.unidad}>{unidad}</span>
      </label>
      <button
        type="button"
        className={`${estilos.paso} pulsable`}
        aria-label={`Subir ${etiqueta}`}
        onClick={() => fijar(valor + salto)}
      >
        <Icono nombre="mas" lado={28} grosor={2.5} />
      </button>
    </div>
  );
}

function Rir({ inicial, anterior }: { inicial: number | null; anterior: number | null }) {
  const [rir, setRir] = useState(inicial);

  return (
    <fieldset className={estilos.rir}>
      <legend className="oculto">Repeticiones en reserva, opcional</legend>
      <p>
        RIR
        <span>{anterior === null ? "opcional" : `última vez ${anterior}`}</span>
      </p>
      {[0, 1, 2, 3, 4].map((opcion) => (
        <button
          key={opcion}
          type="button"
          className="pulsable"
          aria-pressed={rir === opcion}
          aria-label={`${opcion} en reserva`}
          onClick={() => setRir(rir === opcion ? null : opcion)}
        >
          {opcion}
        </button>
      ))}
      <input type="hidden" name="rir" value={rir ?? ""} />
    </fieldset>
  );
}
