import type { ReactNode } from "react";
import { Icono, type NombreIcono } from "@/componentes/icono";
import { noSePudo } from "@/lib/memoria";
import estilos from "./aviso.module.css";
import { useLecturaDeAqui, usePedirOtraVez } from "./llegada";
import { useMemoria, useSinConexion } from "./memoria";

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

// En Historial, Progreso y Ajustes: lo que ves es la última copia, y por qué.
export function AvisoDeCopia({ className }: { className?: string }) {
  const { copias, fallos, respuesta } = useMemoria();
  const lectura = useLecturaDeAqui();
  const pedirOtraVez = usePedirOtraVez();
  const sinConexion = useSinConexion();

  if (sinConexion) {
    return (
      <Aviso icono="sinRed" className={className}>
        Sin conexión. Ves la última copia
        {respuesta === "sinRed" ? ". Para cambiar algo," : ", y lo que guardes"} espera a que vuelva.
      </Aviso>
    );
  }
  if (!lectura || lectura === "hoy" || !copias[lectura] || !noSePudo({ fallos }, lectura)) return null;
  return (
    <Aviso
      className={className}
      accion={
        <button type="button" className="pulsable" onClick={pedirOtraVez}>
          Reintentar
        </button>
      }
    >
      No se pudo actualizar. Ves la última copia.
    </Aviso>
  );
}
