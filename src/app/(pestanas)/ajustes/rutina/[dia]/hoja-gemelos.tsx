"use client";

import { Hoja } from "@/componentes/hoja";
import { Icono, type NombreIcono } from "@/componentes/icono";
import { conMayuscula, escribirMeta, nombreDelDia, unirConY } from "@/lib/formato";
import type { Cambio, Dia, Gemelo } from "@/lib/rutina";
import estilos from "../../../secciones.module.css";
import { useAjustes } from "../../datos";
import { MensajeDeFallo, type useGuardar } from "../../../guardar";
import propios from "../rutina.module.css";

type Props = Pick<ReturnType<typeof useGuardar>, "guardando" | "fallo"> & {
  gemelos: Gemelo[]; // vacío: la hoja está cerrada
  dia: Dia; // el que acabas de editar
  alCerrar: () => void;
  alGuardar: (copias: Gemelo[]) => void;
};

const ICONOS: Record<Cambio["tipo"], NombreIcono> = {
  agregar: "mas",
  quitar: "menos",
  objetivo: "lapiz",
  nombre: "lapiz",
  orden: "mover",
};

// Cambiaste la Pierna del lunes, ¿también la del jueves? Muestra qué cambiaría antes de guardarlo.
export function HojaGemelos({ gemelos, dia, alCerrar, alGuardar, guardando, fallo }: Props) {
  const { catalogo, semana } = useAjustes();
  const varios = gemelos.length > 1;
  const esteDia = nombreDelDia(dia.diaSemana);
  const otros = gemelos.map((gemelo) => nombreDelDia(gemelo.dia.diaSemana));
  const todos = [dia, ...gemelos.map((gemelo) => gemelo.dia)].map(({ diaSemana }) => diaSemana);

  function describir(cambio: Cambio): [titulo: string, detalle: string] {
    if (cambio.tipo === "nombre") return ["Nombre", `${cambio.ahora}, antes ${cambio.antes}`];
    if (cambio.tipo === "orden") return ["Orden", `Igual que el ${esteDia}`];
    const nombre = catalogo.find(({ id }) => id === cambio.ejercicioId)?.nombre ?? "";
    if (cambio.tipo === "quitar") return [nombre, "Se quita"];
    if (cambio.tipo === "agregar") return [nombre, `Se añade, ${escribirMeta(cambio.ahora)}`];
    return [nombre, `${escribirMeta(cambio.ahora)}, antes ${escribirMeta(cambio.antes)}`];
  }

  return (
    <Hoja
      abierta={gemelos.length > 0}
      alCerrar={alCerrar}
      titulo={`¿Cambiar también ${unirConY(otros.map((otro) => `el ${otro}`))}?`}
    >
      <p className="apoyo">
        {varios ? "También son" : "También es"} {semana[dia.diaSemana - 1].nombre}. Esto es lo que cambiaría:
      </p>
      <div className={propios.gemelos}>
        {gemelos.map((gemelo, i) => (
          <section key={otros[i]}>
            {varios && <h3>{conMayuscula(`el ${otros[i]}`)}</h3>}
            <ul>
              {gemelo.cambios.map((cambio) => {
                const [titulo, detalle] = describir(cambio);
                return (
                  <li key={`${cambio.tipo} ${titulo}`} className={propios.cambio}>
                    <Icono nombre={ICONOS[cambio.tipo]} />
                    <span className={estilos.textos}>
                      {titulo}
                      <span className={estilos.detalle}>{detalle}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      <MensajeDeFallo fallo={fallo} />
      <div className={propios.opciones}>
        <button type="button" className="boton pulsable" onClick={() => alGuardar(gemelos)} aria-disabled={guardando}>
          {guardando ? "Guardando…" : `Guardar en ${unirConY(todos.toSorted((a, b) => a - b).map(nombreDelDia))}`}
        </button>
        <button
          type="button"
          className="boton secundario pulsable"
          onClick={() => alGuardar([])}
          aria-disabled={guardando}
        >
          Guardar solo en {esteDia}
        </button>
      </div>
    </Hoja>
  );
}
