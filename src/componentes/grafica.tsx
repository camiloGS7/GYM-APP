"use client";

import type { CSSProperties, PointerEvent } from "react";
import type { Fecha } from "@/lib/fechas";
import { escribirFecha, escribirNumero } from "@/lib/formato";
import { alturaEn, escalaDe, fechaCorta, fechasDelEje, lugarEn, masCercano, type Tiempo } from "@/lib/grafica";
import estilos from "./grafica.module.css";

export type PuntoDeGrafica = { fecha: Fecha; valor: number; texto: string }; // "82,5 kg × 12"

type Props = {
  puntos: PuntoDeGrafica[]; // en orden
  tiempo: Tiempo; // de cuándo a cuándo. Con el mismo, dos gráficas se pueden comparar
  descripcion: string; // lo que se ve, en una frase
  mirada: Fecha | null; // la fecha que estás señalando
  alMirar: (fecha: Fecha | null) => void;
  enteros?: boolean;
  baja?: boolean;
  sinFechas?: boolean; // cuando debajo va otra con las mismas
};

const CABEN = 12; // con más, los puntos taparían la línea

// Una línea en el tiempo. Se dibuja en porcentajes, así que ocupa el ancho que haya sin tener que medirlo.
export function Grafica({ puntos, tiempo, descripcion, mirada, alMirar, enteros, baja, sinFechas }: Props) {
  const fechas = puntos.map(({ fecha }) => fecha);
  const escala = escalaDe(
    puntos.map(({ valor }) => valor),
    { enteros, tramos: baja ? 2 : 4 },
  );
  const lugares = puntos.map(({ fecha, valor }) => ({ x: lugarEn(tiempo, fecha), y: alturaEn(escala, valor) }));
  const senalado = mirada === null ? null : masCercano(tiempo, fechas, lugarEn(tiempo, mirada));
  const activo = senalado ?? puntos.length - 1;
  const linea = lugares.map(({ x, y }) => `${x} ${100 - y}`).join(" L ");

  // El dedo o el ratón señalan la sesión más cercana, sin tener que atinarle al punto.
  function mirar(evento: PointerEvent<HTMLDivElement>) {
    const { left, width } = evento.currentTarget.getBoundingClientRect();
    alMirar(fechas[masCercano(tiempo, fechas, ((evento.clientX - left) / width) * 100)]);
  }

  return (
    <div className={estilos.grafica} data-baja={baja || undefined}>
      <ul className={estilos.marcas} aria-hidden="true">
        {escala.marcas.map((marca) => (
          <li key={marca} style={en(0, alturaEn(escala, marca))}>
            {escribirNumero(marca)}
          </li>
        ))}
      </ul>

      <div
        className={estilos.plano}
        onPointerDown={mirar}
        onPointerMove={mirar}
        // Al levantar el dedo se queda lo que señalaste, para que alcances a leerlo.
        onPointerLeave={(evento) => evento.pointerType === "mouse" && alMirar(null)}
      >
        {escala.marcas.map((marca) => (
          <span key={marca} className={estilos.guia} style={en(0, alturaEn(escala, marca))} />
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path className={estilos.area} d={`M ${lugares[0].x} 100 L ${linea} L ${lugares.at(-1)!.x} 100 Z`} />
          <path className={estilos.linea} d={`M ${linea}`} />
        </svg>
        {senalado !== null && <span className={estilos.mira} style={en(lugares[senalado].x, 0)} />}
        {lugares.map(({ x, y }, i) => {
          if (i !== activo && puntos.length > CABEN) return null;
          return (
            <span key={fechas[i]} className={estilos.punto} style={en(x, y)} data-activo={i === activo || undefined} />
          );
        })}
        {senalado !== null && (
          <p
            className={estilos.etiqueta}
            style={en(lugares[senalado].x, 0)}
            data-izquierda={lugares[senalado].x > 50 || undefined}
            data-abajo={lugares[senalado].y > 50 || undefined}
            aria-hidden="true"
          >
            <strong>{puntos[senalado].texto}</strong>
            {fechaCorta(fechas[senalado])}
          </p>
        )}
        {/* Lo mismo, con el teclado o con un lector de pantalla: es un control que va de sesión en sesión */}
        <input
          type="range"
          className={estilos.control}
          min={0}
          max={puntos.length - 1}
          value={activo}
          aria-label={descripcion}
          aria-valuetext={`${escribirFecha(fechas[activo])}: ${puntos[activo].texto}`}
          onChange={(evento) => alMirar(fechas[evento.target.valueAsNumber])}
          onFocus={() => alMirar(fechas[activo])}
          onBlur={() => alMirar(null)}
        />
      </div>

      {!sinFechas && (
        <ul className={estilos.fechas} aria-hidden="true">
          {fechasDelEje(tiempo).map(({ lugar, texto }) => (
            <li key={texto} style={en(lugar, 0)}>
              {texto}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const en = (x: number, y: number) => ({ "--x": x, "--y": y }) as CSSProperties;
