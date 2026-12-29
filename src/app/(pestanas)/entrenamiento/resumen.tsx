"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { motion, MotionConfig } from "motion/react";
import { Icono } from "@/componentes/icono";
import { Semana } from "@/componentes/semana";
import { contarSeries, resumir, type Entrenamiento } from "@/lib/entrenamiento";
import { escribirFecha, escribirNumero, partesDelDia } from "@/lib/formato";
import type { Hoy } from "@/lib/hoy";
import { CabeceraDia, Columnas } from "../marco-dia";
import estilos from "./resumen.module.css";

type Props = {
  hoy: Hoy;
  entrenamiento: Entrenamiento;
  aviso: ReactNode;
  agua: ReactNode;
  alSeguir: () => void; // si lo terminaste sin querer
};

export function Resumen({ hoy, entrenamiento, aviso, agua, alSeguir }: Props) {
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
