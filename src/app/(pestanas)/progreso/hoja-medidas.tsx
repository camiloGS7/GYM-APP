"use client";

import { useId, useState, type RefObject, type SubmitEvent } from "react";
import estilosCampos from "@/componentes/campos.module.css";
import { Hoja } from "@/componentes/hoja";
import type { Fecha } from "@/lib/fechas";
import { conMayuscula, escribirCuando, escribirFecha, escribirNumero } from "@/lib/formato";
import {
  escribirCampos,
  estaVacia,
  fueraDeRango,
  leerMedidas,
  LISTA_MEDIDAS,
  MEDIDAS,
  ultimaMedida,
  type Campos,
  type Medicion,
  type Medida,
  type Medidas,
} from "@/lib/medidas";
import { MensajeDeFallo, useGuardar } from "../guardar";
import { guardarMedidas } from "./acciones";
import estilos from "./progreso.module.css";

const NINGUNA: Medidas = { pesoKg: null, cinturaCm: null, pechoCm: null, brazoCm: null, musloCm: null };

type Props = {
  abierto: Fecha | null; // el día que se anota o se corrige
  hoy: Fecha;
  mediciones: Medicion[];
  alternativa: RefObject<HTMLElement | null>; // a dónde va el foco si borras el registro que la abrió
  alCerrar: () => void;
  alTerminar: (aviso: string) => void;
};

export function HojaMedidas({ abierto, hoy, mediciones, alternativa, alCerrar, alTerminar }: Props) {
  // Si cierras la hoja sin guardar, al abrirla otra vez sigue lo que escribiste.
  const [borrador, setBorrador] = useState<{ fecha: Fecha; campos: Campos } | null>(null);
  const [borrando, setBorrando] = useState(false);
  const envio = useGuardar();
  const fecha = abierto ?? hoy;
  const guardado = mediciones.find((medicion) => medicion.fecha === fecha);
  const cuales = `tus medidas ${fecha === hoy ? "de hoy" : `del ${escribirFecha(fecha, hoy)}`}`;

  // Mientras se guarda no se cierra, salvo que falte la señal: ahí puede tardar mucho.
  function cerrar() {
    if (envio.guardando && !envio.esperando) return;
    setBorrando(false);
    alCerrar();
  }

  function dejar(medidas: Medidas) {
    envio.guardar(async () => {
      await guardarMedidas({ fecha, ...medidas });
      return {
        despues() {
          setBorrador(null);
          setBorrando(false);
          alCerrar();
          alTerminar(estaVacia(medidas) ? "Registro borrado." : "Medidas guardadas.");
        },
      };
    });
  }

  return (
    <Hoja
      abierta={abierto !== null}
      alCerrar={cerrar}
      alternativa={alternativa}
      titulo={borrando ? `¿Borrar ${cuales}?` : conMayuscula(cuales)}
    >
      <Formulario
        hoy={hoy}
        anteriores={mediciones.filter((medicion) => medicion.fecha < fecha)}
        yaExiste={guardado !== undefined}
        campos={borrador?.fecha === fecha ? borrador.campos : escribirCampos(guardado ?? NINGUNA)}
        alEscribir={(campos) => setBorrador({ fecha, campos })}
        borrando={borrando}
        alBorrar={setBorrando}
        alDejar={dejar}
        envio={envio}
      />
    </Hoja>
  );
}

type PropsFormulario = {
  hoy: Fecha;
  anteriores: Medicion[];
  yaExiste: boolean;
  campos: Campos;
  alEscribir: (campos: Campos) => void;
  borrando: boolean; // está preguntando si lo borras
  alBorrar: (borrando: boolean) => void;
  alDejar: (medidas: Medidas) => void;
  envio: Pick<ReturnType<typeof useGuardar>, "guardando" | "esperando" | "fallo">;
};

function Formulario({ hoy, anteriores, yaExiste, campos, alEscribir, envio, ...resto }: PropsFormulario) {
  const { borrando, alBorrar, alDejar } = resto;
  const { guardando, esperando, fallo } = envio;
  const [error, setError] = useState<{ medida: Medida; texto: string } | null>(null);
  const id = useId();

  function enviar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    const medidas = leerMedidas(campos);
    const mala = estaVacia(medidas) ? "pesoKg" : fueraDeRango(medidas);
    if (!mala) {
      setError(null);
      alDejar(medidas);
      return;
    }
    const { nombre, unidad, limites } = MEDIDAS[mala];
    const rango = `${nombre}: escribe un número entre ${limites[0]} y ${limites[1]} ${unidad}.`;
    setError({ medida: mala, texto: estaVacia(medidas) ? "Escribe al menos una medida." : rango });
    (evento.currentTarget.elements.namedItem(mala) as HTMLInputElement).focus();
  }

  if (borrando) {
    return (
      <>
        <p className="apoyo">Se borra todo lo que anotaste ese día. No se puede deshacer.</p>
        <MensajeDeFallo fallo={fallo} />
        <div className={estilos.botones}>
          <button
            type="button"
            className="boton pulsable"
            onClick={() => alDejar(NINGUNA)}
            aria-disabled={guardando}
          >
            {guardando && !esperando ? "Borrando…" : "Borrar registro"}
          </button>
          <button type="button" className="boton secundario pulsable" onClick={() => alBorrar(false)}>
            Cancelar
          </button>
        </div>
      </>
    );
  }

  return (
    <form onSubmit={enviar} noValidate>
      <p className="apoyo">
        Deja vacío lo que no hayas medido. Para comparar bien, pésate siempre a la misma hora, por ejemplo al despertar.
      </p>
      <div className={`${estilosCampos.texto} ${estilos.campos}`}>
        {LISTA_MEDIDAS.map((medida) => {
          const { nombre, unidad } = MEDIDAS[medida];
          const antes = ultimaMedida(anteriores, medida);
          return (
            <div key={medida}>
              <label htmlFor={`${id}-${medida}`}>
                {nombre}
                {antes && (
                  <span>
                    {escribirNumero(antes.valor)} {unidad} {escribirCuando(antes.fecha, hoy)}
                  </span>
                )}
              </label>
              <input
                id={`${id}-${medida}`}
                name={medida}
                inputMode="decimal"
                autoComplete="off"
                maxLength={6}
                value={campos[medida]}
                onChange={(evento) => alEscribir({ ...campos, [medida]: evento.target.value })}
                aria-invalid={error?.medida === medida}
                aria-describedby={`${id}-${medida}-unidad ${id}-error`}
              />
              <span id={`${id}-${medida}-unidad`}>{unidad}</span>
            </div>
          );
        })}
      </div>
      <p id={`${id}-error`} role="alert" className={estilos.error}>
        {error?.texto}
      </p>
      <MensajeDeFallo fallo={fallo} />
      <div className={estilos.botones}>
        <button type="submit" className="boton pulsable" aria-disabled={guardando}>
          {guardando && !esperando ? "Guardando…" : "Guardar medidas"}
        </button>
        {yaExiste && (
          <button type="button" className="boton secundario pulsable" onClick={() => alBorrar(true)}>
            Borrar registro
          </button>
        )}
      </div>
    </form>
  );
}
