import type { ReactNode } from "react";
import { Icono, type NombreIcono } from "./icono";
import estilos from "./estado-vacio.module.css";

type Props = {
  icono: NombreIcono;
  titulo: string;
  accion?: ReactNode;
  children: ReactNode;
};

export function EstadoVacio({ icono, titulo, accion, children }: Props) {
  return (
    <section className={`${estilos.vacio} tarjeta`}>
      <span className={estilos.icono}>
        <Icono nombre={icono} lado={32} />
      </span>
      <div>
        <h2>{titulo}</h2>
        <p className="apoyo">{children}</p>
      </div>
      {accion}
    </section>
  );
}
