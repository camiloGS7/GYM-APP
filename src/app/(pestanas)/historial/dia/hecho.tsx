"use client";

import { Suspense, use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAlSalir } from "@/componentes/al-salir";
import { Hoja } from "@/componentes/hoja";
import { Icono } from "@/componentes/icono";
import { crearEnvio, empacar } from "@/lib/cola";
import type { Cambio } from "@/lib/entrenamiento";
import { escribirDia, escribirFecha } from "@/lib/formato";
import {
  abiertoPara,
  describirHecho,
  loUltimo,
  MOTIVOS,
  ultimaHora,
  type Dia,
  type DiaHecho,
  type DiaLeido,
} from "@/lib/historial";
import { AvisoCola } from "../../aviso-cola";
import { AvisoGuardado } from "../../aviso-guardado";
import { MensajeDeFallo, useGuardar } from "../../guardar";
import { useMemoria } from "../../memoria";
import secciones from "../../secciones.module.css";
import { borrarDia, corregirDia } from "../acciones";
import { useHistorial } from "../datos";
import { Encabezado } from "../encabezado";
import estilos from "../historial.module.css";
import { CargandoSeries, Series } from "../series";

type Props = {
  dia: Dia;
  lectura: Promise<DiaLeido | null>;
  ruta: string; // dónde estás
  Titulo?: "h1" | "h2";
};

export function Hecho({ dia, lectura, ruta, Titulo = "h1" }: Props) {
  const { motivos } = useHistorial();
  const motivo = motivos.find(({ fecha }) => fecha === dia.fecha);

  return (
    <section className={secciones.pantalla}>
      <Encabezado fecha={dia.fecha} Titulo={Titulo}>
        <Suspense fallback={dia.nombre}>
          <Detalle dia={dia} lectura={lectura} />
        </Suspense>
      </Encabezado>
      {dia.estado === "recuperado" && dia.hechoEl && (
        <p className={estilos.nota}>
          <Icono nombre="chulo" lado={20} grosor={3} />
          <span>
            Recuperado el {escribirDia(dia.hechoEl)}. Cuenta para tu racha.
            {motivo && ` ${MOTIVOS[motivo.motivo]}${motivo.detalle ? `: ${motivo.detalle}` : ""}.`}
          </span>
        </p>
      )}
      <AvisoGuardado>Toca una serie para corregirla.</AvisoGuardado>
      <Suspense fallback={<CargandoSeries />}>
        <LoQueHiciste dia={dia} lectura={lectura} ruta={ruta} Titulo={Titulo === "h1" ? "h2" : "h3"} />
      </Suspense>
    </section>
  );
}

// Junta lo que se leyó de la base con lo que llevas en este navegador.
function useHecho({ dia, lectura }: Pick<Props, "dia" | "lectura">) {
  const { usuarioId, leidoEn } = useHistorial();
  const { enCurso, cola } = useMemoria();
  const leido = use(lectura);
  // Si acabas de empezar a entrenar, el último día de la base todavía es el anterior.
  const deEseDia = leido?.fecha === dia.fecha ? leido : { usuarioId, fecha: dia.fecha, leidoEn, hecho: null };
  const hecho = loUltimo(deEseDia, enCurso, cola);
  // El que tienes abierto se corrige por la cola, como cuando entrenas: funciona aunque no haya señal.
  const estaAbierto = hecho !== null && abiertoPara(enCurso, usuarioId, dia.fecha)?.hoy.fecha === hecho.fecha;
  return { leido, hecho, estaAbierto, usuarioId };
}

function Detalle({ dia, lectura }: Pick<Props, "dia" | "lectura">) {
  const { hecho } = useHecho({ dia, lectura });
  return hecho ? describirHecho(hecho) : dia.nombre;
}

function LoQueHiciste({ dia, lectura, ruta, Titulo }: Omit<Props, "Titulo"> & { Titulo: "h2" | "h3" }) {
  const { hoy } = useHistorial();
  const { leido, hecho, estaAbierto, usuarioId } = useHecho({ dia, lectura });
  const { despachar } = useMemoria();
  const { guardar, ...envio } = useGuardar();

  useEffect(() => {
    if (leido) despachar({ tipo: "llegoDia", dia: leido });
  }, [leido, despachar]);

  if (!hecho) return <SeBorro />;
  const { fecha, entrenamiento } = hecho;

  function cambiar(cambio: Cambio, cerrar: () => void) {
    if (estaAbierto) {
      despachar({ tipo: "cambioDeSerie", cambio });
      cerrar();
      return;
    }
    guardar(async () => {
      const { fallo } = await corregirDia(
        empacar(crearEnvio({ usuario: { id: usuarioId }, fecha }, entrenamiento, cambio)),
      );
      return {
        fallo,
        despues() {
          despachar({ tipo: "guardado" });
          if (!fallo) cerrar();
        },
      };
    });
  }

  return (
    <>
      {estaAbierto && <AvisoCola />}
      <Series
        ejercicios={entrenamiento.ejercicios}
        Titulo={Titulo}
        hora={ultimaHora(entrenamiento)}
        siEsLaUnica="Es la única serie de ese día. Si la borras, queda como si no hubieras entrenado."
        envio={envio}
        alCambiar={cambiar}
      />
      {fecha < hoy && !estaAbierto && <Borrar hecho={hecho} ruta={ruta} />}
    </>
  );
}

// El calendario dice que lo hiciste, pero ya no está: lo borraste en otro dispositivo. Al pedir los datos otra
// vez, esto pasa a ser la pantalla de una falta.
function SeBorro() {
  const router = useRouter();
  useEffect(() => router.refresh(), [router]);
  return <CargandoSeries />;
}

function Borrar({ hecho: { fecha }, ruta }: { hecho: DiaHecho; ruta: string }) {
  const { despachar } = useMemoria();
  const { guardando, esperando, fallo, guardar } = useGuardar();
  const [confirmando, setConfirmando] = useState(false);
  useAlSalir(() => setConfirmando(false));

  function cerrar() {
    if (!guardando || esperando) setConfirmando(false);
  }

  function borrar() {
    guardar(async () => {
      const { fallo } = await borrarDia(fecha);
      const aviso = fallo ? undefined : { ruta, texto: "Entrenamiento borrado." };
      return { fallo, despues: () => despachar({ tipo: "guardado", aviso }) };
    });
  }

  return (
    <div>
      <button type="button" className={`${estilos.discreto} pulsable`} onClick={() => setConfirmando(true)}>
        Borrar este entrenamiento
      </button>
      <Hoja abierta={confirmando} alCerrar={cerrar} titulo={`¿Borrar lo del ${escribirFecha(fecha)}?`}>
        <p className="apoyo">Se borran todas sus series y el día queda sin hacer. No se puede deshacer.</p>
        <MensajeDeFallo fallo={fallo} />
        <div className={estilos.confirmar}>
          <button type="button" className="boton pulsable" onClick={borrar} aria-disabled={guardando}>
            {guardando ? "Borrando…" : "Borrar entrenamiento"}
          </button>
          <button type="button" className="boton secundario pulsable" onClick={cerrar}>
            {esperando ? "Cerrar" : "Cancelar"}
          </button>
        </div>
      </Hoja>
    </div>
  );
}
