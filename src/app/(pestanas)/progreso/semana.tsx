"use client";

import { useState, type CSSProperties } from "react";
import { useAlSalir } from "@/componentes/al-salir";
import { EstadoVacio } from "@/componentes/estado-vacio";
import { Icono } from "@/componentes/icono";
import { Periodo } from "@/componentes/periodo";
import { Segmentos } from "@/componentes/segmentos";
import { GRUPOS } from "@/lib/ejercicios";
import { lunesDe, sumarDias, type Fecha } from "@/lib/fechas";
import { escribirCambio, escribirNumero, escribirSemana, plural } from "@/lib/formato";
import {
  cambioEntre,
  compararSemana,
  verSemana,
  type Progreso,
  type Semana,
  type Unidad,
} from "@/lib/progreso";
import secciones from "../secciones.module.css";
import estilos from "./progreso.module.css";

const UNIDADES = [
  { valor: "kg", texto: "Kilos" },
  { valor: "series", texto: "Series" },
] as const;

export function PanelSemana({ className, progreso }: { className: string; progreso: Progreso }) {
  const [buscada, setBuscada] = useState<Fecha | null>(null);
  const [unidad, setUnidad] = useState<Unidad>("kg");
  useAlSalir(() => setBuscada(null));
  const actual = lunesDe(progreso.hoy);
  const semana = verSemana(progreso, buscada ?? actual);
  const { lunes, domingo, esPrimera, enCurso, cumplidos, programados, racha, total, grupos, haySinPeso } = semana;

  if (progreso.entrenamientos.length === 0) {
    return (
      <div className={`${className} solo-telefono`}>
        <EstadoVacio icono="calendario" titulo="Tu primera semana está por empezar">
          Aquí verás cuántos entrenamientos cumpliste y cuánto trabajó cada músculo.
        </EstadoVacio>
      </div>
    );
  }

  return (
    <div className={className}>
      <Periodo
        que="Semana"
        titulo={escribirSemana(lunes, domingo, progreso.hoy)}
        hayAnterior={!esPrimera}
        haySiguiente={!enCurso}
        alCambiar={(cuantas) => setBuscada(sumarDias(lunes, 7 * cuantas))}
      />

      <div className={estilos.logros}>
        <p className="tarjeta">
          <strong>
            {cumplidos} de {programados}
          </strong>
          {programados === 1 ? "entrenamiento" : "entrenamientos"}
        </p>
        <p className="tarjeta">
          <strong>
            <Icono nombre="llama" lado={28} />
            {racha}
          </strong>
          {enCurso ? "racha" : "racha al cerrar"}
        </p>
      </div>

      <section className={`${estilos.tarjeta} tarjeta`}>
        <Segmentos nombre="En qué medirlo" opciones={[...UNIDADES]} elegida={unidad} alElegir={setUnidad} />
        <div>
          <h3 className={estilos.rotulo}>{unidad === "kg" ? "Kg levantados" : "Series hechas"}</h3>
          <p className={estilos.cifra}>
            {escribirNumero(total[unidad])}{" "}
            <span>{unidad === "kg" ? "kg" : total.series === 1 ? "serie" : "series"}</span>
          </p>
          <p>{compararSemana(semana, unidad)}</p>
        </div>
        {grupos.length > 0 && <Musculos grupos={grupos} unidad={unidad} />}
        {unidad === "kg" && total.series > 0 && (
          <p className={secciones.detalle}>
            Son los kilos de cada serie por sus repeticiones, todo sumado.
            {haySinPeso && " Lo que haces sin peso solo cuenta en Series."}
          </p>
        )}
      </section>
    </div>
  );
}

// Del que más trabajaste al que menos
function Musculos({ grupos, unidad }: { grupos: Semana["grupos"]; unidad: Unidad }) {
  const enOrden = grupos.filter(({ total }) => total[unidad] > 0).toSorted((a, b) => b.total[unidad] - a.total[unidad]);
  return (
    <ul className={estilos.musculos}>
      {enOrden.map(({ grupo, total, antes }) => (
        <li key={grupo}>
          <span>{GRUPOS[grupo]}</span>
          <span className={estilos.barra} aria-hidden="true">
            <span style={{ "--parte": total[unidad] / enOrden[0].total[unidad] } as CSSProperties} />
          </span>
          <span className={estilos.valor}>
            {unidad === "kg" ? `${escribirNumero(total.kg)} kg` : plural(total.series, "serie")}
          </span>
          <span className={estilos.cambio}>{escribirDiferencia(cambioEntre(total, antes, unidad), unidad)}</span>
        </li>
      ))}
    </ul>
  );
}

function escribirDiferencia(cambio: number | null, unidad: Unidad) {
  if (cambio === null) return "";
  if (cambio === 0) return "igual";
  return `${escribirCambio(cambio)}${unidad === "kg" ? " %" : ""}`;
}
