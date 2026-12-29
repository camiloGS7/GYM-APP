"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { motion, MotionConfig } from "motion/react";
import { Icono } from "@/componentes/icono";
import { Semana } from "@/componentes/semana";
import type { DiaConCifras } from "@/lib/cuaderno";
import { contarSeries, resumir, type Entrenamiento } from "@/lib/entrenamiento";
import { escribirFecha, escribirNumero, partesDelDia } from "@/lib/formato";
import type { Hoy } from "@/lib/hoy";
import { escribirMedida, type RecordPersonal } from "@/lib/marcas";
import { compararDia } from "@/lib/progreso";
import { CabeceraDia, Columnas } from "../marco-dia";
import estilos from "./resumen.module.css";

type Props = {
  hoy: Hoy;
  entrenamiento: Entrenamiento;
  records: RecordPersonal[];
  ultima: DiaConCifras | null | undefined; // cuando hiciste este mismo día. Null: nunca. Undefined: no se sabe
  aviso: ReactNode;
  agua: ReactNode;
  alSeguir: () => void; // si lo terminaste sin querer
};

export function Resumen({ hoy, entrenamiento, records, ultima, aviso, agua, alSeguir }: Props) {
  const { nombre, recupera } = entrenamiento;
  const titulo = useRef<HTMLHeadingElement>(null);
  const racha = describirRacha(hoy);

  // El botón que te trajo aquí ya no está: el teclado y los lectores de pantalla siguen desde el título.
  useEffect(() => titulo.current?.focus(), []);

  return (
    <MotionConfig reducedMotion="user">
      <main className={`${estilos.pantalla} pantalla`}>
        <div className="solo-escritorio">
          <CabeceraDia hoy={hoy} titulo={nombre} />
        </div>
        <Columnas agua={agua} racha={hoy.racha} detalle={racha}>
          <div className={estilos.resumen}>
            <h1 className="oculto solo-telefono">Resumen</h1>
            <section className={estilos.hecho}>
              <motion.span
                className={estilos.chulo}
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 500, damping: 24 }}
              >
                <Icono nombre="chulo" lado={32} grosor={3} />
              </motion.span>
              <h2 ref={titulo} tabIndex={-1}>
                Hecho
              </h2>
              <p>
                {recupera
                  ? `Recuperaste ${nombre} del ${partesDelDia(recupera).nombre}`
                  : `${nombre}, ${escribirFecha(hoy.fecha)}`}
              </p>
              <Cifras entrenamiento={entrenamiento} />
            </section>
            {aviso}
            {records.length > 0 && <Records records={records} />}
            {ultima !== undefined && <Comparacion hoy={hoy} entrenamiento={entrenamiento} ultima={ultima} />}
            <section className="tarjeta solo-telefono" aria-label="Racha">
              <div className={estilos.racha}>
                <Icono nombre="llama" lado={28} />
                <div>
                  <h2>{hoy.racha === 1 ? "1 entrenamiento seguido" : `${hoy.racha} entrenamientos seguidos`}</h2>
                  <p className="apoyo">{racha}</p>
                </div>
              </div>
              <Semana dias={hoy.semana} hoy={hoy.fecha} />
            </section>
            <div className={estilos.botones}>
              <Link href="/" replace className="boton pulsable">
                Listo
              </Link>
              <button type="button" className="boton secundario pulsable" onClick={alSeguir}>
                Seguir entrenando
              </button>
            </div>
          </div>
        </Columnas>
      </main>
    </MotionConfig>
  );
}

function Records({ records }: { records: RecordPersonal[] }) {
  return (
    <section className={`${estilos.records} tarjeta`}>
      <h2>
        <Icono nombre="trofeo" lado={28} />
        {records.length === 1 ? "Récord personal" : `${records.length} récords personales`}
      </h2>
      <ul>
        {records.map(({ id, nombre, usaPeso, marca, antes }) => (
          <li key={id}>
            <span>
              {nombre}
              <span className="apoyo">Antes, {escribirMedida(antes, usaPeso)}</span>
            </span>
            <strong>{escribirMedida(marca, usaPeso)}</strong>
          </li>
        ))}
      </ul>
    </section>
  );
}

type PropsComparacion = Pick<Props, "hoy" | "entrenamiento"> & { ultima: DiaConCifras | null };

// Los kilos de hoy frente a los de la última vez que hiciste este día: solos no dicen si vas mejor.
function Comparacion({ hoy, entrenamiento, ultima }: PropsComparacion) {
  const { titulo, detalle } = ultima
    ? compararDia(resumir(entrenamiento), ultima, hoy.fecha)
    : {
        titulo: `Tu primer día de ${entrenamiento.nombre}`,
        detalle: "La próxima vez que lo hagas verás aquí si levantaste más.",
      };
  return (
    <section className={`${estilos.comparacion} tarjeta`} aria-label="Comparado con la última vez">
      <Icono nombre="progreso" lado={28} />
      <div>
        <h2>{titulo}</h2>
        <p className="apoyo">{detalle}</p>
      </div>
    </section>
  );
}

function Cifras({ entrenamiento }: { entrenamiento: Entrenamiento }) {
  const { hechas, total } = contarSeries(entrenamiento);
  const { minutos, kg, repeticiones } = resumir(entrenamiento);
  const cifras = [
    { valor: hechas < total ? `${hechas} de ${total}` : hechas, nombre: total === 1 ? "serie" : "series" },
    { valor: minutos, nombre: minutos === 1 ? "minuto" : "minutos" },
    kg > 0
      ? { valor: escribirNumero(Math.round(kg)), nombre: "kg levantados" }
      : { valor: repeticiones, nombre: repeticiones === 1 ? "repetición" : "repeticiones" },
  ];
  return (
    <dl className={estilos.cifras}>
      {cifras.map(({ valor, nombre }) => {
        return (
          valor !== null && (
            <div key={nombre}>
              <dt>{nombre}</dt>
              <dd>{valor}</dd>
            </div>
          )
        );
      })}
    </dl>
  );
}

function describirRacha({ racha, mejorRacha }: Hoy) {
  if (racha < mejorRacha) return `Tu mejor racha: ${mejorRacha}`;
  return racha > 1 ? "Es tu mejor racha hasta hoy" : "Así empieza tu racha";
}
