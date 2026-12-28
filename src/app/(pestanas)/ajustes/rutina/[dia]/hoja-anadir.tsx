"use client";

import Link from "next/link";
import { Hoja } from "@/componentes/hoja";
import { Icono } from "@/componentes/icono";
import { GRUPOS, ordenar } from "@/lib/ejercicios";
import { nombreDelDia } from "@/lib/formato";
import { RUTAS } from "@/lib/rutina";
import estilos from "../../../secciones.module.css";
import { useAjustes } from "../../datos";
import propios from "../rutina.module.css";
import { useDia } from "../usar-dia";

type Props = {
  abierta: boolean;
  alCerrar: () => void;
  diaSemana: number;
  alElegir: (ejercicioId: string) => void;
};

// Los de tu catálogo que ese día todavía no tiene. Primero, los de los músculos que ya trabaja.
export function HojaAnadir({ abierta, alCerrar, diaSemana, alElegir }: Props) {
  const { catalogo } = useAjustes();
  const { ahora, ejercicioDe } = useDia(diaSemana);
  const delDia = ahora.ejercicios.map(({ ejercicioId }) => ejercicioDe(ejercicioId));
  const libres = catalogo.filter(({ id, archivado }) => !archivado && !delDia.some((otro) => otro.id === id));
  const musculos = delDia.map(({ grupo }) => grupo);

  return (
    <Hoja abierta={abierta} alCerrar={alCerrar} titulo={`Añadir al ${nombreDelDia(diaSemana)}`}>
      {libres.length > 0 ? (
        <ul className={propios.catalogo} aria-label="Tus ejercicios">
          {ordenar(libres, musculos).map(({ id, nombre, grupo }) => (
            <li key={id}>
              <button type="button" className={`${estilos.fila} pulsable`} onClick={() => alElegir(id)}>
                <span className={estilos.textos}>
                  {nombre}
                  <span className={estilos.detalle}>{GRUPOS[grupo]}</span>
                </span>
                <Icono nombre="mas" lado={20} grosor={2.5} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className={`${propios.sinLibres} apoyo`}>
          {delDia.length > 0 ? "Este día ya tiene todos los de tu catálogo." : "Tu catálogo está vacío. Crea el primero."}
        </p>
      )}
      <Link href={`/ajustes/rutina/${RUTAS[diaSemana - 1]}/nuevo`} className="boton secundario pulsable">
        Crear uno nuevo
      </Link>
    </Hoja>
  );
}
