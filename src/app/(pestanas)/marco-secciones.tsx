"use client";

import { Suspense, type ReactNode } from "react";
import { useSelectedLayoutSegment } from "next/navigation";
import { AvisoDeCopia } from "./aviso";
import { CargandoSeccion } from "./cargando-seccion";
import { SiFallaLaSeccion } from "./llegada";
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
  const delMenu = enMenu ? "" : "solo-escritorio";

  return (
    <main className={`${estilos.marco} ${className} pantalla`}>
      <AvisoDeCopia className={estilos.sinConexion} />
      {cabecera && <div className={`${estilos.cabecera} ${delMenu}`}>{cabecera}</div>}
      <div className={delMenu}>{menu}</div>
      <div className={`${estilos.seccion} ${enMenu ? "solo-escritorio" : ""}`}>
        <SiFallaLaSeccion esLaPantalla={!enMenu}>
          <Suspense fallback={<CargandoSeccion />}>{children}</Suspense>
        </SiFallaLaSeccion>
      </div>
    </main>
  );
}
