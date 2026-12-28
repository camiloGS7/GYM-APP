"use client";

import { useId, useState, type SubmitEvent } from "react";
import Link from "next/link";
import campos from "@/componentes/campos.module.css";
import { Opciones } from "@/componentes/opciones";
import { faltaPorRecuperar } from "@/lib/asistencia";
import { domingoDe } from "@/lib/fechas";
import { escribirDia } from "@/lib/formato";
import {
  diasParaRegistrar,
  LARGO_DETALLE,
  LISTA_MOTIVOS,
  MOTIVOS,
  registroDe,
  type Dia,
  type Motivo,
} from "@/lib/historial";
import { AvisoGuardado } from "../../aviso-guardado";
import { MensajeDeFallo, useGuardar } from "../../guardar";
import { useMemoria } from "../../memoria";
import secciones from "../../secciones.module.css";
import { guardarMotivo } from "../acciones";
import { useHistorial } from "../datos";
import { Encabezado } from "../encabezado";
import estilos from "../historial.module.css";
import { CALENDARIO, rutaDelDia, rutaParaRegistrar } from "../rutas";

const OPCIONES = LISTA_MOTIVOS.map((valor) => ({ valor, texto: MOTIVOS[valor] }));

type Escrito = { motivo: Motivo | null; detalle: string };

export function Falta({ dia: { fecha, estado, nombre } }: { dia: Dia }) {
  const historial = useHistorial();
  const { despachar } = useMemoria();
  const { guardando, fallo, guardar } = useGuardar();
  const id = useId();
  const [borrador, setBorrador] = useState<Escrito | null>(null); // null: como está guardado
  const [faltaElegir, setFaltaElegir] = useState(false);

  const registro = registroDe(historial);
  const guardado = historial.motivos.find((motivo) => motivo.fecha === fecha);
  const { motivo, detalle } = borrador ?? { motivo: guardado?.motivo ?? null, detalle: guardado?.detalle ?? "" };

  function escribir(parte: Partial<Escrito>) {
    setBorrador({ motivo, detalle, ...parte });
    setFaltaElegir(false);
  }

  function enviar(nuevo: Motivo | null) {
    guardar(async () => {
      await guardarMotivo({ fecha, motivo: nuevo, detalle: nuevo && detalle });
      // En el teléfono vuelve al calendario, donde se ve en la lista. En escritorio ya lo tienes al lado.
      const enEscritorio = window.matchMedia("(min-width: 1024px)").matches;
      const ruta = enEscritorio ? rutaDelDia(fecha) : CALENDARIO;
      return {
        despues() {
          setBorrador(null);
          despachar({ tipo: "guardado", aviso: { ruta, texto: nuevo ? "Motivo guardado." : "Motivo borrado." } });
        },
        volverA: enEscritorio ? undefined : ruta,
      };
    });
  }

  function alEnviar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (motivo || detalle.trim()) enviar(motivo ?? "otro");
    else setFaltaElegir(true);
  }

  return (
    <form className={secciones.pantalla} onSubmit={alEnviar} noValidate>
      <Encabezado fecha={fecha}>{nombre}, sin entrenar</Encabezado>
      <AvisoGuardado />
      <p className={estilos.consecuencia}>
        {estado === "perdido"
          ? `Podías recuperarlo hasta el ${escribirDia(domingoDe(fecha))}. Como no pasó, tu racha volvió a empezar.`
          : `Puedes recuperarlo en un día de descanso, hasta el ${escribirDia(domingoDe(fecha))}.`}
        {faltaPorRecuperar(registro) === fecha && " Hoy es uno: lo empiezas desde Hoy."}
      </p>

      <Opciones
        titulo="¿Qué pasó?"
        opciones={OPCIONES}
        elegida={motivo}
        alElegir={(elegido) => escribir({ motivo: elegido })}
      >
        {faltaElegir && (
          <p role="alert" className={secciones.error}>
            Elige un motivo o escribe un detalle.
          </p>
        )}
      </Opciones>
      <div className={campos.texto}>
        <label htmlFor={`${id}-detalle`}>
          Detalle <span className={estilos.opcional}>(opcional)</span>
        </label>
        <textarea
          id={`${id}-detalle`}
          rows={2}
          maxLength={LARGO_DETALLE}
          value={detalle}
          onChange={(evento) => escribir({ detalle: evento.target.value })}
        />
      </div>

      <div className={estilos.acciones}>
        <MensajeDeFallo fallo={fallo} />
        <button type="submit" className="boton pulsable" aria-disabled={guardando}>
          {guardando ? "Guardando…" : "Guardar motivo"}
        </button>
        {diasParaRegistrar(registro, fecha).length > 0 && (
          <Link href={rutaParaRegistrar(fecha)} className="boton secundario pulsable">
            Sí entrené: registrarlo
          </Link>
        )}
        {guardado && (
          <button
            type="button"
            className={`${estilos.discreto} pulsable`}
            onClick={() => enviar(null)}
            aria-disabled={guardando}
          >
            Borrar el motivo
          </button>
        )}
      </div>
    </form>
  );
}
