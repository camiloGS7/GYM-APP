import type { ReactNode } from "react";
import { escribirNumero } from "@/lib/formato";
import { Icono } from "./icono";
import estilos from "./contador.module.css";

type Props = {
  nombre: string;
  detalle?: string;
  valor: number;
  valores: readonly number[]; // los posibles, de menor a mayor
  unidad?: string;
  alCambiar: (valor: number) => void;
  children?: ReactNode; // lo que se ve en lugar del nombre
};

// Cambia un número con dos botones, sin abrir el teclado.
export function Contador({ nombre, detalle, valor, valores, unidad, alCambiar, children }: Props) {
  const boton = (icono: "menos" | "mas", nuevo: number | undefined) => (
    <button
      type="button"
      className={`${estilos.boton} pulsable`}
      aria-label={`${icono === "menos" ? "Menos" : "Más"} ${nombre.toLowerCase()}`}
      aria-disabled={nuevo === undefined} // con "disabled" perdería el foco al llegar al límite
      onClick={() => nuevo !== undefined && alCambiar(nuevo)}
    >
      <Icono nombre={icono} lado={20} grosor={2.5} />
    </button>
  );

  return (
    <div role="group" aria-label={nombre} className={estilos.contador}>
      {children ?? (
        <span className={estilos.nombre}>
          {nombre}
          {detalle && <span className={estilos.detalle}>{detalle}</span>}
        </span>
      )}
      {boton("menos", valores.findLast((otro) => otro < valor))}
      <output className={estilos.valor} data-ancho={unidad ? true : undefined}>
        {escribirNumero(valor)}
        {unidad && ` ${unidad}`}
      </output>
      {boton("mas", valores.find((otro) => otro > valor))}
    </div>
  );
}
