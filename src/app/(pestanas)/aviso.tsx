import type { ReactNode } from "react";
import { Icono, type NombreIcono } from "@/componentes/icono";
import estilos from "./aviso.module.css";

type Props = {
  icono?: NombreIcono;
  className?: string;
  accion?: ReactNode;
  children: ReactNode;
};

export function Aviso({ icono = "alerta", className = "", accion, children }: Props) {
  return (
    <div className={`${estilos.aviso} ${className}`}>
      <Icono nombre={icono} lado={20} />
      <p role="alert">{children}</p>
      {accion}
    </div>
  );
}
