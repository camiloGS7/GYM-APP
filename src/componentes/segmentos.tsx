"use client";

import { useId } from "react";
import estilos from "./segmentos.module.css";

type Props<Valor extends string> = {
  nombre: string; // para los lectores de pantalla
  opciones: { valor: Valor; texto: string }[];
  elegida: Valor;
  alElegir: (valor: Valor) => void;
  className?: string;
};

// Unas pocas opciones pegadas, para cambiar lo que se ve
export function Segmentos<Valor extends string>({
  nombre,
  opciones,
  elegida,
  alElegir,
  className = "",
}: Props<Valor>) {
  const id = useId();
  return (
    <div role="radiogroup" aria-label={nombre} className={`${estilos.segmentos} ${className}`}>
      {opciones.map(({ valor, texto }) => (
        <label key={valor} className="pulsable">
          <input
            type="radio"
            name={id}
            className="oculto"
            checked={elegida === valor}
            onChange={() => alElegir(valor)}
          />
          {texto}
        </label>
      ))}
    </div>
  );
}
