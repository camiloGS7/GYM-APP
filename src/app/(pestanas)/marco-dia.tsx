import type { ReactNode } from "react";
import { Icono } from "@/componentes/icono";
import { Semana } from "@/componentes/semana";
import { conMayuscula, escribirFecha, plural } from "@/lib/formato";
import type { Hoy } from "@/lib/hoy";
import estilos from "./marco-dia.module.css";

// Lo que Hoy y Entrenamiento comparten: la cabecera del día y, en escritorio, las dos columnas.

type PropsCabecera = {
  hoy: Hoy;
  titulo: string;
  detalle?: string;
  detalleEnEscritorio?: boolean;
};

export function CabeceraDia({ hoy, titulo, detalle, detalleEnEscritorio = true }: PropsCabecera) {
  return (
    <header className={estilos.cabecera}>
      <div>
        <Saludo nombre={hoy.usuario.nombre} />
        <p className="apoyo">
          {conMayuscula(escribirFecha(hoy.fecha))}
          {hoy.esEjemplo && " · Ejemplo"}
        </p>
        <h1>{titulo}</h1>
        {detalle && <p className={`apoyo ${detalleEnEscritorio ? "" : "solo-telefono"}`}>{detalle}</p>}
      </div>
      <div
        className={`${estilos.racha} solo-telefono`}
        role="img"
        aria-label={`Racha de ${plural(hoy.racha, "entrenamiento")}`}
      >
        <span className={estilos.cifra}>
          <Icono nombre="llama" lado={28} />
          <strong>{hoy.racha}</strong>
        </span>
        <span className={estilos.palabra}>racha</span>
      </div>
      <div className={estilos.semana}>
        <Semana dias={hoy.semana} hoy={hoy.fecha} />
      </div>
    </header>
  );
}

// Para saber de un vistazo en qué cuenta estás
export function Saludo({ nombre }: { nombre: string }) {
  return <p className={estilos.saludo}>{`Hola, ${nombre}`}</p>;
}

type PropsColumnas = { agua: ReactNode; racha: number; detalle?: string; children: ReactNode };

// En escritorio, el agua y la racha van en la columna derecha. En el teléfono solo hay una, y la racha ya está en la
// cabecera.
export function Columnas({ agua, racha, detalle, children }: PropsColumnas) {
  return (
    <div className={estilos.columnas}>
      {children}
      <div className={estilos.derecha}>
        {agua}
        <section className={`${estilos.tarjetaRacha} tarjeta solo-escritorio`} aria-label="Racha">
          <Icono nombre="llama" lado={44} />
          <div>
            <p className={estilos.numero}>{racha}</p>
            <p className="apoyo">{racha === 1 ? "entrenamiento seguido" : "entrenamientos seguidos"}</p>
            {detalle && <p className="apoyo">{detalle}</p>}
          </div>
        </section>
      </div>
    </div>
  );
}
