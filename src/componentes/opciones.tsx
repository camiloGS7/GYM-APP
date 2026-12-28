"use client";

import { useId, type ComponentProps, type ReactNode, type RefObject } from "react";
import estilos from "./opciones.module.css";

type Props<Valor extends string> = Omit<ComponentProps<"fieldset">, "role"> & {
  titulo: ReactNode;
  opciones: { valor: Valor; texto: string }[];
  elegida: Valor | null;
  alElegir: (valor: Valor) => void;
  primera?: RefObject<HTMLInputElement | null>; // para llevar el foco ahí si falta elegir
};

// Unas pocas opciones, todas a la vista, para elegir una. Lo que le pases como contenido va debajo.
export function Opciones<Valor extends string>({
  titulo,
  opciones,
  elegida,
  alElegir,
  primera,
  children,
  ...resto
}: Props<Valor>) {
  const id = useId();
  return (
    <fieldset role="radiogroup" className={estilos.grupo} {...resto}>
      <legend>{titulo}</legend>
      <div className={estilos.opciones}>
        {opciones.map(({ valor, texto }, i) => (
          <label key={valor} className="pulsable">
            <input
              ref={i === 0 ? primera : undefined}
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
      {children}
    </fieldset>
  );
}
