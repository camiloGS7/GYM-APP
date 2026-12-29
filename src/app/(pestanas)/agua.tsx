"use client";

import { useEffect } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { Icono } from "@/componentes/icono";
import { metaDeAgua, sumarAgua } from "@/lib/agua";
import type { Cuaderno } from "@/lib/cuaderno";
import { escribirNumero } from "@/lib/formato";
import type { Hoy } from "@/lib/hoy";
import { nuevoId } from "@/lib/id";
import estilos from "./agua.module.css";
import { useMemoria } from "./memoria";

type Props = Cuaderno["agua"] & { hoy: Hoy };

// Lo que has tomado hoy. Cada botón es uno de tus envases.
export function Agua({ tomas, ajustes, hoy }: Props) {
  const { despachar } = useMemoria();
  const ultima = tomas.at(-1);

  function tomar(ml: number) {
    const toma = { id: nuevoId(), ml, tomadaEn: new Date().toISOString() };
    despachar({ tipo: "agua", cambio: { tipo: "tomar", toma } });
  }

  return (
    <section className={`${estilos.agua} tarjeta`} aria-label="Agua">
      <Anillo total={sumarAgua(tomas)} meta={metaDeAgua(ajustes, hoy)} />
      <div className={estilos.envases}>
        {ajustes.envases.map(({ nombre, ml }, i) => (
          <button key={i} type="button" className="pulsable" onClick={() => tomar(ml)}>
            <strong>+{escribirNumero(ml)} ml</strong>
            <span>{nombre}</span>
          </button>
        ))}
        <button
          type="button"
          className={`${estilos.deshacer} pulsable`}
          aria-disabled={!ultima} // con "disabled" perdería el foco al deshacer la única
          onClick={() => ultima && despachar({ tipo: "agua", cambio: { tipo: "deshacer", tomaId: ultima.id } })}
        >
          <Icono nombre="deshacer" lado={20} />
          Deshacer
        </button>
      </div>
    </section>
  );
}

function Anillo({ total, meta }: { total: number; meta: number }) {
  const sinMovimiento = useReducedMotion();
  const cifra = useMotionValue(total);
  const texto = useTransform(cifra, (valor) => escribirNumero(Math.round(valor)));

  // El número sube a la vez que se llena el anillo. Va fuera de React para no redibujar en cada cuadro.
  useEffect(() => {
    const cuenta = animate(cifra, total, { duration: sinMovimiento ? 0 : 0.5, ease: "easeOut" });
    return () => cuenta.stop();
  }, [cifra, total, sinMovimiento]);

  return (
    <div className={estilos.anillo}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="54" />
        <circle
          cx="60"
          cy="60"
          r="54"
          pathLength={1} // así, el largo de la línea es la parte de la meta que llevas
          strokeDasharray={1}
          strokeDashoffset={1 - Math.min(1, total / meta)}
          data-vacio={total === 0 || undefined}
        />
      </svg>
      <div className={estilos.centro} aria-hidden="true">
        <span>Agua</span>
        <motion.strong>{texto}</motion.strong>
        <span>de {escribirNumero(meta)} ml</span>
      </div>
      <p className="oculto" role="status">
        {escribirNumero(total)} de {escribirNumero(meta)} mililitros
      </p>
    </div>
  );
}

// Ocupa el mismo sitio mientras llegan los datos.
export function AguaCargando() {
  return (
    <div className={`${estilos.agua} tarjeta`}>
      <div className={estilos.anillo} />
      <div className={estilos.envases}>
        <span />
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}
