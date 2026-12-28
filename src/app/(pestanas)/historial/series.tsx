"use client";

import { useRef, useState, type CSSProperties, type MouseEvent, type SubmitEvent } from "react";
import { Hoja } from "@/componentes/hoja";
import { Icono } from "@/componentes/icono";
import { precargar, serieAnterior, type Cambio, type EjercicioEnCurso } from "@/lib/entrenamiento";
import { escribirMarca } from "@/lib/formato";
import { nuevoId } from "@/lib/id";
import { LIMITES } from "@/lib/rutina";
import { CamposSerie, leerSerie } from "../campos-serie";
import { MensajeDeFallo, type useGuardar } from "../guardar";
import estilos from "./series.module.css";

type Props = {
  ejercicios: EjercicioEnCurso[];
  Titulo?: "h2" | "h3";
  hora: string; // la que lleva una serie nueva
  siEsLaUnica?: string; // qué pasa al borrar la última que queda
  envio?: Pick<ReturnType<typeof useGuardar>, "guardando" | "esperando" | "fallo">;
  alCambiar: (cambio: Cambio, cerrar: () => void) => void;
};

// La serie que se ve en la hoja. El id de una nueva se crea al abrirla: si se envía dos veces, es la misma.
type Abierta = { ejercicioId: string; serieId: string; esNueva: boolean };

// Los ejercicios de un día con sus series, que se tocan para corregirlas.
export function Series({ ejercicios, Titulo = "h2", hora, siEsLaUnica, envio, alCambiar }: Props) {
  const [abierta, setAbierta] = useState<Abierta | null>(null);
  const tarjeta = useRef<HTMLElement>(null); // la de esa serie, por si al cerrar ya no está su botón
  const { guardando = false, esperando = false, fallo = null } = envio ?? {};

  const ejercicio = ejercicios.find(({ id }) => id === abierta?.ejercicioId);
  const posicion = ejercicio?.hechas.findIndex(({ id }) => id === abierta?.serieId) ?? -1;
  const corregida = ejercicio?.hechas[posicion];
  const esLaUnica = ejercicios.reduce((suma, { hechas }) => suma + hechas.length, 0) === 1;

  function abrir(evento: MouseEvent<HTMLElement>, ejercicioId: string, serieId?: string) {
    tarjeta.current = evento.currentTarget.closest("section");
    setAbierta({ ejercicioId, serieId: serieId ?? nuevoId(), esNueva: serieId === undefined });
  }

  function cerrar() {
    if (!guardando || esperando) setAbierta(null);
  }

  function cambiar(cambio: Cambio) {
    if (!guardando) alCambiar(cambio, () => setAbierta(null));
  }

  function enviar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!abierta) return;
    const { serieId: id, ejercicioId } = abierta;
    const confirmadaEn = corregida?.confirmadaEn ?? hora;
    const serie = { ...leerSerie(new FormData(evento.currentTarget)), id, confirmadaEn };
    cambiar({ tipo: "serie", ejercicioId, serie });
  }

  return (
    <>
      {ejercicios.map(({ id, nombre, sustituyeA, notaDeHoy, hechas }) => (
        <section key={id} className={estilos.ejercicio} tabIndex={-1} aria-label={nombre}>
          <div className={estilos.nombre}>
            <Titulo>{nombre}</Titulo>
            {hechas.length < LIMITES.series[1] && (
              <button
                type="button"
                className="pulsable"
                aria-label={`Añadir una serie de ${nombre}`}
                onClick={(evento) => abrir(evento, id)}
              >
                <Icono nombre="mas" lado={20} grosor={2.5} />
              </button>
            )}
          </div>
          {sustituyeA && (
            <p className={estilos.cambio}>
              <Icono nombre="cambiar" lado={16} />
              En lugar de {sustituyeA.nombre}
            </p>
          )}
          {hechas.length === 0 && <p className="apoyo">Sin series</p>}
          <ol className={estilos.series} style={{ "--columnas": columnasPara(hechas) } as CSSProperties}>
            {hechas.map((serie, i) => (
              <li key={serie.id}>
                <button type="button" className="pulsable" onClick={(evento) => abrir(evento, id, serie.id)}>
                  <span className="oculto">{`Corregir ${nombre}, serie ${i + 1}: `}</span>
                  <strong>{escribirMarca(serie)}</strong>
                  <span>{serie.rir === null ? "sin RIR" : `RIR ${serie.rir}`}</span>
                </button>
              </li>
            ))}
          </ol>
          {notaDeHoy && (
            <p className={estilos.nota}>
              <Icono nombre="lapiz" lado={20} />
              {notaDeHoy}
            </p>
          )}
        </section>
      ))}

      <Hoja
        abierta={abierta !== null && ejercicio !== undefined && (abierta.esNueva || corregida !== undefined)}
        alCerrar={cerrar}
        titulo={`${ejercicio?.nombre}, serie ${corregida ? posicion + 1 : "nueva"}`}
        alternativa={tarjeta}
      >
        {ejercicio && (
          <form className={estilos.hoja} onSubmit={enviar} noValidate>
            <CamposSerie
              inicial={precargar(ejercicio, corregida ? posicion : null)}
              anterior={serieAnterior(ejercicio, corregida ? posicion : ejercicio.hechas.length)}
              // Si dejaste de anotarle el peso, las series viejas conservan el suyo.
              usaPeso={ejercicio.usaPeso || Boolean(corregida?.pesoKg)}
              saltoKg={ejercicio.saltoKg}
              pidePeso={!corregida}
            />
            {corregida && esLaUnica && siEsLaUnica && <p className="apoyo">{siEsLaUnica}</p>}
            <MensajeDeFallo fallo={fallo} />
            <button type="submit" className="boton pulsable" aria-disabled={guardando}>
              {guardando ? "Guardando…" : "Guardar serie"}
            </button>
            {corregida && (
              <button
                type="button"
                className={`${estilos.borrar} pulsable`}
                aria-disabled={guardando}
                onClick={() => cambiar({ tipo: "quitar", serieId: corregida.id })}
              >
                Borrar serie
              </button>
            )}
          </form>
        )}
      </Hoja>
    </>
  );
}

// Cuatro por fila solo si caben: "102,5 × 10" necesita más sitio que "50 × 14".
function columnasPara(hechas: EjercicioEnCurso["hechas"]) {
  if (hechas.some((serie) => escribirMarca(serie).length > 8)) return 3;
  return Math.min(4, Math.max(3, hechas.length));
}

export function CargandoSeries() {
  return (
    <div className={`${estilos.cargando} cargando`} role="status">
      <span className="oculto">Cargando</span>
      <div />
      <div />
      <div />
    </div>
  );
}
