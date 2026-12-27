import type { ReactNode } from "react";
import { Icono } from "./icono";
import estilos from "./interruptor.module.css";

type Props = {
  activo: boolean;
  alCambiar: (activo: boolean) => void;
  children: ReactNode; // qué enciende
};

// El texto también es parte del botón: se puede tocar toda la fila.
export function Interruptor({ activo, alCambiar, children }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      className={`${estilos.interruptor} pulsable`}
      onClick={() => alCambiar(!activo)}
    >
      {children}
      <span className={estilos.riel}>
        <span className={estilos.bola}>
          <Icono nombre="chulo" lado={16} grosor={3} />
        </span>
      </span>
    </button>
  );
}
