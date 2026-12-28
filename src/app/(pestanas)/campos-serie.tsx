"use client";

import { useState, type CSSProperties } from "react";
import { Icono } from "@/componentes/icono";
import { LIMITES_SERIE, type Serie } from "@/lib/entrenamiento";
import { escribirNumero, leerNumero } from "@/lib/formato";
import estilos from "./campos-serie.module.css";

// Peso, repeticiones y RIR. Van dentro de un formulario: al enviarlo, "leerSerie" los recoge.

type Campo = "pesoKg" | "repeticiones";

function limitar(campo: Campo, valor: number) {
  const [minimo, maximo] = LIMITES_SERIE[campo];
  return Math.min(maximo, Math.max(minimo, valor));
}

// También limita aquí: si confirmas con el teclado abierto, el campo aún tiene lo que escribiste.
export function leerSerie(datos: FormData): Serie {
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
  anterior?: Serie; // la de la última vez
  usaPeso: boolean;
  saltoKg: number;
  pidePeso: boolean; // resalta el peso mientras siga en cero
};

export function CamposSerie({ inicial, anterior, usaPeso, saltoKg, pidePeso }: PropsCampos) {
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
        <span
          className={estilos.numero}
          data-texto={texto || "0"}
          style={{ "--letras": texto.length || 1 } as CSSProperties}
        >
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
