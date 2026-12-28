import type { ReactNode } from "react";
import type { EstadoDia } from "@/lib/asistencia";
import { Icono } from "./icono";
import estilos from "./disco.module.css";

// Lo que oye quien usa un lector de pantalla
export const NOMBRES_DE_ESTADO: Record<EstadoDia, string> = {
  hecho: "hecho",
  recuperado: "recuperado",
  perdido: "perdido",
  recuperar: "por recuperar",
  hoy: "por hacer",
  futuro: "programado",
  descanso: "descanso",
  "sin-datos": "sin rutina todavía",
};

// Cómo fue un día. Mide lo que diga --lado. Los que no tienen dibujo muestran lo que les pases.
export function Disco({ estado, children }: { estado: EstadoDia; children?: ReactNode }) {
  return (
    <span className={estilos.disco} data-estado={estado} aria-hidden="true">
      <Dibujo estado={estado}>{children}</Dibujo>
    </span>
  );
}

// El estado no depende solo del color: cada uno tiene su dibujo.
function Dibujo({ estado, children }: { estado: EstadoDia; children: ReactNode }) {
  if (estado === "hecho" || estado === "recuperado") return <Icono nombre="chulo" grosor={3} />;
  if (estado === "perdido") return <Icono nombre="equis" grosor={2.5} />;
  if (estado === "descanso") return <span className={estilos.punto} />;
  return children;
}
