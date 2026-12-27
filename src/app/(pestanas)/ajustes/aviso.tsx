"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Icono } from "@/componentes/icono";
import { useMemoria } from "../memoria";
import estilos from "./ajustes.module.css";

// Al volver después de guardar dice qué se guardó; si no, lo de siempre.
export function AvisoGuardado({ children }: { children: ReactNode }) {
  const { aviso } = useMemoria();
  const ruta = usePathname();
  const texto = aviso?.ruta === ruta ? aviso.texto : null;

  return (
    <p role="status" className={`${estilos.aviso} apoyo`} data-guardado={texto ? true : undefined}>
      {texto && <Icono nombre="chulo" lado={20} grosor={3} />}
      {texto ?? children}
    </p>
  );
}
