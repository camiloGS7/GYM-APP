"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Icono } from "@/componentes/icono";
import { useMemoria } from "./memoria";
import estilos from "./secciones.module.css";

// El aviso que hay para la pantalla que estás viendo
function useAviso() {
  const { aviso, despachar } = useMemoria();
  const ruta = [usePathname(), useSearchParams().toString()].filter(Boolean).join("?");
  return { texto: aviso?.ruta === ruta ? aviso.texto : null, despachar };
}

// Al volver después de guardar dice qué se guardó; si no, lo de siempre.
export function AvisoGuardado({ children }: { children?: ReactNode }) {
  const { texto } = useAviso();
  return (
    <p role="status" className={`${estilos.aviso} apoyo`} data-guardado={texto ? true : undefined}>
      {texto && <Icono nombre="chulo" lado={20} grosor={3} />}
      {texto ?? children}
    </p>
  );
}

// No dibuja nada. Al salir de la pantalla que mostraba el aviso, lo quita: ya lo leíste.
export function OlvidarAviso() {
  const { texto, despachar } = useAviso();
  const seEstaViendo = texto !== null;
  useEffect(() => {
    if (seEstaViendo) return () => despachar({ tipo: "visto" });
  }, [seEstaViendo, despachar]);
  return null;
}
