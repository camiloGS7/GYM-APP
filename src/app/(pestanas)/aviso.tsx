import type { ReactNode } from "react";
import { useOffline } from "next/offline";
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

export function AvisoSinConexion({ className }: { className?: string }) {
  if (!useOffline()) return null;
  return (
    <Aviso icono="sinRed" className={className}>
      Sin conexión. Lo que abras o guardes espera a que vuelva.
    </Aviso>
  );
}
