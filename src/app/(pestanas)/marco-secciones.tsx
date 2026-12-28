"use client";

import { Suspense, type ReactNode } from "react";
import { useSelectedLayoutSegment } from "next/navigation";
import { useOffline } from "next/offline";
import { Icono } from "@/componentes/icono";
import { CargandoSeccion } from "./cargando-seccion";
import estilos from "./secciones.module.css";

type Props = {
  className?: string;
  cabecera?: ReactNode; // en escritorio ocupa las dos columnas
  menu: ReactNode;
  children: ReactNode;
};

// En el teléfono se ve el menú o la sección que abriste. En escritorio, los dos lado a lado.
export function MarcoSecciones({ className = "", cabecera, menu, children }: Props) {
  const enMenu = useSelectedLayoutSegment() === null;
  const sinConexion = useOffline();
  const delMenu = enMenu ? "" : "solo-escritorio";

  return (
    <main className={`${estilos.marco} ${className} pantalla`}>
      {sinConexion && (
        <div className={estilos.sinConexion}>
          <Icono nombre="alerta" lado={20} />
          <p role="alert">Sin conexión. Lo que abras o guardes espera a que vuelva.</p>
        </div>
      )}
      {cabecera && <div className={`${estilos.cabecera} ${delMenu}`}>{cabecera}</div>}
      <div className={delMenu}>{menu}</div>
      <div className={`${estilos.seccion} ${enMenu ? "solo-escritorio" : ""}`}>
        <Suspense fallback={<CargandoSeccion />}>{children}</Suspense>
      </div>
    </main>
  );
}
