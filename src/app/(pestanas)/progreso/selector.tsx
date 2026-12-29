import { Icono } from "@/componentes/icono";
import { GRUPOS, LISTA_GRUPOS, ordenar } from "@/lib/ejercicios";
import type { EjercicioConSesiones } from "@/lib/progreso";
import estilos from "./progreso.module.css";

type Props = { ejercicios: EjercicioConSesiones[]; elegido: string; alElegir: (id: string) => void };

// El del sistema: en el iPhone abre su propia lista, que se maneja mejor con el pulgar.
export function Selector({ ejercicios, elegido, alElegir }: Props) {
  const enOrden = ordenar(ejercicios);
  return (
    <label className={estilos.selector}>
      <span className="oculto">Ejercicio</span>
      <select value={elegido} onChange={(evento) => alElegir(evento.target.value)}>
        {LISTA_GRUPOS.map((grupo) => {
          const suyos = enOrden.filter((ejercicio) => ejercicio.grupo === grupo);
          if (suyos.length === 0) return null;
          return (
            <optgroup key={grupo} label={GRUPOS[grupo]}>
              {suyos.map(({ id, nombre }) => (
                <option key={id} value={id}>
                  {nombre}
                </option>
              ))}
            </optgroup>
          );
        })}
      </select>
      <Icono nombre="abajo" lado={20} />
    </label>
  );
}
